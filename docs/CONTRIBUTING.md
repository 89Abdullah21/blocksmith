# Contributing to Blocksmith

Thank you for your interest in contributing!

## Development setup

See [README.md](../README.md) for local setup instructions.

## Project conventions

### Code style

- TypeScript strict mode — no `any` without a justification comment
- `npm run lint` and `npm run typecheck` must pass
- Prettier for formatting (`npm run format`)

### Commits

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(builder): add drag-to-reorder sections
fix(preview): handle missing block.json gracefully
docs(block-standard): clarify scoping rules
test(renderer): add mustache edge case tests
```

Scopes: `builder`, `preview`, `library`, `auth`, `feed`, `export`, `db`, `ui`, `docs`

### Pull requests

1. Fork the repo and create a branch from `main`.
2. Write or update tests for your changes.
3. Make sure all checks pass: `npm run lint && npm run typecheck && npm run test && npm run build`.
4. Open a PR with a clear description of what and why.

## Adding a starter block

1. Create a new directory in `src/blocks/starter/<slot>/<block-id>/`.
2. Add `block.html`, `block.json`, and `README.md`.
3. Run the block validator to confirm it passes all Block Standard rules.
4. Add a test to `tests/unit/blocks/<block-id>.test.ts`.

See [BLOCK_STANDARD.md](BLOCK_STANDARD.md) for the full specification.

## Reporting security issues

Please do **not** open a public issue for security vulnerabilities. Email the maintainer directly instead.
