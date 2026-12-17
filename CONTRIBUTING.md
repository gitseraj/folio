# Contributing to Folio

Thanks for helping improve Folio. The project is intentionally small and
modular so changes stay easy to review.

## Development setup

```bash
npm install
cp .env.example .env.local   # optional: add a Gemini key for agent work
npm run dev
```

Never commit `.env.local`. If you need to change the Gemini model, set
`VITE_GEMINI_MODEL` in `.env.local`.

## Before opening a pull request

- `npm run security:check`
- `npm run typecheck`
- `npm test`
- `npm run build`

Keep new canvas behaviour in the typed document model and the pure operations
in `src/features/canvas/operations.ts`. Renderer-specific code belongs in
`src/features/canvas/adapter.ts` and the components under `src/components`, so
the document can outlive a change of canvas library.

## Principles

- The document is plain typed data; selection, editing state, and measurements
  are not persisted.
- Agent writes go through the Canvas Action API, never straight into the store.
- Secrets stay in environment variables and never enter a document or a log.
- Prefer small, boring changes over clever ones.

Please report security issues privately as described in `SECURITY.md`.
