# ProofSec XAI — Containerized Runtime (Node.js 20 + Python + Semgrep)
# Required because POST /api/scan spawns the `semgrep` binary via child_process.execFile.

FROM node:20-bookworm-slim AS base

# Install Python 3, pip, and Semgrep in a dedicated venv
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    python3-venv \
    ca-certificates \
    && python3 -m venv /opt/semgrep-venv \
    && /opt/semgrep-venv/bin/pip install --no-cache-dir --upgrade pip semgrep \
    && rm -rf /var/lib/apt/lists/*

ENV PATH="/opt/semgrep-venv/bin:${PATH}"
ENV SEMGREP_BIN_PATH="/opt/semgrep-venv/bin/semgrep"

WORKDIR /app

# Install Node dependencies
COPY package.json package-lock.json ./
RUN npm ci

# Copy application source and Prisma schema
COPY . .

# Generate Prisma client and build Next.js production bundle
RUN npx prisma generate && npm run build

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["sh", "-c", "npm run worker & npm start"]
