import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { StartClient } from "@tanstack/react-start/client";

// Send logs to the parent frame (editor preview)
function postToParent(level: string, ...args: any[]): void {
  if (window.parent !== window) {
    try {
      window.parent.postMessage({ type: "iframe-console", level, args }, "*");
    } catch {
      window.parent.postMessage({ type: "iframe-console", level, args: args.map(String) }, "*");
    }
  }
}

window.onerror = function (message, source, lineno, colno, error) {
  postToParent("error", "[Meku_Error_Caught]", { message, source, lineno, colno, stack: error?.stack });
};

window.onunhandledrejection = function (event) {
  postToParent("error", "[Meku_Error_Caught]", { reason: String(event.reason) });
};

(["log", "warn", "info", "error"] as const).forEach((level) => {
  const original = console[level];
  console[level] = (...args: any[]) => {
    postToParent(level, ...args);
    original(...args);
  };
});

// Visual editor only. Inside the editor iframe React renders the data-meku-* source attributes,
// but it does not add attributes to the prerendered HTML it hydrates, and published pages never
// have them. Copy them from React's props onto the hydrated elements; elements React mounts
// later get them directly.
const MEKU_ATTRS = ["data-meku-id", "data-meku-name", "data-component-path", "data-component-line"];

function backfillMekuAttributes(): void {
  for (const el of document.body.querySelectorAll("*")) {
    if (el.hasAttribute("data-meku-id")) continue;
    const propsKey = Object.keys(el).find((key) => key.startsWith("__reactProps$"));
    const props = propsKey ? (el as any)[propsKey] : null;
    if (!props) continue;
    for (const name of MEKU_ATTRS) {
      if (typeof props[name] === "string") el.setAttribute(name, props[name]);
    }
  }
}

if (window.parent !== window) {
  // Registered before the inspector loads, so these run before it reads the attributes:
  // on every command from the editor, and while hovering (parts of the page may hydrate late)
  window.addEventListener("message", (e) => {
    if (e.source === window.parent) backfillMekuAttributes();
  });
  let lastBackfill = 0;
  document.addEventListener(
    "mouseover",
    () => {
      const now = Date.now();
      if (now - lastBackfill > 250) {
        lastBackfill = now;
        backfillMekuAttributes();
      }
    },
    true,
  );

  // Start the visual editor inspector
  import("../mekuInspectorRuntime").then((m) => m.default());
}

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <StartClient />
    </StrictMode>,
    {
      onRecoverableError: (error) => postToParent("warn", "[Meku_Hydration]", String(error)),
    },
  );
});

// Tag the hydrated page once it has settled (the inspector can be enabled before any command arrives)
if (window.parent !== window) {
  for (const delay of [0, 500, 1500, 3000]) setTimeout(backfillMekuAttributes, delay);
}