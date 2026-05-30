const PISTON_LANG = {
  c: { language: 'c', version: '*', fileName: 'main.c' },
  cpp: { language: 'c++', version: '*', fileName: 'main.cpp' },
  python: { language: 'python', version: '*', fileName: 'main.py' },
};

function getPistonBaseUrl() {
  const url = process.env.PISTON_API_URL?.trim();
  if (!url) return null;
  return url.replace(/\/$/, '');
}

/**
 * Execute C / C++ / Python via a self-hosted Piston API (required on Vercel).
 * @see https://github.com/engineer-man/piston
 */
export async function runCodeViaPiston(code, driver, language, jsonInput, timeoutMs = 3000) {
  const baseUrl = getPistonBaseUrl();
  if (!baseUrl) {
    return {
      verdict: 'Runtime Error',
      stdout: '',
      stderr:
        `${language} requires a Piston code-execution server. ` +
        'Deploy Piston (see docker-compose.piston.yml) and set PISTON_API_URL in Vercel env vars.',
      executionTime: 0,
    };
  }

  const cfg = PISTON_LANG[language];
  if (!cfg) {
    return {
      verdict: 'Runtime Error',
      stdout: '',
      stderr: `Language '${language}' is not supported by the Piston runner.`,
      executionTime: 0,
    };
  }

  const startTime = Date.now();
  const fullCode = `${code}\n\n${driver}`;
  const compileTimeout = Math.min(Math.max(timeoutMs * 2, 5000), 30000);

  const headers = { 'Content-Type': 'application/json' };
  if (process.env.PISTON_API_KEY) {
    headers.Authorization = `Bearer ${process.env.PISTON_API_KEY}`;
  }

  let response;
  try {
    response = await fetch(`${baseUrl}/api/v2/execute`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        language: cfg.language,
        version: cfg.version,
        files: [{ name: cfg.fileName, content: fullCode }],
        stdin: jsonInput,
        run_timeout: timeoutMs,
        compile_timeout: compileTimeout,
      }),
      signal: AbortSignal.timeout(compileTimeout + timeoutMs + 10000),
    });
  } catch (error) {
    return {
      verdict: 'Runtime Error',
      stdout: '',
      stderr: `Could not reach Piston server at ${baseUrl}: ${error.message}`,
      executionTime: Date.now() - startTime,
    };
  }

  const raw = await response.text();
  let data;
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    return {
      verdict: 'Runtime Error',
      stdout: '',
      stderr: `Invalid response from Piston (${response.status}): ${raw.slice(0, 200)}`,
      executionTime: Date.now() - startTime,
    };
  }

  if (!response.ok) {
    return {
      verdict: 'Runtime Error',
      stdout: '',
      stderr: data.message || data.error || `Piston request failed (${response.status})`,
      executionTime: Date.now() - startTime,
    };
  }

  if (data.compile && data.compile.code !== 0) {
    return {
      verdict: 'Compilation Error',
      stdout: (data.compile.stdout || '').trim(),
      stderr: (data.compile.stderr || data.compile.stdout || 'Compilation failed').trim(),
      executionTime: Date.now() - startTime,
    };
  }

  const run = data.run || {};
  const stdout = (run.stdout || '').trim();
  const stderr = (run.stderr || '').trim();

  if (run.signal === 'SIGKILL' || run.signal === 'SIGTERM') {
    return {
      verdict: 'Time Limit Exceeded',
      stdout,
      stderr: stderr || 'Execution timed out (Time Limit Exceeded).',
      executionTime: Date.now() - startTime,
    };
  }

  if (run.code !== 0) {
    return {
      verdict: 'Runtime Error',
      stdout,
      stderr: stderr || `Process exited with code ${run.code}`,
      executionTime: Date.now() - startTime,
    };
  }

  return {
    verdict: 'Success',
    stdout,
    stderr,
    executionTime: Date.now() - startTime,
  };
}

export function isPistonConfigured() {
  return Boolean(getPistonBaseUrl());
}
