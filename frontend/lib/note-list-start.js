const MAX_LIST_DEPTH = 9;
const MAX_LIST_START = 9999;

let counterSetSupported;

export function isValidListStart(value) {
  if (value === "" || value === null || value === undefined) {
    return false;
  }

  const text = String(value).trim();
  if (!/^\d+$/.test(text)) {
    return false;
  }

  const start = Number(text);
  return Number.isInteger(start) && start >= 1 && start <= MAX_LIST_START;
}

function getListDepth(node) {
  if (!node?.getAttribute) {
    return 0;
  }

  const className =
    typeof node.className === "string"
      ? node.className
      : node.getAttribute("class") || "";
  const match = /(?:^|\s)ql-indent-(\d+)(?:\s|$)/.exec(className);

  if (!match) {
    return 0;
  }

  return Math.min(MAX_LIST_DEPTH, Math.max(0, Number(match[1])));
}

function supportsCounterSet() {
  if (counterSetSupported === undefined) {
    counterSetSupported =
      typeof window !== "undefined" &&
      typeof window.CSS !== "undefined" &&
      typeof window.CSS.supports === "function" &&
      window.CSS.supports("counter-set", "list-0 1");
  }

  return counterSetSupported;
}

function buildCounterDeclaration(start, depth) {
  const parts = [];

  if (depth === 0) {
    parts.push(`list-0 ${start - 1}`);
  }

  for (let level = 1; level <= MAX_LIST_DEPTH; level += 1) {
    parts.push(`list-${level} ${level === depth ? start - 1 : 0}`);
  }

  return parts.join(" ");
}

export function applyListStartCounter(node, start) {
  if (!node?.style) {
    return;
  }

  if (!isValidListStart(start) || node.getAttribute("data-list") !== "ordered") {
    node.style.removeProperty("counter-set");
    node.style.removeProperty("counter-reset");
    return;
  }

  const depth = getListDepth(node);
  const declaration = buildCounterDeclaration(Number(start), depth);

  if (supportsCounterSet()) {
    node.style.setProperty("counter-set", declaration);
    node.style.removeProperty("counter-reset");
  } else {
    node.style.setProperty("counter-reset", declaration);
    node.style.removeProperty("counter-set");
  }
}

export function clearListStartCounter(node) {
  if (!node?.style) {
    return;
  }

  node.style.removeProperty("counter-set");
  node.style.removeProperty("counter-reset");
}

export function syncListStartStyles(root) {
  if (!root?.querySelectorAll) {
    return;
  }

  root.querySelectorAll("li[data-list]").forEach((node) => {
    const start = node.getAttribute("data-list-start");

    if (node.getAttribute("data-list") === "ordered" && isValidListStart(start)) {
      applyListStartCounter(node, start);
    } else {
      clearListStartCounter(node);
    }
  });
}

export function injectListStartAttributes(html, root) {
  if (!html || !root?.querySelectorAll || typeof DOMParser === "undefined") {
    return html;
  }

  const sourceItems = root.querySelectorAll("li");
  const hasListStart = Array.from(sourceItems).some((item) =>
    item.hasAttribute("data-list-start")
  );

  if (!hasListStart) {
    return html;
  }

  const parsed = new DOMParser().parseFromString(
    `<div>${html}</div>`,
    "text/html"
  );
  const container = parsed.body.firstElementChild;
  const targetItems = container?.querySelectorAll("li") || [];

  if (targetItems.length !== sourceItems.length) {
    return html;
  }

  sourceItems.forEach((source, index) => {
    const start = source.getAttribute("data-list-start");
    if (start) {
      targetItems[index].setAttribute("data-list-start", start);
    }
  });

  return container.innerHTML;
}
