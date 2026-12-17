import "@fontsource-variable/inter";
import "@/styles/tokens.css";
import "@/styles/base.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "@/App";
import { installCanvasDevTools } from "@/features/canvas/api/dev";

installCanvasDevTools();

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Folio could not find its root element.");
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
