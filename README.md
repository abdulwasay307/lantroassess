# AntigravityCode: Technical Assessment Platform

A professional, production-ready coding assessment platform (similar to LeetCode/HackerRank) designed to screen intern developers. The platform evaluates solutions against hidden and visible test cases using a sandboxed local compiler runner, tracks candidate proctoring logs, and showcases telemetry analytics.

---

## Technical Stack
- **Backend API**: Node.js, Express, MongoDB (Mongoose), JWT, Child Process compilation.
- **Frontend App**: React (Vite), Vanilla CSS (glassmorphism details, responsive variables, Outfit + Fira Code fonts), Monaco Editor integration.
- **Orchestration**: Concurrently for running full stack servers simultaneously.

---

## Directory Layout
```text
├── backend/
│   ├── src/
│   │   ├── controllers/      # Auth, Admin, Candidate controllers
│   │   ├── models/           # Mongoose schemas (Candidate, Problem, Test, etc.)
│   │   ├── routes/           # Express API endpoints
│   │   ├── utils/            # Mongoose DB, Child-Process Code Execution runner
│   │   └── server.js         # Entry point
│   ├── temp/                 # Sandbox file executions
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/       # Custom SplitPane, Toast Context, Webcam Feeds
│   │   ├── pages/            # Landing, Login, Workspace, Admin, Analytics
│   │   ├── App.jsx           # Routing configuration
│   │   ├── main.jsx          # Entry point
│   │   └── index.css         # Custom dark theme variables & design system
│   └── package.json
│
├── package.json              # Monorepo task runner script
└── problems.txt              # Standard algorithms seed reference
```

---

## Environment Setup

### 1. Backend Configuration
Create or configure the `backend/.env` file:
```env
PORT=5001
MONGODB_URI=mongodb://127.0.0.1:27017/coding-assessment
JWT_SECRET=super_secret_jwt_key_lantrotech_2026
NODE_ENV=development
```
*Note: If you have a remote MongoDB URI, replace `MONGODB_URI` with your connection string.*

---

## Quick Start Guide

### 1. Install Dependencies
Run from the root directory:
```bash
npm run install:all
```

### 2. Populate Database (Seeding)
This creates the **Admin user** and inserts the **6 algorithms** (keypad sequences, longest valid parenthesis, Morse translator, etc.) into your MongoDB:
```bash
npm run seed
```

**Default Admin Credentials**:
- **Email**: `admin@lantrotech.com`
- **Password**: `admin123`

### 3. Run Development Servers
Start both the Express API and Vite React server concurrently with a single command:
```bash
npm run dev
```
- **Frontend Port**: [http://localhost:5173](http://localhost:5173)
- **Backend API**: [http://localhost:5001](http://localhost:5001)

---

## Feature Overview

### 1. Proctor Shield (Anti-Cheating)
- **Fullscreen Lock**: Escaping fullscreen displays a proctor warning overlay block.
- **Tab & Window Monitor**: Leaving the browser workspace focus logs warning flags. Exceeding the test tab limit (configurable by admin) auto-submits the candidate's paper.
- **Clipboard Block**: Attempts to copy problem descriptions or paste external snippets are disabled.
- **Webcam Feed**: Active proctor camera streams live onto the candidate workspace.

### 2. Sandbox Code Execution
- Supports Javascript (Node.js) and Python scripts.
- Blocks malicious command strings (`os.system`, `child_process`, `shutil`, `require('fs')`, `subprocess`, etc.) for platform security.
- Compiles solutions against sample test inputs during "Run Code" and hidden grading inputs during "Submit Solution" with strict 3-second limits.
- Accumulates highest-scoring submission values per problem to calculate candidate final ranks.
