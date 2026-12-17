# Architecture

Folio keeps its document, canvas operations, and renderer separate so any one
of them can change without rewriting the others.

## Layers

1. **Document model** — `src/features/documents/` stores a plain, typed
   `FolioDocument`: metadata plus a graph of `CanvasObject` and
   `CanvasConnector`. Selection, editing state, and measured sizes are
   deliberately kept out of persisted content.
2. **Canvas operations** — `src/features/canvas/operations.ts` is pure. Create,
   delete, duplicate, group, layout, and node-change functions take data and
   return new data. Business rules live here.
3. **Renderer adapter** — `src/features/canvas/adapter.ts` is the only place
   that knows React Flow's node/edge shapes. Swapping the rendering library
   means replacing this file and the node components, not the document.
4. **UI actions** — `src/features/canvas/actions.ts` and `uiStore.ts` connect
   pointer/keyboard interaction to the operations with history transactions.
5. **Canvas Action API** — `src/features/canvas/api/` validates arbitrary JSON
   into typed actions and applies a batch atomically as one undo step.
6. **Agent** — `src/features/agent/` sends a compact canvas snapshot and two
   tool declarations to Gemini, executes returned actions through the API, and
   feeds validation errors back for retry. Voice input in
   `src/features/voice/` produces the same instructions the text box produces.

## Invariants

- Every write to graph content goes through either UI actions or the Canvas
  Action API; both use the same pure operations and history rules.
- No secret is stored in a document. The Gemini key comes from `.env.local` and
  is never written to storage or logs.
- Exports escape user text and image sources are restricted to safe schemes.

## Testing

`npm test` covers the pure operations, action validation/execution, document
normalization, export escaping, agent response parsing, and URL safety.
Browser-level verification of the AI and voice flows needs a real Gemini key;
see the README setup section.
