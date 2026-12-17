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

## What works in Phase 1

The phase sections below describe what each phase added; later phases build on
earlier ones.

- Minimal light and dark themes, including a system theme option and a
  no-flash boot script.
- Understated header with the Folio wordmark, editable document title,
  document switcher, undo/redo, theme toggle, export, and settings.
- Pure white canvas in light mode and near-black canvas in dark mode, with an
  optional subtle dot grid.
- Floating command bar with a multi-line input, now connected to the Gemini
  agent and to voice dictation.
- Document creation, switching, renaming, and automatic local persistence.
- Settings dialog for theme and canvas grid preferences.
- Keyboard-accessible dialogs, focus states, and reduced-motion support.

## What works in Phase 2

- Objects: text, headings, bulleted/numbered/checklists, tables, shapes
  (rectangle, ellipse, diamond), images (URL or local file), and groups.
- Connectors between objects, with four connection points per object.
- Selection, multi-select, move, resize, duplicate, delete, group, ungroup,
  and bring-to-front / send-to-back.
- Text formatting for the selection: bold, italic, underline, size, color,
  alignment, heading level, list style, shape kind and fill, image fit.
- Zoom in/out, reset to 100%, and fit-to-content. The viewport is saved per
  document.
- Undo and redo for every manual edit, including drags, resizes, and typing
  sessions.
- Everything is saved to local storage and survives a refresh.

### Controls

| Action                        | How                                              |
| ----------------------------- | ------------------------------------------------ |
| Add an object                 | Buttons in the top-left canvas toolbar           |
| Edit text                     | Double-click the object                          |
| Select                        | Click, or drag a marquee on empty canvas         |
| Add to selection              | Shift-click                                      |
| Select all                    | `Ctrl/Cmd + A`                                   |
| Move                          | Drag the object, or arrow keys (`Shift` = 10 px) |
| Resize                        | Drag a corner or edge handle of a selected object|
| Connect                       | Drag from a connection point onto another object |
| Duplicate                     | `Ctrl/Cmd + D` or the selection toolbar          |
| Group / ungroup               | `Ctrl/Cmd + G` / `Ctrl/Cmd + Shift + G`          |
| Delete                        | `Delete` or `Backspace`                          |
| Undo / redo                   | `Ctrl/Cmd + Z` / `Ctrl/Cmd + Shift + Z`          |
| Pan                           | Middle-drag, right-drag, or hold `Space` and drag|
| Zoom                          | Scroll or pinch; bottom-right zoom controls      |
| Finish editing / clear select | `Escape`                                         |

## What works in Phase 3

The Canvas Action API in `src/features/canvas/api/` is the contract that the
future AI agent will call. It is deterministic, typed, and usable without any
model or network.

- **Typed actions** — `create`, `update`, `delete`, `duplicate`, `move`,
  `group`, `ungroup`, `reorder`, `format`, `connect`, `disconnect`, and
  `setViewport`. The discriminated union in `schema.ts` is the contract.
- **Validated input** — arbitrary JSON is parsed into actions or rejected with
  machine-readable errors containing `index`, `code`, and `path`. Bad fields
  never reach the document.
- **Atomic batches** — a batch applies completely or not at all, and one batch
  is a single undo step.
- **Read model** — `canvasApi.describe()` returns ids, types, geometry,
  content, selection, connectors, and viewport as plain JSON.
- **Returned ids** — `create`, `duplicate`, and `group` return their new ids so
  follow-up actions can refer to them. Selection follows created or affected
  objects.

In development the API is exposed in the console as `window.folio.canvas`:

```js
const doc = window.folio.canvas.describe();
const created = window.folio.canvas.apply(doc.documentId, [
  {
    type: "create",
    objects: [{ type: "text", x: 80, y: 80, text: "From the API" }],
  },
]);
window.folio.canvas.apply(doc.documentId, [
  { type: "format", ids: created.createdIds, format: { bold: true } },
]);
```

A rejected call returns `{ ok: false, errors: [...] }` and changes nothing.
The hand-editing UI and the API share the same underlying graph operations, so
both paths stay in sync.

## What works in Phase 4

The command bar is now a Gemini agent wired to that API.

- **Typed tools** — the model gets `describe_canvas` and
  `apply_canvas_actions`. Every write goes through the same validator and
  executor as a console call or a hand edit.
- **Canvas-aware context** — each instruction is sent with a compact snapshot
  of the current objects, ids, geometry, content, connectors, and viewport.
- **Recovery loop** — rejected batches return field-level errors to the model,
  which can correct and retry instead of silently failing. A run is capped at
  four model turns.
- **One undo per batch** — a model-produced batch is a single undo step, so
  Ctrl+Z rolls back an entire instruction.
- **Honest status** — the bar shows setup guidance without a key, a spinner
  while the model works, the final reply on success, and the API error message
  on failure.

Nothing from the conversation is stored in the document. The key comes only
from `.env.local`; it is never sent to Folio's storage or a third party other
than Google's Generative Language API.

## What works in Phase 5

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

## What works in Phase 6

Formatting and layout are first-class actions, not just manual dragging.

- **Alignment** — `align` puts selected objects on a shared edge or centre,
  horizontally or vertically.
- **Distribution** — `distribute` spaces three or more objects evenly, with an
  optional explicit gap.
- **Arrangement** — `arrange` places objects in a row, column, or grid; the
  agent is instructed to use it instead of many individual moves.
- Typed validation and single-step undo cover these actions exactly like every
  other canvas action.

## What works in Phase 7

The agent can research and build more than sticky notes.

- **Web grounding** — set `VITE_GEMINI_WEB_GROUNDING=true` in `.env.local` to
  include Google Search so current facts and image URLs can be grounded in
  results. It is off by default because some API plans return 429 for grounded
  requests; plain function calling works without it.
- **Images from the web** — grounded URLs are inserted as normal image objects
  with `src` and `alt`, still subject to the same URL safety rules.
- **Diagrams** — `createDiagram` turns a labelled node/link description into
  ordinary shapes and connectors on a horizontal, vertical, or grid layout.
  The result is editable and undoable like anything drawn by hand.

## What works in Phase 8

Export and document management are enabled.

- **Export** — the header menu offers Folio JSON (re-importable), Markdown
  (text outline), and SVG (vector snapshot of the canvas).
- **Documents** — the document menu can create, duplicate, import JSON, and
  delete documents. Deleting the last document creates a fresh blank one.
- Imported documents are normalized through the same model used for Phase 1
  data, so older or partial files remain usable.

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

## Roadmap

1. Phase 1 — foundation and shell — done
2. Phase 2 — real editable canvas — done
3. Phase 3 — typed Canvas Action API — done
4. Phase 4 — Gemini agent and typed commands — done
5. Phase 5 — voice commands — done
6. Phase 6 — formatting and layout intelligence — done
7. Phase 7 — web research, images, and diagrams — done
8. Phase 8 — export and document management — done
9. Phase 9 — open-source readiness and security — done
10. Phase 10 — final quality pass — done

## Publishing to GitHub

### Preflight checklist

- [ ] Run `npm run security:check` — it scans publishable files for key-like
      strings and confirms `.gitignore` still excludes `.env`, `.env.*`, and
      `dist`. Never paste a key into source, tests, docs, issues, or screenshots.
- [ ] Run `npm run typecheck`, `npm test`, and `npm run build`.
- [ ] Confirm `.env.local` exists only on your machine. `git check-ignore
      .env.local` should print the filename.
- [ ] A local `dist/` built while a key was configured contains that key in its
      JavaScript. It is gitignored, but delete it before sharing build
      artifacts and rebuild without the key if you need a shareable build.
- [ ] Review new files for personal data. Documents live in browser storage,
      not in the repository.
- [ ] Keep `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, and
      `docs/ARCHITECTURE.md` in the repo.
- [ ] Rotate your key immediately if it ever appears in a commit.

### Push the source

Create an empty repository on GitHub first (no README, license, or
`.gitignore` — the project already has them). Then:

```powershell
cd C:\Users\Seraj\Downloads\folio
git init
git add .
git commit -m "Folio: complete AI canvas"
git branch -M main
git remote add origin https://github.com/<your-username>/folio.git
git push -u origin main
```

The `.github/workflows/ci.yml` workflow runs the secret check, typecheck,
tests, and build on every push and pull request. It builds fine without a key;
the agent and mic simply show setup guidance.

### Optional: GitHub Pages

`vite.config.ts` uses `base: "./"`, so the production build works from a
project path such as `https://<user>.github.io/folio/`.

1. In **Settings → Pages**, set **Source** to **GitHub Actions**.
2. In **Settings → Secrets and variables → Actions → Secrets**, add
   `VITE_GEMINI_API_KEY` with your key.
3. Optionally add repository variables `VITE_GEMINI_MODEL` and
   `VITE_GEMINI_WEB_GROUNDING` (`true` only if your plan includes grounding).
4. Push to `main`. `.github/workflows/deploy.yml` builds and deploys `dist/`.

⚠️ Vite embeds `VITE_*` values into the browser bundle, so a public Pages site
exposes the key to anyone who opens devtools. For a public deployment, replace
the client-side key with a small server-side proxy that holds the key outside
the bundle. GitHub Pages cannot do that; use a host that can run a server or a
serverless function.

### After publishing

Add a short description and topics (`react`, `typescript`, `canvas`, `ai`) to
the repository, then open the Pages URL and confirm the canvas loads. If the
agent shows setup guidance, the Actions secret is missing or the build did not
receive it.

## License

MIT. See `LICENSE`. Contribution and security guidelines live in
`CONTRIBUTING.md` and `SECURITY.md`.
