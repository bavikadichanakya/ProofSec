<div align="center">
  <img src="public/logo.png" alt="ProofSec XAI Logo" width="150" height="150" />
  <h1>ProofSec XAI</h1>
  <p><strong>Enterprise-Grade Explainable AI Security Scanning Platform</strong></p>

  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
  [![Next.js](https://img.shields.io/badge/Next.js-15.0-black?logo=next.js)](https://nextjs.org/)
  [![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.0-38B2AC?logo=tailwind-css)](https://tailwindcss.com/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?logo=typescript)](https://www.typescriptlang.org/)
  [![Supabase](https://img.shields.io/badge/Supabase-DB-3ECF8E?logo=supabase)](https://supabase.com/)

  <p align="center">
    <a href="#overview">Overview</a> •
    <a href="#features">Features</a> •
    <a href="#architecture">Architecture</a> •
    <a href="#tech-stack">Tech Stack</a> •
    <a href="#installation">Installation</a> •
    <a href="#security">Security</a>
  </p>
</div>

---

## 📖 Overview

**ProofSec XAI** is a next-generation static application security testing (SAST) platform. Traditional SAST tools generate massive amounts of false positives and provide little to no context. ProofSec XAI bridges the gap by combining deterministic rule-based engines (Semgrep) with a highly advanced **Sequential Security Analysis Engine (SSAE)** powered by Google Gemini. 

It not only finds vulnerabilities but structurally verifies them, explains the semantic attack path, and generates react-flow visualizations of the exact exploit trajectory.

<div align="center">
  <!-- Provide screenshot paths here or placeholder URLs -->
  <img src="https://via.placeholder.com/800x450/09090b/e2e8f0?text=Investigation+Dashboard" alt="Dashboard Screenshot" />
</div>

## ✨ Features

- **Hybrid Analysis Pipeline**: Fuses deterministic engine results (Semgrep) with AI heuristic analysis to drastically reduce false positives.
- **Explainable AI (XAI)**: Generates highly detailed semantic explanations, root cause analyses, and visual attack path step-throughs.
- **Visual Attack Timelines**: Replay exactly how an attacker traverses the application sinks using interactive node graphs (React Flow).
- **Enterprise UI**: Built on modern design principles with Slate/Zinc palettes, glassmorphism, and responsive micro-animations.
- **Production-Ready API**: Fully hardened API backend featuring in-memory rate limiting, environment validation, Zip Slip prevention, and structured telemetry.

## 🏗 Architecture

ProofSec XAI operates on a robust Pipeline Orchestration architecture, separating the web frontend from the deep analysis engine.

### High-Level System Architecture

```mermaid
graph TD
    %% Entities
    U((User))
    
    subgraph Frontend [Next.js Frontend]
        D[Dashboard]
        M[Monaco Editor]
        RF[React Flow Timeline]
    end

    subgraph API_Layer [Next.js API]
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
        SE[(Semgrep Engine)]
        GE[(Google Gemini LLM)]
        DB[(Supabase)]
    end

    %% Flows
    U -->|Uploads Code / ZIP| D
    D -->|Renders Code| M
    D -->|Renders Attack Path| RF
    D -->|JSON Payload| API
    API -->|Downloads files if bucket path| DB
    API -->|Initializes Context| O
    
    O --> FD
    FD --> SA
    SA <-->|Scans Code| SE
    SA --> AIF
    AIF <-->|AI Discovery| GE
    AIF --> EE
    EE --> EV
    EV <-->|Validates Snippets| GE
    EV --> CFB
    CFB -->|Normalized JSON| API
    
    API -->|Metrics & Findings| D
    
    %% Styling
    classDef primary fill:#0f172a,stroke:#38bdf8,stroke-width:2px,color:#fff;
    classDef secondary fill:#1e293b,stroke:#94a3b8,stroke-width:2px,color:#fff;
    classDef external fill:#334155,stroke:#10b981,stroke-width:2px,color:#fff;
    classDef user fill:#64748b,stroke:#cbd5e1,stroke-width:2px,color:#fff;

    class U user;
    class D,M,RF primary;
    class API,O,FD,SA,AIF,EE,EV,CFB secondary;
    class SE,GE,DB external;
```

### Analysis Pipeline Flow

1. **File Discovery**: Extracts repositories, temp files, or ZIPs directly from Supabase Storage or raw upload.
2. **Static Analysis (Deterministic)**: Runs high-speed local engine rules via `semgrep`.
3. **AI Fallback Analysis**: Engages Gemini LLMs to parse context where deterministic rules fail.
4. **Evidence Extraction**: Maps raw rule violations to code snippets and execution traces.
5. **Verification Layer**: Validates whether the evidence genuinely represents a vulnerability using multi-shot AI verification.
6. **Canonical Finding Builder**: Formats the verified findings into a standardized `CanonicalFinding` object injected with remediation steps, CWE, and OWASP categorizations.

## 💻 Tech Stack

- **Frontend**: Next.js (App Router), React 19, TailwindCSS v4, Framer Motion, GSAP.
- **Components**: shadcn/ui, Radix UI, Monaco Editor, React Flow.
- **Backend**: Next.js API Routes, Node.js `child_process`.
- **Database / Storage**: Supabase (PostgreSQL & Object Storage).
- **Security Engine**: Semgrep, Google Gemini 2.5 Flash API.

## 📂 Folder Structure

```text
proof-sec/
├── public/                 # Static assets
├── prisma/                 # Database ORM schema
├── src/
│   ├── app/                # Next.js App Router (Pages & API Routes)
│   │   ├── api/scan/       # Core Pipeline API Endpoint
│   │   └── dashboard/      # Primary Application UI
│   ├── components/         # Reusable UI components (shadcn/ui)
│   └── lib/
│       ├── env.ts          # Environment Validation
│       ├── logger.ts       # Structured Logging
│       ├── security/       # Core SSAE Logic
│       │   ├── engines/    # Deterministic SAST Wrappers
│       │   ├── pipeline/   # Sequential Pipeline Stages
│       │   ├── providers/  # AI Integration (Gemini)
│       │   └── orchestrator/ # Pipeline Execution & FS Management
├── semgrep.yml             # Custom enterprise Semgrep rules
└── next.config.ts          # Application Configuration (CORS, Headers)
```

## 🚀 Installation & Running

### Prerequisites
- Node.js (v20+)
- Python / Semgrep installed globally (`pip install semgrep` or equivalent)
- Supabase Project (URL & Anon Key)
- Google Gemini API Key

### Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-org/proofsec-xai.git
   cd proofsec-xai
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Create a `.env` file in the root directory:
   ```env
   GEMINI_API_KEY="your_gemini_api_key"
   NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
   NEXT_PUBLIC_SUPABASE_ANON_KEY="your_anon_key"
   API_SECRET_TOKEN="your_secure_random_token"
   SEMGREP_BIN_PATH="semgrep" # Optional: Absolute path if not in global PATH
   ```

4. **Run the Development Server:**
   ```bash
   npm run dev
   ```
   Navigate to `http://localhost:3000` to view the application.

## 🌍 Demo

*(Insert link to live demo or demonstration video here)*

## 🛣 Roadmap

- [x] Integrate Semgrep as primary deterministic engine.
- [x] Build Sequential Security Analysis Engine (SSAE).
- [x] Implement React Flow timeline visualizations.
- [x] Hardening API layer (Zip Slip, Path Traversal, Rate Limiting).
- [ ] Add GitHub / GitLab App Integration for direct repository scanning.
- [ ] Support custom Dockerized engine runners.
- [ ] Implement team-based RBAC (Role-Based Access Control).

## 🛡 Security

ProofSec XAI takes its own security seriously. The application features:
- **Strict Input Validation**: Rejection of malformed analysis requests.
- **RCE Prevention**: Uses `execFile` array arguments to prevent shell interpolation.
- **FS Isolation**: Temp directory generation and `path.basename` enforcement prevents path traversal.
- **Zip Validation**: Built-in Zip Slip protections.
- **LLM Prompt Defenses**: XML Delimiter fencing for all untrusted source code inputs.

If you discover a vulnerability, please do NOT open a public issue. Email `security@proofsec.example.com`.

## 📜 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.


---

## 🛡️ Runtime AI Security, DAST & Regulatory Compliance (v0.2+)

ProofSec now extends beyond SAST into live AI runtime protection, continuous adversarial red-teaming, and automated regulatory compliance:

### 1. Real-Time Runtime Guardrail & API Traffic Interceptor
- **Modules:** `src/lib/guardrails/` (`detectors/promptInjection.ts`, `detectors/sensitiveData.ts`, `policyEngine.ts`, `proxyInterceptor.ts`, `guardrailStore.ts`)
- **Capabilities:** Intercepts inbound prompts, tool-call arguments, and outbound model responses with sub-millisecond regex/heuristic detection for prompt injections, jailbreaks, indirect context poisoning, PII (email, Aadhaar, PAN, SSN, cards), and API keys/secrets.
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
