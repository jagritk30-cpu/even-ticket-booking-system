# ADR-001: npm Workspaces Monorepo Structure

## Context

The assessment requires a Node.js/TypeScript Express backend, a React/TypeScript/Tailwind SPA frontend, a single Git history showing TDD progression, a root `prompts/` folder, test reports, and a root `README.md`.

## Decision

Use a **single-repository npm workspaces monorepo** with two workspace packages (`backend/` and `frontend/`) coordinated by a root `package.json`.

## Justification

- **Zero extra global tooling:** `npm` (v11.12.1) and `Node` (v25.4.0) are installed locally, whereas `pnpm` and `corepack` are not available in this environment. Using npm workspaces avoids setup friction locally and in CI.
- **Single TDD history & deliverables:** Keeps backend, frontend, CI workflows, `docs/`, `prompts/`, `reports/`, and `README.md` unified in one repository / `.bundle` as required by the assessment.
- **Clean deployability:** `backend/` and `frontend/` maintain independent `package.json`, `tsconfig.json`, build, and test configs so each can be deployed separately (e.g., Render/Railway + Vercel).

## Alternatives Considered

- **pnpm workspaces:** Rejected because `pnpm` and `corepack` are not installed in the target environment.
- **Separate repositories:** Rejected because the assessment requires a single repository/bundle with unified commit history.
