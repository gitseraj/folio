# Security policy

Folio is an open-source, local-first canvas application. There is no server,
account, or analytics service.

## Reporting a vulnerability

Do not open a public issue for a security problem. Email the maintainers or
use your platform's private vulnerability reporting feature with:

- a short description of the issue,
- steps to reproduce,
- the affected version or commit, and
- any suggested mitigation.

You should get an acknowledgement within a week. Please give maintainers a
reasonable window to fix the issue before disclosing it publicly.

## Secrets

The optional Gemini integration reads `VITE_GEMINI_API_KEY` from `.env.local`.
That file is gitignored. Never paste a key into source, a document, a test, or
an issue. Note that Vite embeds `VITE_*` values into the browser bundle: this
is acceptable for local single-user development, but a hosted deployment
should proxy the Gemini API through a server and keep the key server-side.

## Untrusted content

Canvas text and image URLs are treated as data, not instructions. Image sources
are restricted to `http(s)`, `data:image`, and `blob:` URLs. Exported SVG and
Markdown escape user text. Agent tool output is validated by the Canvas Action
API before it can change a document.

## Before publishing

- Run `npm run security:check`. It scans publishable files for key-like strings
  and verifies that `.gitignore` still excludes `.env` files and `dist`.
- Never commit `.env.local`. A local `dist/` built while a key is configured
  contains that key in its JavaScript bundle; `dist` is gitignored, but delete
  and rebuild it without the key before sharing build artifacts.
- In GitHub Actions, store the key as the repository secret
  `VITE_GEMINI_API_KEY`. Do not put it in workflow YAML, commits, issues, or
  screenshots.
- For a public site, use a server-side proxy instead of a `VITE_` key. GitHub
  Pages serves static files, so any key used there is public.
- Rotate a key immediately if it is ever committed or exposed.
