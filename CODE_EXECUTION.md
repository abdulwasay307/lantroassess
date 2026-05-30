# Code Execution & Compiler Setup

This document explains how LantroAssess runs candidate code in production (Vercel), how test cases are graded, and what external services are used.

---

## Overview

LantroAssess supports four languages:

| Language | Production (Vercel) | Local development |
|----------|---------------------|-------------------|
| JavaScript | Node.js VM sandbox (in-process) | `node` child process |
| Python | [Judge0 CE](https://ce.judge0.com) | `python3` child process |
| C | Judge0 CE (GCC 9.2) | Local `gcc` |
| C++ | Judge0 CE (GCC 9.2, C++17) | Local `g++` |

Vercel is serverless — there are no local compilers (`gcc`, `g++`, `python`) on the server. Python, C, and C++ are executed remotely via **Judge0 CE**, a sandboxed online code execution API.

---

## Architecture

```
Candidate clicks "Run Code" or "Submit"
        │
        ▼
Frontend (CodingWorkspace.jsx)
        │  POST /api/candidate/run-code  (sample tests only)
        │  POST /api/candidate/submit    (all tests incl. hidden)
        ▼
candidateController.js
        │  Loads problem starter code + driver for selected language
        │  Loops through test cases, calls runCode() for each
        ▼
codeRunner.js
        │
        ├── JavaScript on Vercel ──► vm.runInNewContext() sandbox
        │
        └── Python / C / C++ on Vercel ──► judge0Runner.js
                                              │
                                              ▼
                                    POST https://ce.judge0.com/submissions
```

### Key files

| File | Role |
|------|------|
| `backend/src/utils/codeRunner.js` | Entry point — security checks, routes to VM or Judge0 |
| `backend/src/utils/judge0Runner.js` | Sends code to Judge0 CE and maps results |
| `backend/src/controllers/candidateController.js` | Runs test cases and compares output |
| `backend/src/utils/seed.js` | Defines per-language starter code and driver templates |

---

## How code is executed

Each problem stores **starter code** (what the candidate edits) and a **driver** (hidden wrapper that reads input and prints output). At runtime these are combined:

```
fullCode = candidateSolution + "\n\n" + driver
```

The driver reads JSON from stdin, calls the candidate's `solve()` function, and prints the result to stdout.

**Example — Python driver:**

```python
import json, sys
input_data = json.loads(sys.stdin.read())
print(json.dumps(solve(input_data['word'])))
```

**Example — test input passed as stdin:**

```json
{ "word": "cat" }
```

**Expected stdout:**

```
"22228"
```

Judge0 receives the combined source code and stdin, compiles (if needed), runs the program, and returns stdout/stderr.

---

## How test cases are checked

Test cases are stored on each problem in MongoDB with three fields:

- `input` — JSON string passed as stdin (e.g. `{ "word": "cat" }`)
- `expectedOutput` — exact string expected on stdout (e.g. `"22228"`)
- `isHidden` — if `true`, only run on submit (not on "Run Code")

### Run Code (sample tests only)

`POST /api/candidate/run-code`

1. Filters test cases where `isHidden === false`
2. For each test case, calls `runCode(code, driver, language, tc.input)`
3. Compares `stdout.trim() === expectedOutput.trim()` (exact string match)
4. Returns per-test results with verdict: `Accepted`, `Wrong Answer`, `Compilation Error`, `Runtime Error`, or `Time Limit Exceeded`

### Submit (all tests including hidden)

`POST /api/candidate/submit`

Same flow, but runs **all** test cases (visible + hidden). Score is calculated from passed tests. Hidden test inputs/outputs are not shown to the candidate.

### Verdict logic

```
if runResult.verdict !== 'Success':
    verdict = runResult.verdict   // Compilation Error, Runtime Error, TLE
else if actualOutput === expectedOutput:
    verdict = 'Accepted'
else:
    verdict = 'Wrong Answer'
```

There is no fuzzy matching — output must match exactly, including quotes and whitespace (after `.trim()` on both sides).

---

## Security

Before execution, `codeRunner.js` scans the **candidate's code only** (not the driver) for blocked patterns:

- **JavaScript:** `require(`, `child_process`, `eval(`, `fetch(`, etc.
- **Python:** `import os`, `subprocess`, `open(`, `eval(`, etc.
- **C/C++:** `system(`, `fork(`, `socket(`, etc.

On Vercel, JavaScript runs inside a restricted VM with no filesystem or network access. Judge0 runs all other languages in its own isolated sandbox.

Execution is capped at **3 seconds** per test case by default.

---

## Judge0 CE — is it free?

**Yes, for basic use.** The platform uses the public Judge0 CE instance at `https://ce.judge0.com` with no API key required.

| Aspect | Details |
|--------|---------|
| Cost | Free public endpoint (no signup needed) |
| Languages used | Python 3.13, C (GCC 9.2), C++ (GCC 9.2), Node.js 18 |
| Limits | Shared public service — subject to rate limits under heavy load |
| Sandboxing | Judge0 runs each submission in an isolated environment |

For high-traffic production use, you can self-host [Judge0 CE](https://github.com/judge0/judge0) or subscribe via [RapidAPI](https://rapidapi.com/judge0-official/api/judge0-ce) and point to your instance with env vars (see below).

---

## Environment variables (optional)

No env vars are required for the default setup. These are only needed for custom Judge0 instances:

| Variable | Default | Purpose |
|----------|---------|---------|
| `JUDGE0_API_URL` | `https://ce.judge0.com` | Custom Judge0 server URL |
| `JUDGE0_API_KEY` | — | Auth token for self-hosted Judge0 |
| `JUDGE0_RAPIDAPI_HOST` | — | RapidAPI host (e.g. `judge0-ce.p.rapidapi.com`) |
| `USE_JUDGE0` | — | Set to `true` locally to use Judge0 instead of local compilers |

---

## Local development

By default, local dev uses installed system compilers:

```bash
npm run dev
# JavaScript → node
# Python     → python3
# C / C++    → gcc / g++
```

If you don't have compilers installed locally, add to `backend/.env`:

```env
USE_JUDGE0=true
```

This routes all languages through Judge0 (same as Vercel production behavior for Python/C/C++).

---

## Deployment on Vercel

No extra configuration is needed. When `process.env.VERCEL` is set:

- JavaScript runs in the in-process VM
- Python, C, and C++ are sent to Judge0 CE automatically

Just deploy — compilers work out of the box.

---

## Adding a new language

1. Add starter code + driver in the problem's `starterCode` array (see `seed.js` for examples)
2. Add a `<option>` in `frontend/src/pages/CodingWorkspace.jsx`
3. Add the language to `JUDGE0_LANG` in `judge0Runner.js` with the correct Judge0 `language_id` (look up at `GET https://ce.judge0.com/languages`)
4. Add security patterns to `BLOCKED_PATTERNS` in `codeRunner.js`
5. Handle the Vercel execution path in `codeRunner.js` if it cannot use Judge0
