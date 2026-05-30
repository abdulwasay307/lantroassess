import { spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import vm from 'vm';
import { fileURLToPath } from 'url';
import { runCodeViaPiston, isPistonConfigured } from './pistonRunner.js';
import { runCodeViaJudge0 } from './judge0Runner.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isVercel = () => Boolean(process.env.VERCEL);
const TEMP_DIR = isVercel() ? '/tmp' : path.join(__dirname, '../../temp');

// Block list of malicious patterns — matched case-sensitively against candidate code only
const BLOCKED_PATTERNS = {
  // 'new Function' blocks the dynamic code constructor; 'function' keyword is intentionally NOT listed
  javascript: [
    'require(', 'child_process', '__proto__',
    'eval(', 'new Function(', 'Function(', '.constructor(',
    'process.exit', 'process.env', 'process.binding',
    'XMLHttpRequest', 'fetch(', 'axios'
  ],
  python: [
    'import os', 'import sys', 'import subprocess', 'import shutil',
    'import socket', 'import urllib', 'import requests',
    '__import__', 'eval(', 'exec(',
    'open(', 'globals()', 'locals()'
  ],
  c: [
    'system(', 'popen(', 'fork(', 'execv', 'execl', 'execle',
    'socket(', 'connect(', '<unistd.h>'
  ],
  cpp: [
    'system(', 'popen(', 'fork(', 'execv', 'execl', 'execle',
    'socket(', 'connect(', '<unistd.h>'
  ]
};

// Helper to determine which Python command to use
async function getPythonCommand() {
  const checkCmd = (cmd) => new Promise((resolve) => {
    const process = spawn(cmd, ['--version']);
    process.on('close', (code) => resolve(code === 0));
    process.on('error', () => resolve(false));
  });

  if (await checkCmd('python3')) return 'python3';
  if (await checkCmd('python')) return 'python';
  throw new Error('Python is not installed or configured on the system.');
}

/** Inject stdin JSON directly into the JS driver (Vercel has no reliable child_process). */
function patchJsDriver(driver, jsonInput) {
  return driver
    .replace(/const fs = require\(['"]fs['"]\);\s*/g, '')
    .replace(/fs\.readFileSync\(0,\s*['"]utf-8['"]\)/g, JSON.stringify(jsonInput));
}

/** Run JavaScript in an isolated VM — used on Vercel where spawn/gcc/python are unavailable. */
function runJavaScriptInVm(code, driver, jsonInput, timeoutMs) {
  const startTime = Date.now();
  const patchedDriver = patchJsDriver(driver, jsonInput);
  const fullCode = `${code}\n\n${patchedDriver}`;

  let stdout = '';
  let stderr = '';

  const sandbox = {
    console: {
      log: (...args) => {
        stdout += args.map(String).join(' ') + '\n';
      },
      error: (...args) => {
        stderr += args.map(String).join(' ') + '\n';
      },
    },
    process: {
      exit: (code) => {
        throw new Error(stderr.trim() || `Process exited with code ${code}`);
      },
    },
    require: (mod) => {
      throw new Error(`Module '${mod}' is not available in the sandbox.`);
    },
  };

  try {
    vm.runInNewContext(fullCode, sandbox, {
      timeout: timeoutMs,
      filename: 'candidate-solution.cjs',
    });

    return {
      verdict: 'Success',
      stdout: stdout.trim(),
      stderr: stderr.trim(),
      executionTime: Date.now() - startTime,
    };
  } catch (error) {
    const message = error.message || String(error);
    const timedOut = message.includes('Script execution timed out');

    return {
      verdict: timedOut ? 'Time Limit Exceeded' : 'Runtime Error',
      stdout: stdout.trim(),
      stderr: stderr.trim() || message,
      executionTime: Date.now() - startTime,
    };
  }
}

/**
 * Runs code locally with timeout and basic security sanitization.
 * 
 * @param {string} code - The candidate's solution code
 * @param {string} driver - The problem's JSON testing wrapper driver code
 * @param {string} language - 'javascript', 'python', 'c', or 'cpp'
 * @param {string} jsonInput - The JSON input parameters for the test case
 * @param {number} timeoutMs - Max execution time in ms (default 3000)
 */
export async function runCode(code, driver, language, jsonInput, timeoutMs = 3000) {
  // 1. Security Check — case-sensitive, scans candidate's code ONLY (not the driver).
  //    Patterns are precise strings so the 'function' keyword does NOT trigger the
  //    'Function(' constructor block.
  const blockedList = BLOCKED_PATTERNS[language] || [];
  for (const pattern of blockedList) {
    if (code.includes(pattern)) {
      return {
        verdict: 'Runtime Error',
        stdout: '',
        stderr: `Security Exception: Access to '${pattern}' is restricted for safety.`,
        executionTime: 0,
      };
    }
  }

  // Vercel serverless: no local gcc/g++/python — use VM (JS) or remote execution
  if (isVercel()) {
    if (language === 'javascript') {
      return runJavaScriptInVm(code, driver, jsonInput, timeoutMs);
    }
    if (['c', 'cpp', 'python'].includes(language)) {
      if (isPistonConfigured()) {
        return runCodeViaPiston(code, driver, language, jsonInput, timeoutMs);
      }
      return runCodeViaJudge0(code, driver, language, jsonInput, timeoutMs);
    }
    return {
      verdict: 'Runtime Error',
      stdout: '',
      stderr: `Unsupported language: ${language}`,
      executionTime: 0,
    };
  }

  // Optional: use Piston locally when PISTON_API_URL is set (USE_PISTON=true)
  if (process.env.USE_PISTON === 'true' && isPistonConfigured()) {
    return runCodeViaPiston(code, driver, language, jsonInput, timeoutMs);
  }

  // Optional: use Judge0 locally when USE_JUDGE0=true (no local compilers needed)
  if (process.env.USE_JUDGE0 === 'true') {
    return runCodeViaJudge0(code, driver, language, jsonInput, timeoutMs);
  }

  // Ensure temp dir exists
  try {
    await fs.mkdir(TEMP_DIR, { recursive: true });
  } catch (err) {
    console.error('Failed to create temp directory:', err);
  }

  const id = crypto.randomUUID();
  const fileExt = language === 'javascript' ? 'cjs' : (language === 'python' ? 'py' : (language === 'c' ? 'c' : 'cpp'));
  const fileName = `temp_${id}.${fileExt}`;
  const filePath = path.join(TEMP_DIR, fileName);
  const binName = `temp_${id}.bin`;
  const binPath = path.join(TEMP_DIR, binName);

  // Combine solution and driver
  const fullCode = `${code}\n\n${driver}`;
  
  await fs.writeFile(filePath, fullCode, 'utf-8');

  // Compilation Step for C / C++
  if (language === 'c' || language === 'cpp') {
    try {
      const compiler = language === 'c' ? 'gcc' : 'g++';
      const args = language === 'c'
        ? ['-O2', filePath, '-o', binPath]
        : ['-O2', '-std=c++17', filePath, '-o', binPath];

      const compileProcess = spawn(compiler, args);
      let compileStderr = '';
      compileProcess.stderr.on('data', (data) => {
        compileStderr += data.toString();
      });

      const compileExitCode = await new Promise((resolve) => {
        compileProcess.on('close', resolve);
        compileProcess.on('error', (err) => {
          compileStderr = err.message;
          resolve(-1);
        });
      });

      if (compileExitCode !== 0) {
        // Cleanup source file
        try { await fs.unlink(filePath); } catch (e) {}
        return {
          verdict: 'Compilation Error',
          stdout: '',
          stderr: compileStderr || `Compiler not available (exit code ${compileExitCode})`,
          executionTime: 0,
        };
      }
    } catch (compileErr) {
      try { await fs.unlink(filePath); } catch (e) {}
      return {
        verdict: 'Compilation Error',
        stdout: '',
        stderr: `Compiler invocation error: ${compileErr.message}`,
        executionTime: 0,
      };
    }
  }

  let child;
  let timeout;

  try {
    const startTime = Date.now();

    if (language === 'javascript') {
      child = spawn(process.execPath, [filePath]);
    } else if (language === 'python') {
      const pyCmd = await getPythonCommand();
      child = spawn(pyCmd, [filePath]);
    } else if (language === 'c' || language === 'cpp') {
      child = spawn(binPath);
    } else {
      throw new Error(`Unsupported language: ${language}`);
    }

    // Write input to stdin
    child.stdin.write(jsonInput);
    child.stdin.end();

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    const executionResult = await new Promise((resolve) => {
      // Setup timeout
      timeout = setTimeout(() => {
        child.kill('SIGKILL');
        resolve({
          verdict: 'Time Limit Exceeded',
          stdout,
          stderr: 'Execution timed out (Time Limit Exceeded).',
          executionTime: Date.now() - startTime,
        });
      }, timeoutMs);

      child.on('close', (code) => {
        clearTimeout(timeout);
        const executionTime = Date.now() - startTime;

        if (code !== 0 && code !== null) {
          resolve({
            verdict: 'Runtime Error',
            stdout,
            stderr: stderr || `Process exited with code ${code}`,
            executionTime,
          });
        } else {
          resolve({
            verdict: 'Success',
            stdout,
            stderr,
            executionTime,
          });
        }
      });

      child.on('error', (err) => {
        clearTimeout(timeout);
        resolve({
          verdict: 'Runtime Error',
          stdout,
          stderr: err.message,
          executionTime: Date.now() - startTime,
        });
      });
    });

    return executionResult;

  } catch (error) {
    if (timeout) clearTimeout(timeout);
    return {
      verdict: 'Runtime Error',
      stdout: '',
      stderr: error.message,
      executionTime: 0,
    };
  } finally {
    // Cleanup temp files
    try {
      await fs.unlink(filePath);
    } catch (cleanupError) {}
    if (language === 'c' || language === 'cpp') {
      try {
        await fs.unlink(binPath);
      } catch (cleanupError) {}
    }
  }
}

