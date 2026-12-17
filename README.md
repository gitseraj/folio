# Folio

An open-source, AI-controlled canvas for notes and ideas. Folio is designed
to feel like a clean, infinite white sheet: you can create and arrange notes
by hand, or ask an AI agent to do it with the same canvas tools.

> **Build status: complete — all ten phases implemented.**
> Folio is a local-first canvas you can edit by hand, drive through a typed
> action API, ask Gemini to change, or dictate by voice. It includes layout
> intelligence, web-grounded research, diagrams, export/import, open-source
> documentation, and a final quality pass. Browser verification of the
> AI-dependent features is the remaining manual step once a real Gemini key is
> configured.

## Requirements

- Node.js 20 or newer
- npm 10 or newer

## Run locally

```bash
npm install
npm run dev
```

Vite prints the local URL (usually `http://localhost:5173`).

### Enable the AI agent (Gemini or Groq)

The command bar is disabled until you add a key:

```bash
cp .env.example .env.local
# paste your key in .env.local, then:
npm run dev
```

**Gemini:** set `VITE_GEMINI_API_KEY`. Default model: `gemini-3.5-flash-lite` (override with `VITE_GEMINI_MODEL`).  
**Groq:** set `VITE_GROQ_API_KEY` (or a `gsk_...` key in `VITE_GEMINI_API_KEY`) — Folio auto-detects Groq. Default model: `openai/gpt-oss-120b` (override with `VITE_GEMINI_MODEL`).

Restart the dev server after editing `.env.local`.

> Vite embeds `VITE_*` values in the browser bundle. That is fine for local,
> single-user development, but do not ship a production build with a private key
> in it — use a small server-side proxy with a non-`VITE_` env variable instead.
> The key is never written into a document or local storage by Folio.

## Scripts

| Command             | Description                                      |
| ------------------- | ------------------------------------------------ |
| `npm run dev`       | Start the development server with hot reload.    |
| `npm run build`     | Type-check and create a production build.        |
| `npm run preview`   | Serve the production build locally.              |
| `npm run typecheck` | Run the TypeScript compiler without emitting.    |
| `npm run test`      | Run the Vitest unit suite once.                  |
| `npm run test:watch`| Run the unit suite in watch mode.                |
| `npm run security:check` | Scan for key-like strings and verify `.gitignore`. |



The microphone in the command bar turns speech into canvas commands.

- **Push to talk** — tap the mic, speak, and tap again (or pause) to finish.
  Interim words appear live, and the final transcript becomes the instruction.
- **Hands-free commands** — with the default setting, a finished transcript is
  sent to the agent immediately. Turn off *Send dictated commands immediately*
  in Settings to review the text before sending.
- **Spoken replies** — optionally enable *Speak Folio's reply* in Settings to
  hear a short confirmation through browser speech synthesis.
- **Graceful limitations** — the mic is disabled with an explanation when the
  browser lacks Web Speech recognition, when there is no API key, or while the
  agent is working. Denied access, missing microphones, and network errors are
  reported in plain language.

Voice recognition needs a browser that implements the Web Speech API (Chrome
or Edge) and microphone permission. Audio is processed by the browser's speech
service; Folio does not record or store it.


## What works in Phase 9

Open-source and security basics are in place.

- `LICENSE` (MIT), `CONTRIBUTING.md`, and `SECURITY.md`.
- `.env.example` documents configuration; `.env.local` and other secrets are
  gitignored and never written into a document.
- Image URLs are restricted to `http(s)`, `data:image`, and `blob:` schemes.
- Markdown and SVG exports escape user text.

## What works in Phase 10

The final pass removes stale "coming soon" copy, keeps the renderer behind the
adapter boundary, and leaves a single verified baseline: `npm run typecheck`,
`npm test`, and `npm run build`. The only deferred work is live testing with a
real Gemini key, which is a user-side step rather than a code gap.

## Project structure

```text
src/
  components/
    canvas/       Canvas surface, toolbars, dialogs, and custom node views
    command/      Floating AI command bar
    header/       Header and document switcher
    settings/     Settings dialog
    ui/           Small shared primitives (IconButton, Modal, Switch)
  features/
    agent/        Gemini client, tool declarations, prompt, and run loop
    canvas/
      api/        Typed action contract, validator, executor, and read model
      ...         Object model, pure operations, UI actions, history
    documents/    Typed document model and persisted document store
    export/       JSON, Markdown, and SVG export
    preferences/  Theme and UI preferences
    voice/        Web Speech recognition, dictation hook, speech output
  lib/            Small framework-agnostic helpers (including URL safety)
  styles/         Design tokens and global base styles
```

The document model is a typed graph of `CanvasObject` and `CanvasConnector`
records that is independent of any renderer. Rendering goes through
`src/features/canvas/adapter.ts`, so the canvas library can be swapped without
touching document management or the future AI tools. Phase 2 renders with
[React Flow](https://reactflow.dev) (`@xyflow/react`, MIT).

## Data and privacy

Documents and preferences are stored in this browser's `localStorage` under
`folio.documents` and `folio.preferences`. There is no account, backend, or
analytics yet. No API keys are present in the repository. Images added from a
file are embedded as data URLs, so keep them small (under 3 MB) to stay within
local-storage limits.





## License

MIT. See `LICENSE`. Contribution and security guidelines live in
`CONTRIBUTING.md` and `SECURITY.md`.
