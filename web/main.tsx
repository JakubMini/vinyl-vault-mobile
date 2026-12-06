import "@fontsource/big-shoulders-display/900";
import "@fontsource/big-shoulders-stencil-display/900";
import "@fontsource/martian-mono/400.css";
import "@fontsource/martian-mono/700.css";
import "./app.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
