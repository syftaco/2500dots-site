export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | null | undefined> = {},
  children: Array<Node | string> = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null) continue;
    if (key === "class") node.className = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}

export function safeHttpUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.href;
  } catch {
    return null;
  }
  return null;
}

export function externalLink(url: string, text: string): HTMLAnchorElement {
  const safe = safeHttpUrl(url);
  const anchor = h("a", {
    href: safe ?? undefined,
    rel: "noopener noreferrer",
    target: "_blank",
  });
  anchor.append(text, h("span", { class: "sr-only" }, [" (opens in a new tab)"]));
  if (!safe) anchor.removeAttribute("href");
  return anchor;
}

export function clear(node: Element) {
  node.replaceChildren();
}
