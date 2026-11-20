# Project Instructions

## Source of truth and scope

- Read `docs/PRD.md` and the relevant approved specification and GitHub Issue before making a change.
- Treat the PRD and approved issue scope as authoritative. Do not invent requirements; record unresolved choices as `OPEN DECISION` in the relevant specification.
- Work on one GitHub Issue at a time. Keep changes within its scope and do not begin another Issue without direction.
- Write repository documentation, specifications, Issues, pull requests, commits, and AI prompts in English.

## Development workflow

- Use Spec-Driven Development: clarify requirements and executable acceptance criteria in the specification before implementation. Link each specification to its GitHub Issue and relevant test cases.
- Use Test-Driven Development for implementation: add a failing test (RED), make the smallest change that passes (GREEN), then refactor and run appropriate regression checks.
- Do not implement behavior that is not specified. Surface conflicts or missing decisions instead of silently choosing a rule.
- Preserve auditability for operational changes and corrections; never erase history silently.
- Do not add dependencies or alter architecture unless the active Issue requires it.

## Product and UI requirements

- The staff interface is Persian-first and right-to-left (RTL). Apply RTL layout and reading order consistently to pages, forms, tables, navigation, dialogs, and responsive layouts.
- Use Persian user-facing labels and customer SMS text; keep source keys and implementation identifiers in English.
- Support accessible contrast, keyboard navigation, visible focus, clear errors, and semantic status labels. Do not communicate status by color alone.
- Dates may be presented in Jalali format; stored timestamps must remain timezone-aware canonical timestamps.

## Completion

- Verify each acceptance criterion with the appropriate checks and report the exact checks performed and any remaining `OPEN DECISION`s.
- Update the relevant specifications when approved requirements change.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
