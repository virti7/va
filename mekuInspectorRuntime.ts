// Track inspector state
let inspectorEnabled = false;
let inspectorInitialized = false;

const TEXT_TAGS = [
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "address",
  "pre",
  "blockquote",
  "q",
  "figcaption",
  "a",
  "span",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "mark",
  "small",
  "del",
  "ins",
  "sub",
  "sup",
  "code",
  "kbd",
  "samp",
  "var",
  "cite",
  "abbr",
  "dfn",
  "time",
  "data",
  "ruby",
  "rt",
  "rp",
  "bdi",
];

/* -----------------------------------------------------------
   ✅ Safe DOM serialization (SVG-proof + postMessage-safe)
----------------------------------------------------------- */
function serializeElement(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  const styles = getComputedStyle(el);

  // Normalize className (SVG-safe)
  const className =
    typeof (el as any).className === "string"
      ? (el as any).className
      : ((el as any)?.className?.baseVal ?? "");

  // Normalize dataset → string only
  const dataset: Record<string, string> = {};
  for (const [k, v] of Object.entries(el.dataset)) {
    dataset[k] = String(v ?? "");
  }

  return {
    tag: el.tagName.toLowerCase(),
    id: el.id || "",
    className,
    text: el.innerText || "",

    attrs: [...el.attributes].map((a) => ({
      name: a.name,
      value: a.value,
    })),

    dataset,

    rect: {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      left: rect.left,
    },

    scrollX: window.scrollX,
    scrollY: window.scrollY,

    styles: {
      color: styles.color,
      backgroundColor: styles.backgroundColor,
      fontSize: styles.fontSize,
      padding: styles.padding,
      margin: styles.margin,
      display: styles.display,
    },

    parentTag: el.parentElement?.tagName.toLowerCase() ?? null,
  };
}

// Inspector runtime state container (per-initialization)
type InspectorState = {
  selectedMekuIds: Set<string>;
  selectedElements: Set<HTMLElement>;
  outlinedElements: Set<HTMLElement>;
  hoveredElement: HTMLElement | null;
  originalStyles: WeakMap<
    HTMLElement,
    { outline: string; outlineOffset: string }
  >;
};

function createInspectorState(): InspectorState {
  return {
    selectedMekuIds: new Set(),
    selectedElements: new Set(),
    outlinedElements: new Set(),
    hoveredElement: null,
    originalStyles: new WeakMap(),
  };
}

/* ================ DRAW HELPERS ================ */
function drawHoverBorder(state: InspectorState, el: HTMLElement) {
  if (!inspectorEnabled) return;
  if (state.outlinedElements.has(el)) return;

  if (!state.originalStyles.has(el)) {
    state.originalStyles.set(el, {
      outline: el.style.outline,
      outlineOffset: el.style.outlineOffset,
    });
  }

  el.style.outline = "2px solid #5F61E8";
  el.style.outlineOffset = "0px";
  state.hoveredElement = el;
}

function hideHoverBorder(state: InspectorState) {
  if (
    state.hoveredElement &&
    !state.outlinedElements.has(state.hoveredElement)
  ) {
    const original = state.originalStyles.get(state.hoveredElement);
    if (original) {
      state.hoveredElement.style.outline = original.outline;
      state.hoveredElement.style.outlineOffset = original.outlineOffset;
    }
  }
  state.hoveredElement = null;
}

function drawSelectedBorder(state: InspectorState, el: HTMLElement) {
  if (!state.originalStyles.has(el)) {
    state.originalStyles.set(el, {
      outline: el.style.outline,
      outlineOffset: el.style.outlineOffset,
    });
  }

  el.style.outline = "1px solid #5F61E8";
  el.style.outlineOffset = "0px";
  state.selectedElements.add(el);
  state.outlinedElements.add(el);
}

function drawParentBorder(state: InspectorState, el: HTMLElement) {
  const parent = el.parentElement;
  if (!parent) return;

  const parentTag = parent.tagName.toLowerCase();
  if (parentTag === "body" || parentTag === "html") return;

  if (!state.originalStyles.has(parent)) {
    state.originalStyles.set(parent, {
      outline: parent.style.outline,
      outlineOffset: parent.style.outlineOffset,
    });
  }

  parent.style.outline = "1px solid #5F61E8";
  parent.style.outlineOffset = "0px";
  state.outlinedElements.add(parent);
}

function clearSelectedBorders(state: InspectorState) {
  for (const el of Array.from(state.outlinedElements)) {
    const original = state.originalStyles.get(el);
    if (original) {
      el.style.outline = original.outline;
      el.style.outlineOffset = original.outlineOffset;
    }
  }
  state.selectedElements.clear();
  state.outlinedElements.clear();
  state.selectedMekuIds.clear();
}

/* ================ EVENT HANDLERS ================ */
function handleMouseOver(e: Event, state: InspectorState) {
  if (!inspectorEnabled) return;
  const el = (e.target as HTMLElement)?.closest?.(
    "[data-meku-id]",
  ) as HTMLElement | null;
  if (!el) return;

  drawHoverBorder(state, el);

  window.parent.postMessage(
    {
      type: "MEKU_HOVER",
      payload: {
        id: el.dataset.mekuId,
        name: el.dataset.mekuName,
        path: el.dataset.componentPath,
        line: el.dataset.componentLine,
        element: serializeElement(el),
      },
    },
    "*",
  );
}

function handleMouseOut(_e: Event, state: InspectorState) {
  // Only hide hover border; keep selected border visible if any
  hideHoverBorder(state);
}

function handleClick(e: MouseEvent, state: InspectorState) {
  if (!inspectorEnabled) return;
  let el = (e.target as HTMLElement)?.closest?.(
    "[data-meku-id]",
  ) as HTMLElement | null;
  if (!el) return;

  // Check if clicked element is an overlay/div with an img sibling
  if (el.tagName.toLowerCase() !== "img") {
    const parent = el.parentElement;
    if (parent) {
      // Look for img sibling with data-meku-id
      const imgSibling = Array.from(parent.children).find(
        (child) =>
          child.tagName.toLowerCase() === "img" &&
          (child as HTMLElement).dataset.mekuId,
      ) as HTMLElement | undefined;

      if (imgSibling) {
        el = imgSibling;
      }
    }
  }

  e.preventDefault();
  e.stopPropagation();

  const id = el.dataset.mekuId ?? null;
  if (!id) return;

  // Assign unique index to each element sharing the same meku-id
  const allWithSameId = document.querySelectorAll(`[data-meku-id="${id}"]`);
  allWithSameId.forEach((sibling, i) => {
    (sibling as HTMLElement).dataset.mekuUid = `${id}:${i + 1}`;
  });

  // Clear previous selection (single select mode)
  clearSelectedBorders(state);

  // Select new element
  state.selectedMekuIds.add(id);
  drawSelectedBorder(state, el);

  // Draw parent border only if image is selected
  if (el.tagName.toLowerCase() === "img") {
    drawParentBorder(state, el);
  }

  // Send updated selection list to parent
  const payload = {
    selected: Array.from(state.selectedElements).map((s) => ({
      id: s.dataset.mekuId,
      uid: s.dataset.mekuUid,
      name: s.dataset.mekuName,
      path: s.dataset.componentPath,
      line: s.dataset.componentLine,
      fileName: s.dataset.mekuId?.split("/").pop()?.split(":")[0] ?? "",
      element: serializeElement(s),
      elementCount: document.querySelectorAll(
        `[data-meku-id="${s.dataset.mekuId}"]`,
      ).length,
      hasChildElements: s.querySelector("[data-meku-id]") !== null,
    })),
  };

  window.parent.postMessage({ type: "MEKU_SELECT", payload }, "*");

  // Send MEKU_ASK message to show input field
  window.parent.postMessage(
    {
      type: "MEKU_ASK",
      payload: {
        id: el.dataset.mekuId,
        element: serializeElement(el),
      },
    },
    "*",
  );
}

function handleMessage(e: MessageEvent, state: InspectorState) {
  if (e.data?.type === "MEKU_ENABLE_INSPECTOR") {
    inspectorEnabled = true;
    
    window.parent.postMessage(
      { type: "MEKU_INSPECTOR_STATUS", enabled: true },
      "*",
    );
  }

  if (e.data?.type === "MEKU_DISABLE_INSPECTOR") {
    inspectorEnabled = false;
    hideHoverBorder(state);
    clearSelectedBorders(state);

    window.parent.postMessage(
      { type: "MEKU_INSPECTOR_STATUS", enabled: false },
      "*",
    );
  }

  if (e.data?.type === "MEKU_TOGGLE_INSPECTOR") {
    inspectorEnabled = !inspectorEnabled;
    if (!inspectorEnabled) {
      hideHoverBorder(state);
      clearSelectedBorders(state);
    }

    window.parent.postMessage(
      { type: "MEKU_INSPECTOR_STATUS", enabled: inspectorEnabled },
      "*",
    );
  }

  if (e.data?.type === "MEKU_CLEAR_SELECTION") {
    clearSelectedBorders(state);
    window.parent.postMessage({ type: "MEKU_SELECTION_CLEARED" }, "*");
  }

  if (e.data?.type === "MEKU_UPDATE_ELEMENT") {
    const { uid, property, value } = e.data.payload;
    const el = document.querySelector(
      `[data-meku-uid="${uid}"]`,
    ) as HTMLElement;
    if (!el) return;

    if (property === "text" && TEXT_TAGS.includes(el.tagName.toLowerCase())) {
      el.innerText = value;
    } else if (property === "src" && el.tagName.toLowerCase() === "img") {
      (el as HTMLImageElement).src = value;
    }
  }
}

function blockInteraction(e: Event) {
  if (!inspectorEnabled) return;
  e.preventDefault();
  e.stopPropagation();
}

function handleKeyDown(e: KeyboardEvent) {
  if (!inspectorEnabled) return;
  if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
    e.preventDefault();
    e.stopPropagation();
  }
}

function addInspectorEventListeners(state: InspectorState) {
  document.addEventListener("mouseover", (e) => handleMouseOver(e, state));
  document.addEventListener("mouseout", (e) => handleMouseOut(e, state));

  document.addEventListener(
    "click",
    (e) => handleClick(e as MouseEvent, state),
    true,
  );

  window.addEventListener("message", (e) =>
    handleMessage(e as MessageEvent, state),
  );

  ["pointerdown", "auxclick", "dblclick", "submit"].forEach((ev) =>
    document.addEventListener(ev, blockInteraction, true),
  );

  document.addEventListener(
    "keydown",
    (e) => handleKeyDown(e as KeyboardEvent),
    true,
  );

  let scrollMessageFrame: number | null = null;

  // Send scroll position while inspector is enabled, throttled to one post per frame
  window.addEventListener(
    "scroll",
    () => {
      if (!inspectorEnabled || scrollMessageFrame !== null) {
        return;
      }

      scrollMessageFrame = window.requestAnimationFrame(() => {
        scrollMessageFrame = null;

        if (!inspectorEnabled) {
          return;
        }

        window.parent.postMessage(
          {
            type: "MEKU_SCROLL_POSITION",
            payload: {
              scrollX: window.scrollX,
              scrollY: window.scrollY,
            },
          },
          "*",
        );
      });
    },
    { passive: true },
  );
}

/* -----------------------------------------------------------
   🚀 Meku Inspector Runtime
----------------------------------------------------------- */
export default function initMekuInspector() {
  if (inspectorInitialized) {
    return;
  }

  inspectorInitialized = true;

  const state = createInspectorState();
  addInspectorEventListeners(state);

  // Notify parent that inspector is ready
  window.parent.postMessage({ type: "MEKU_INSPECTOR_READY" }, "*");
}