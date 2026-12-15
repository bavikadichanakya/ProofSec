<div align="center">
  <h1>ProofSec XAI</h1>
  <p><strong>Explainable AI Security Scanning, Runtime Guardrails &amp; Adversarial DAST Platform</strong></p>

  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
  [![Next.js](https://img.shields.io/badge/Next.js-16.2-black?logo=next.js)](https://nextjs.org/)
  [![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.0-38B2AC?logo=tailwind-css)](https://tailwindcss.com/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?logo=typescript)](https://www.typescriptlang.org/)
  [![Supabase](https://img.shields.io/badge/Supabase-DB-3ECF8E?logo=supabase)](https://supabase.com/)

  <p align="center">
    <a href="#-overview">Overview</a> •
    <a href="#-before--after-real-scan-example-cwe-78">Example</a> •
    <a href="#-architecture">Architecture</a> •
    <a href="#-installation--running">Installation</a> •
    <a href="#-security">Security</a>
  </p>
</div>

---

## 📖 Overview

**ProofSec XAI** is a static application security testing (SAST) and AI runtime security platform. It combines deterministic rule-based scanning (Semgrep, using both `auto` rulesets and custom taint rules in `semgrep.yml`) with a **Sequential Security Analysis Engine (SSAE)** powered by Google Gemini.

Rather than stopping at raw pattern matches, ProofSec verifies findings against extracted code evidence, maps them to a standardized `CanonicalFinding` schema (CWE + OWASP), and generates step-by-step attack paths rendered in Monaco Editor and React Flow.

## ✨ Features

- **Hybrid Analysis Pipeline**: Combines deterministic Semgrep taint/pattern rules (`semgrep.yml`) with multi-stage AI verification and fallback analysis.
- **Explainable AI (XAI)**: Produces semantic explanations, engineering root causes, remediations, and structured attack paths for each verified finding.
- **Interactive Investigation UI**: Inspects flagged lines in Monaco Editor alongside interactive attack-path graphs in React Flow (`/dashboard/investigate`).
- **Hardened Scan API**: Uses `execFile` argument arrays (no shell interpolation), `path.basename` / temp-dir isolation, Zip Slip checks, XML-delimited untrusted code fencing, and rate limiting.

---

## 🔍 Before & After: Real Scan Example (CWE-78)

Below is an actual end-to-end trace from running ProofSec against [`examples/vulnerable-app.js`](examples/vulnerable-app.js) (full output recorded in [`examples/final-scan.json`](examples/final-scan.json)).

### 1. Vulnerable Input (`examples/vulnerable-app.js`, lines 24–29)

```javascript
app.get('/ping', (req, res) => {
  // Command Injection
  exec('ping -c 4 ' + req.query.ip, (err, stdout) => {
    res.send(stdout);
  });
});
```

### 2. Deterministic Rule & Raw Semgrep Match

ProofSec runs Semgrep with both `--config semgrep.yml` (custom taint rules) and `--config auto`:

```yaml
# Excerpt from semgrep.yml
- id: proofsec-command-injection
  mode: taint
  pattern-sources:
    - pattern-either:
        - pattern: req.query
        - pattern: req.body
        - pattern: req.params
  pattern-sinks:
    - pattern: $EXEC(...)
    - requires: EXEC_FUNCTION
  message: "Untrusted input passed directly to an OS command execution sink."
  languages: [javascript, typescript]
  severity: ERROR
  metadata:
    cwe: "CWE-78"
    owasp: "A03:2021-Injection"
```

Raw Semgrep match captured by `SemgrepEngine`:
- **Rule ID**: `javascript.lang.security.detect-child-process.detect-child-process`
- **Location**: `vulnerable-app.js:26`

### 3. Verified `CanonicalFinding` + Attack Path (`examples/final-scan.json`)

After `EvidenceExtractionStage`, `EvidenceVerificationStage`, `AISecurityAnalysisStage`, and `CanonicalFindingBuilderStage`, ProofSec emits a normalized `CanonicalFinding`:

```json
{
  "metadata": {
    "id": "bc501de2-7435-4c42-9179-2287a1c981de",
    "title": "Detected calls to child_process from a function argument `req`. This could lead to a command injection if the input is user controllable.",
    "cwe": "CWE-78",
    "owaspCategory": "OWASP A03:2021-Injection",
    "severity": "CRITICAL",
    "confidence": "High",
    "category": "Static Analysis Finding",
    "source": "HYBRID"
  },
  "evidence": {
    "strength": "HIGH",
    "status": "VERIFIED"
  },
  "deterministic": {
    "ruleMatch": "javascript.lang.security.detect-child-process.detect-child-process",
    "file": "vulnerable-app.js",
    "lineNumber": 26,
    "trace": [
      {
        "file": "vulnerable-app.js",
        "startLine": 23,
        "endLine": 29,
        "highlightLine": 26,
        "codeSnippet": "app.get('/ping', (req, res) => {\n  // Command Injection\n  exec('ping -c 4 ' + req.query.ip, (err, stdout) => {\n    res.send(stdout);\n  });\n});"
      }
    ]
  },
  "aiAnalysis": {
    "semanticExplanation": "The application directly uses user-controlled input (`req`) to execute commands via `child_process`, creating a command injection vulnerability.",
    "engineeringRootCause": "Insufficient input validation and sanitization when passing user-supplied data directly to system command execution functions, allowing arbitrary commands to be injected.",
    "attackPath": [
      {
        "step": "Attacker provides malicious input.",
        "description": "An attacker crafts a request containing malicious commands (e.g., `& rm -rf /`) within a parameter that is subsequently passed to `child_process`."
      },
      {
        "step": "Application executes command.",
        "description": "The application executes the `child_process` call, incorporating the attacker's malicious input directly into the command string."
      },
      {
        "step": "Malicious command runs.",
        "description": "The operating system executes the combined command, including the attacker's injected commands, potentially leading to arbitrary code execution on the server."
      }
    ],
    "remediation": "Avoid using `child_process` with user-supplied input. If absolutely necessary, use `child_process.execFile` with a fixed command and pass user input as separate arguments, ensuring all arguments are properly escaped or validated against an allow-list."
  },
  "supportingEngines": ["Semgrep"]
}
```

---

## 🏗 Architecture

ProofSec XAI operates on a Pipeline Orchestration architecture, separating the Next.js frontend from the Sequential Security Analysis Engine (SSAE).

### High-Level System Architecture

```mermaid
graph TD
    U((User))

    subgraph Frontend [Next.js Frontend]
        D[Dashboard]
        M[Monaco Editor]
        RF[React Flow Timeline]
    end

    subgraph API_Layer [Next.js API — Container / VPS Runtime]
        API[POST /api/scan]
    end

    subgraph SSAE [Sequential Security Analysis Engine]
        O[Orchestrator]
        FD[File Discovery]
        SA[Static Analysis]
        AIF[AI Fallback]
        EE[Evidence Extraction]
        EV[Verification Layer]
        CFB[Canonical Finding Builder]
    end

    subgraph External [Engines & Providers]
        SE[(Semgrep CLI Binary)]
        GE[(Google Gemini LLM)]
        DB[(Supabase)]
    end

    U -->|Uploads Code / ZIP| D
    D -->|Renders Code| M
    D -->|Renders Attack Path| RF
    D -->|JSON Payload| API
    API -->|Downloads files if bucket path| DB
    API -->|Initializes Context| O

    O --> FD
    FD --> SA
    SA <-->|execFile semgrep| SE
    SA --> AIF
    AIF <-->|AI Discovery| GE
    AIF --> EE
    EE --> EV
    EV <-->|Validates Snippets| GE
    EV --> CFB
    CFB -->|Normalized JSON| API

    API -->|Metrics & Findings| D
```

### Runtime Environment & Deployment

`POST /api/scan` invokes `SemgrepEngine` (`src/lib/security/engines/SemgrepEngine.ts`), which spawns the local `semgrep` binary via Node.js `child_process.execFile` (`SEMGREP_BIN_PATH`, up to a 180s scan timeout).

Because of this:
- **Container / VPS hosting is required** for full SAST scanning (e.g., Docker, Railway, Fly.io, Render, or a Linux VM) where both **Node.js 20+** and **Python + `semgrep`** are installed in the same runtime.
- **Stateless serverless platforms** (such as Vercel Functions) do not bundle the Python `semgrep` binary and enforce short execution timeouts; if `semgrep` is unavailable, `SemgrepEngine` logs a warning and skips static analysis.
- Use the included [`Dockerfile`](Dockerfile) to build a self-contained image with Node.js 20, Python 3, `semgrep`, Prisma, and Next.js.

### Analysis Pipeline Flow

1. **File Discovery**: Extracts repositories, temp files, or ZIPs from Supabase Storage or raw upload.
2. **Static Analysis (Deterministic)**: Runs `semgrep scan` with `semgrep.yml` and `auto` rulesets.
3. **AI Fallback Analysis**: Engages Gemini LLMs to analyze context where deterministic rules do not fire.
4. **Evidence Extraction**: Maps raw rule violations to code snippets and execution traces.
5. **Verification Layer**: Validates whether extracted evidence represents a real vulnerability.
6. **Canonical Finding Builder**: Formats verified findings into `CanonicalFinding` JSON with remediation, CWE, and OWASP metadata.

## 💻 Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, TailwindCSS v4, Framer Motion, GSAP.
- **UI Components**: shadcn/ui, Radix UI, Monaco Editor, React Flow (`@xyflow/react`).
- **Backend**: Next.js API Routes, Node.js `child_process.execFile`, Prisma ORM.
- **Database / Storage**: Supabase (PostgreSQL & Object Storage).
- **Security Engine**: Semgrep CLI, Google Gemini (`@google/genai`).

## 📂 Folder Structure

```text
ProofSec/
├── Dockerfile              # Node.js 20 + Python 3 + Semgrep container image
├── LICENSE                 # MIT License
├── semgrep.yml             # Custom Semgrep taint & security rules
├── examples/
│   ├── vulnerable-app.js   # Sample vulnerable Express app for local testing
│   └── final-scan.json     # Sample CanonicalFinding output from scanning vulnerable-app.js
├── prisma/                 # Database ORM schema & migrations
├── public/                 # Static assets
├── src/
│   ├── app/                # Next.js App Router (Pages & API Routes)
│   │   ├── api/scan/       # Core Pipeline API Endpoint
│   │   └── dashboard/      # Primary Application UI
│   ├── cli/                # Unified ProofSec CLI
│   ├── components/         # Reusable UI components (shadcn/ui)
│   └── lib/
│       ├── env.ts          # Zod environment validation
│       ├── logger.ts       # Structured Pino logging
│       ├── compliance/     # EU AI Act & India DPDP compliance engine
│       ├── dast/           # Adversarial red-teaming suites & runner
│       ├── guardrails/     # Runtime prompt-injection & PII interceptor
│       └── security/       # Core SSAE logic (engines, pipeline, providers, orchestrator)
└── next.config.ts          # Next.js security headers & CORS configuration
```

## 🚀 Installation & Running

### Option 1: Docker (Recommended)

The included [`Dockerfile`](Dockerfile) packages Node.js 20, Python 3, and `semgrep` together so `POST /api/scan` works out of the box:

```bash
git clone https://github.com/bavikadichanakya/ProofSec.git
cd ProofSec

docker build -t proofsec-xai .
docker run --rm -p 3000:3000 --env-file .env proofsec-xai
```

### Option 2: Local Development

#### Prerequisites
- Node.js (v20+)
- Python 3 & Semgrep installed globally (`pip install semgrep`)
- Supabase Project (URL & Anon Key)
- Google Gemini API Key

#### Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/bavikadichanakya/ProofSec.git
   cd ProofSec
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Copy `.env.example` to `.env` and fill in your credentials:
   ```bash
   cp .env.example .env
   ```
   Expected variables in `.env`:
   ```env
   GEMINI_API_KEY="your_gemini_api_key"
   NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
   NEXT_PUBLIC_SUPABASE_ANON_KEY="your_anon_key"
   API_SECRET_TOKEN="your_secure_random_token"
   SEMGREP_BIN_PATH="semgrep" # Optional: Absolute path if not in global PATH
   ```

4. **Run Web App + Background Worker (One Command):**
   ```bash
   npm run dev:all
   ```
   This starts both Next.js (`http://localhost:3000`) and the background scan worker (`npm run worker`) together.

### How to Use ProofSec (4-Step Walkthrough)

1. **Start an Investigation**: Open `/dashboard/investigate` (or click **New Investigation**), then choose **Import from GitHub**, **Paste GitHub URL**, or **Upload ZIP**.
2. **Wait for the SSAE Pipeline**: The background worker runs Semgrep (`semgrep.yml` + `auto`) and Gemini verification, then opens the 3-pane results IDE.
3. **Inspect Findings**:
   - **Left (Explorer)**: Click any file or finding to jump to the flagged line.
   - **Center (Source Editor / Repository Risk Map)**: Read the code in Monaco Editor or switch to the interactive React Flow attack-path graph.
   - **Right (AI Security Copilot)**: View root cause, exploit trajectory, and recommended fix.
4. **Runtime & Compliance**: Use **Runtime Guardrails** (`/dashboard/guardrails`), **DAST Red-Team** (`/dashboard/red-team`), and **Compliance** (`/dashboard/compliance`) to test live AI safety policies and export audit reports.

### Quick Test

Once the server is running, scan `examples/vulnerable-app.js` directly against `POST /api/scan`:

```bash
curl -s -X POST http://localhost:3000/api/scan -H "Content-Type: application/json" -d "$(node -e 'console.log(JSON.stringify({code: require("fs").readFileSync("examples/vulnerable-app.js","utf8"), language:"javascript", fileName:"vulnerable-app.js"}))')"
```

## 🛣 Roadmap

- [x] Integrate Semgrep as primary deterministic engine (`semgrep.yml` + `auto`).
- [x] Build Sequential Security Analysis Engine (SSAE).
- [x] Implement Monaco Editor + React Flow timeline visualizations.
- [x] Harden API layer (Zip Slip, Path Traversal, `execFile`, Rate Limiting).
- [x] Containerize Node.js + Python + Semgrep runtime (`Dockerfile`).
- [ ] Add GitHub / GitLab App Integration for direct repository scanning.
- [ ] Implement team-based RBAC (Role-Based Access Control).

## 🛡 Security

ProofSec XAI enforces defensive controls across its own scan pipeline:
- **Fail-Closed Scan Auth**: `POST /api/scan` fails closed (`503`) in production if `API_SECRET_TOKEN` is unset, and validates Bearer tokens using constant-time `crypto.timingSafeEqual`.
- **Strict Input Validation**: Zod schema validation on environment and API inputs.
- **Command Injection Prevention**: Uses `child_process.execFile` with argument arrays (no shell interpolation).
- **FS Isolation**: Temp directory generation and `path.basename` enforcement prevent path traversal.
- **Zip Validation**: Built-in Zip Slip protections during archive extraction.
- **LLM Prompt Defenses**: XML delimiter fencing for untrusted source code inputs.

If you discover a vulnerability, please do **not** open a public issue. Report it privately via **GitHub Security Advisories** on this repository.

## 📜 License

This project is licensed under the MIT License.

---

## 🛡️ Runtime AI Security, DAST & Regulatory Compliance (v0.2+)

ProofSec extends beyond SAST into live AI runtime protection, continuous adversarial red-teaming, and automated regulatory compliance:

### 1. Real-Time Runtime Guardrail & API Traffic Interceptor
- **Modules:** `src/lib/guardrails/` (`detectors/promptInjection.ts`, `detectors/sensitiveData.ts`, `policyEngine.ts`, `proxyInterceptor.ts`, `guardrailStore.ts`)
- **Capabilities:** Intercepts inbound prompts, tool-call arguments, and outbound model responses with regex/heuristic detection for prompt injections, jailbreaks, indirect context poisoning, PII (email, Aadhaar, PAN, SSN, cards), and API keys/secrets.
- **Policy Modes:** `block`, `redact` (offset-preserving `[REDACTED:<TYPE>]`), and `log-only` per workflow.
- **API Endpoints:**
  - `POST /api/guardrails/intercept`
  - `GET /api/guardrails/events`
  - `GET / PUT /api/guardrails/policies`
- **Dashboard:** `/dashboard/guardrails`

### 2. Dynamic DAST & Adversarial Red-Teaming Engine
- **Modules:** `src/lib/dast/` (`suites/attackSuites.ts`, `dastRunner.ts`, `dastStore.ts`)
- **Attack Categories:** `prompt_injection`, `system_prompt_extraction`, `tool_abuse`, `data_exfiltration`, `indirect_context_poisoning`.
- **API Endpoints:** `POST /api/dast/scan`, `GET /api/dast/scan`
- **Dashboard:** `/dashboard/red-team`

### 3. Regulatory Compliance Engine (EU AI Act & India DPDP Act)
- **Modules:** `src/lib/compliance/` (`controls/euAiAct.ts`, `controls/indiaDpdp.ts`, `complianceEngine.ts`)
- **Frameworks:** EU AI Act (Articles 9, 12, 14, 15) & India Digital Personal Data Protection Act 2023 (Sections 4, 6, 8(5), 8(6), 8(7)).
- **Exports:** JSON, Markdown (`.md`), and HTML (`.html`) via `GET /api/compliance/report?framework=ALL&format=md`
- **Dashboard:** `/dashboard/compliance`

### 4. Unified CLI Usage

```bash
# Start standalone Runtime Guardrail HTTP proxy
npm run cli -- proxy --port 4010 --policy block --upstream https://api.openai.com/v1/chat/completions

# Run Dynamic DAST Red-Team scan (supports live URLs or mock://vulnerable, mock://hardened)
npm run cli -- dast --target mock://hardened

# Inspect recent runtime guardrail events
npm run cli -- events --limit 25 --action BLOCKED

# Export EU AI Act & India DPDP compliance report
npm run cli -- compliance --framework ALL --format md --out compliance-report.md
```

### 5. Running Tests & Checks

```bash
npm test            # Offline unit & integration suite (node:test via tsx)
npx tsc --noEmit    # TypeScript strict typecheck
npm run lint        # ESLint
```
