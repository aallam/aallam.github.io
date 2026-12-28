export interface CopyCodeOptions {
  document: Document;
  navigator?: Navigator;
  window?: Window;
  schedule?: (callback: () => void, delay: number) => unknown;
  cancel?: (id: unknown) => void;
}

/**
 * Add copy-to-clipboard controls to code blocks.
 *
 * Does nothing when the Clipboard API is unavailable. A successful copy removes one trailing
 * newline. A failed copy selects the code manually and explains the fallback.
 */
export function initCopyCode({
  document,
  navigator = globalThis.navigator,
  window = globalThis.window,
  schedule = (callback, delay) => globalThis.setTimeout(callback, delay),
  cancel = (id) => globalThis.clearTimeout(id as Parameters<typeof globalThis.clearTimeout>[0]),
}: CopyCodeOptions): void {
  if (!navigator?.clipboard?.writeText) {
    return;
  }

  for (const code of document.querySelectorAll<HTMLElement>("pre:not(.mermaid) > code")) {
    const pre = code.parentElement;
    if (!pre) {
      continue;
    }

    const block = document.createElement("div");
    block.className = "code-block";

    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", "Copy code to clipboard");
    button.innerHTML = `
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"
           fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="9" y="3" width="12" height="12" rx="2"/>
        <path d="M15 19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2"/>
      </svg>`;
    const status = document.createElement("span");
    status.setAttribute("role", "status");
    pre.replaceWith(block);
    block.append(pre, button, status);

    let reset: unknown;
    button.addEventListener("pointerleave", () => button.removeAttribute("data-dismissed"));
    button.addEventListener("blur", () => button.removeAttribute("data-dismissed"));
    button.addEventListener("keydown", (event) => {
      if (event.key === "Escape") button.setAttribute("data-dismissed", "");
    });
    button.addEventListener("click", async () => {
      button.setAttribute("data-dismissed", "");
      try {
        // Drop the fence's final newline so pasted shell commands wait for Enter.
        await navigator.clipboard.writeText((code.textContent ?? "").replace(/\n$/, ""));
        status.textContent = "Copied!";
      } catch {
        window?.getSelection()?.selectAllChildren(code);
        status.textContent = "Copy blocked. Copy selected text manually.";
      }
      if (reset !== undefined) {
        cancel(reset);
      }
      reset = schedule(() => {
        status.textContent = "";
      }, 2200);
    });
  }
}
