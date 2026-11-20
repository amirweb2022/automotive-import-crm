# Automotive Import CRM

Persian-first, right-to-left operations dashboard foundation for automotive imports.

## Requirements

- Node.js 20.9 or newer
- npm
- PostgreSQL for future database-backed features

## Getting started

```bash
npm install
Copy-Item .env.example .env.local # PowerShell; use cp on macOS/Linux
npm run dev
```

Open http://localhost:3000. The Phase 0 dashboard intentionally contains no operational or customer data.

## Development commands

```bash
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
npm run db:validate
npm run db:generate
```

Set `DATABASE_URL` in `.env.local` before using Prisma commands. The initial Prisma schema intentionally has no business models. Playwright browsers may need installation with `npx playwright install`.

## Stack

Next.js App Router, TypeScript strict mode, Tailwind CSS, shadcn/ui configuration, PostgreSQL/Prisma, Vitest, React Testing Library, Playwright, ESLint, and Prettier.
