import { applyCanvasActions } from "./apply";
import { describeCanvas } from "./inspect";
import { CANVAS_ACTION_API_VERSION } from "./schema";

export { applyCanvasActions, type CanvasActionResult } from "./apply";
export {
  executeCanvasActions,
  type CanvasDraft,
  type ExecuteOptions,
  type ExecuteResult,
} from "./execute";
export {
  describeCanvas,
  describeDocument,
  describeObject,
  describeSelection,
  type CanvasDescription,
  type DescribedConnector,
  type DescribedObject,
} from "./inspect";
export { validateCanvasActions, type ValidationResult } from "./validate";
export * from "./schema";

/**
 * One object for callers that want the whole surface: the AI agent in a later
 * phase, scripts, and the dev console.
 */
export const canvasApi = {
  version: CANVAS_ACTION_API_VERSION,
  apply: applyCanvasActions,
  describe: describeCanvas,
} as const;
