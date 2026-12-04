# Automotive Import CRM

Persian-first, right-to-left operations dashboard foundation for automotive imports.

## Requirements

- Node.js 20.9 or newer
- npm
- Liara PostgreSQL configured through `DB_URI`

## Getting started

```bash
npm install
Copy-Item .env.example .env.local # PowerShell; use cp on macOS/Linux
npm run dev
```

Open http://localhost:3000. Server-side database operations use the shared `pg` pool configured by `DB_URI`.

## Development commands

```bash
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
```

Set `DB_URI` in `.env.local` to the server-side PostgreSQL connection string. Database migrations are manual SQL in `database/migrations`; do not run commands against a protected database unless explicitly authorized. Playwright browsers may need installation with `npx playwright install`.

## Stack

Next.js App Router, TypeScript strict mode, Tailwind CSS, shadcn/ui configuration, PostgreSQL through `pg`, Vitest, React Testing Library, Playwright, ESLint, and Prettier.
