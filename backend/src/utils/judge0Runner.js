const JUDGE0_LANG = {
  python: { language_id: 109, compiler_options: null }, // Python 3.13
  c: { language_id: 50, compiler_options: '-O2' },
  cpp: { language_id: 54, compiler_options: '-O2 -std=c++17' },
  javascript: { language_id: 93, compiler_options: null }, // Node.js 18
};

const STATUS = {
  ACCEPTED: 3,
  TIME_LIMIT: 5,
  COMPILE_ERROR: 6,
  RUNTIME_ERRORS: new Set([7, 8, 9, 10, 11, 12, 13, 14]),
};

function encodeBase64(value) {
  return Buffer.from(value, 'utf-8').toString('base64');
}

function decodeBase64(value) {
  if (!value) return '';
  return Buffer.from(value, 'base64').toString('utf-8');
}

function getJudge0Config() {
  const baseUrl = (process.env.JUDGE0_API_URL || 'https://ce.judge0.com').replace(/\/$/, '');
  const apiKey = process.env.JUDGE0_API_KEY?.trim();
  const rapidHost = process.env.JUDGE0_RAPIDAPI_HOST?.trim();

  return { baseUrl, apiKey, rapidHost };
}

function buildHeaders() {
  const { apiKey, rapidHost } = getJudge0Config();
  const headers = { 'Content-Type': 'application/json' };

  if (apiKey && rapidHost) {
    headers['X-RapidAPI-Key'] = apiKey;
    headers['X-RapidAPI-Host'] = rapidHost;
  } else if (apiKey) {
    headers['X-Auth-Token'] = apiKey;
  }

  return headers;
}

function mapStatus(data) {
  const statusId = data.status?.id;
  const stdout = decodeBase64(data.stdout).trim();
  const stderr = decodeBase64(data.stderr).trim();
  const compileOutput = decodeBase64(data.compile_output).trim();

  if (statusId === STATUS.ACCEPTED) {
    return { verdict: 'Success', stdout, stderr };
  }

  if (statusId === STATUS.COMPILE_ERROR) {
    return {
      verdict: 'Compilation Error',
      stdout,
      stderr: compileOutput || stderr || 'Compilation failed',
    };
  }

  if (statusId === STATUS.TIME_LIMIT) {
    return {
      verdict: 'Time Limit Exceeded',
      stdout,
      stderr: stderr || 'Execution timed out (Time Limit Exceeded).',
    };
  }

  if (STATUS.RUNTIME_ERRORS.has(statusId)) {
    return {
      verdict: 'Runtime Error',
      stdout,
      stderr: stderr || data.message || data.status?.description || 'Runtime error',
    };
  }

  return {
    verdict: 'Runtime Error',
    stdout,
    stderr: data.message || data.status?.description || 'Code execution failed',
  };
}

/**
 * Execute code via Judge0 CE (works on Vercel without local compilers).
 * Defaults to the public https://ce.judge0.com instance — no API key required.
 */
export async function runCodeViaJudge0(code, driver, language, jsonInput, timeoutMs = 3000) {
  const cfg = JUDGE0_LANG[language];
  if (!cfg) {
    return {
      verdict: 'Runtime Error',
      stdout: '',
      stderr: `Language '${language}' is not supported by the Judge0 runner.`,
      executionTime: 0,
    };
  }

  const { baseUrl } = getJudge0Config();
  const startTime = Date.now();
  const fullCode = `${code}\n\n${driver}`;
  const timeLimitSec = Math.max(timeoutMs / 1000, 1);

  const body = {
    language_id: cfg.language_id,
    source_code: encodeBase64(fullCode),
    stdin: encodeBase64(jsonInput),
    cpu_time_limit: timeLimitSec,
    wall_time_limit: timeLimitSec + 1,
    memory_limit: 256000,
    redirect_stderr_to_stdout: false,
  };

  if (cfg.compiler_options) {
    body.compiler_options = cfg.compiler_options;
  }

  let response;
  try {
    response = await fetch(
      `${baseUrl}/submissions?base64_encoded=true&wait=true&fields=stdout,stderr,compile_output,message,status,time`,
      {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify(body),
        signal: AbortSignal.timeout((timeoutMs + 15000)),
      }
    );
  } catch (error) {
    return {
      verdict: 'Runtime Error',
      stdout: '',
      stderr: `Could not reach Judge0 at ${baseUrl}: ${error.message}`,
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
      stderr: `Invalid response from Judge0 (${response.status}): ${raw.slice(0, 200)}`,
      executionTime: Date.now() - startTime,
    };
  }

  if (!response.ok) {
    return {
      verdict: 'Runtime Error',
      stdout: '',
      stderr: data.error || data.message || `Judge0 request failed (${response.status})`,
      executionTime: Date.now() - startTime,
    };
  }

  const result = mapStatus(data);
  const reportedMs = data.time ? Math.round(parseFloat(data.time) * 1000) : Date.now() - startTime;

  return {
    ...result,
    executionTime: reportedMs,
  };
}

export function isJudge0Configured() {
  return true;
}
