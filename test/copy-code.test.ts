import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const rootDir = process.cwd();

async function loadCopyCodeModule() {
  return import(pathToFileURL(path.join(rootDir, "src", "scripts", "copy-code.ts")).href);
}

interface FakeEvent {
  key?: string;
}

type FakeListener = (event: FakeEvent) => void | Promise<void>;

class FakeElement {
  tagName: string;
  attributes: Map<string, string>;
  dataset: Record<string, string | undefined>;
  listeners: Map<string, FakeListener[]>;
  children: FakeElement[];
  parentElement: FakeElement | null;
  className: string;
  innerHTML: string;
  textContent: string;
  type: string;
  replacedWith: FakeElement | null;

  constructor(tagName: string) {
    this.tagName = tagName;
    this.attributes = new Map();
    this.dataset = new Proxy({} as Record<string, string | undefined>, {
      set: (_target, property, value: unknown) => {
        const name = String(property).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
        this.attributes.set(`data-${name}`, String(value));
        return true;
      },
      deleteProperty: (_target, property: string | symbol) => {
        const name = String(property).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
        this.attributes.delete(`data-${name}`);
        return true;
      },
    });
    this.listeners = new Map();
    this.children = [];
    this.parentElement = null;
    this.className = "";
    this.innerHTML = "";
    this.textContent = "";
    this.type = "";
    this.replacedWith = null;
  }

  setAttribute(name: string, value: unknown): void {
    this.attributes.set(name, String(value));
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attributes.has(name);
  }

  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }

  addEventListener(type: string, listener: FakeListener): void {
    const listeners = this.listeners.get(type);
    if (listeners) {
      listeners.push(listener);
    } else {
      this.listeners.set(type, [listener]);
    }
  }

  async dispatch(type: string, event: FakeEvent = {}): Promise<void> {
    for (const listener of this.listeners.get(type) ?? []) {
      await listener(event);
    }
  }

  replaceWith(node: FakeElement): void {
    this.replacedWith = node;
  }

  append(...nodes: FakeElement[]): void {
    for (const node of nodes) {
      node.parentElement = this;
      this.children.push(node);
    }
  }
}

function createDocument(codeTexts: string[]) {
  const codes = codeTexts.map((textContent) => {
    const code = new FakeElement("code");
    code.textContent = textContent;
    const pre = new FakeElement("pre");
    code.parentElement = pre;
    return { code, pre };
  });
  let queryCount = 0;

  return {
    codes,
    get queryCount() {
      return queryCount;
    },
    querySelectorAll(selector: string): FakeElement[] {
      queryCount += 1;
      assert.equal(selector, "pre:not(.mermaid) > code");
      return codes.map(({ code }) => code);
    },
    createElement(tagName: string): FakeElement {
      return new FakeElement(tagName);
    },
  };
}

interface PendingTimer {
  callback: () => void;
  delay: number;
}

function createTimers() {
  let nextId = 1;
  const pending = new Map<number, PendingTimer>();
  const cancelled: number[] = [];

  return {
    pending,
    cancelled,
    schedule(callback: () => void, delay: number): number {
      const id = nextId;
      nextId += 1;
      pending.set(id, { callback, delay });
      return id;
    },
    cancel(id: unknown): void {
      if (typeof id !== "number") {
        return;
      }
      cancelled.push(id);
      pending.delete(id);
    },
    runAll(): void {
      for (const { callback } of Array.from(pending.values())) {
        callback();
      }
      pending.clear();
    },
  };
}

function createClipboard({ fail = false }: { fail?: boolean } = {}) {
  const writes: string[] = [];

  return {
    writes,
    clipboard: {
      async writeText(value: string): Promise<void> {
        if (fail) {
          throw new Error("blocked");
        }
        writes.push(value);
      },
    },
  };
}

function createSelectionWindow() {
  const selected: FakeElement[] = [];

  return {
    selected,
    window: {
      getSelection() {
        return {
          selectAllChildren(element: FakeElement): void {
            selected.push(element);
          },
        };
      },
    },
  };
}

test("code blocks get a wrapper, copy button, status, and SVG markup", async () => {
  const { initCopyCode } = await loadCopyCodeModule();
  const document = createDocument(["const x = 1;\n"]);
  const { clipboard } = createClipboard();
  const { window } = createSelectionWindow();
  const timers = createTimers();
  const { code, pre } = document.codes[0];

  initCopyCode({
    document,
    navigator: { clipboard },
    window,
    schedule: timers.schedule,
    cancel: timers.cancel,
  });

  const block = pre.replacedWith;
  assert.ok(block);
  assert.equal(block.className, "code-block");
  assert.deepEqual(block.children, [pre, block.children[1], block.children[2]]);
  assert.equal(block.children[0], pre);
  const button = block.children[1];
  const status = block.children[2];
  assert.equal(button.tagName, "button");
  assert.equal(button.type, "button");
  assert.equal(button.getAttribute("aria-label"), "Copy code to clipboard");
  assert.match(button.innerHTML, /<svg/);
  assert.equal(status.tagName, "span");
  assert.equal(status.getAttribute("role"), "status");
  assert.equal(code.textContent, "const x = 1;\n");
});

test("copying strips one trailing newline and resets the status", async () => {
  const { initCopyCode } = await loadCopyCodeModule();
  const document = createDocument(["echo hi\n\n"]);
  const { clipboard, writes } = createClipboard();
  const { window } = createSelectionWindow();
  const timers = createTimers();

  initCopyCode({
    document,
    navigator: { clipboard },
    window,
    schedule: timers.schedule,
    cancel: timers.cancel,
  });

  const block = document.codes[0].pre.replacedWith;
  assert.ok(block);
  const button = block.children[1];
  const status = block.children[2];

  await button.dispatch("click");

  assert.deepEqual(writes, ["echo hi\n"]);
  assert.equal(status.textContent, "Copied!");
  assert.equal(button.hasAttribute("data-dismissed"), true);
  assert.equal(timers.pending.size, 1);
  const [firstTimer] = timers.pending.values();
  assert.equal(firstTimer.delay, 2200);

  await button.dispatch("click");
  assert.equal(timers.cancelled.length, 1);
  assert.equal(timers.pending.size, 1);

  timers.runAll();
  assert.equal(status.textContent, "");
});

test("blocked copying selects the code and explains the fallback", async () => {
  const { initCopyCode } = await loadCopyCodeModule();
  const document = createDocument(["const x = 1;\n"]);
  const { clipboard } = createClipboard({ fail: true });
  const { window, selected } = createSelectionWindow();
  const timers = createTimers();

  initCopyCode({
    document,
    navigator: { clipboard },
    window,
    schedule: timers.schedule,
    cancel: timers.cancel,
  });

  const block = document.codes[0].pre.replacedWith;
  assert.ok(block);
  const button = block.children[1];
  const status = block.children[2];

  await button.dispatch("click");

  assert.equal(selected.length, 1);
  assert.equal(selected[0], document.codes[0].code);
  assert.equal(status.textContent, "Copy blocked. Copy selected text manually.");
});

test("Escape dismisses the button and pointerleave or blur clears dismissal", async () => {
  const { initCopyCode } = await loadCopyCodeModule();
  const document = createDocument(["const x = 1;\n"]);
  const { clipboard } = createClipboard();
  const { window } = createSelectionWindow();
  const timers = createTimers();

  initCopyCode({
    document,
    navigator: { clipboard },
    window,
    schedule: timers.schedule,
    cancel: timers.cancel,
  });

  const block = document.codes[0].pre.replacedWith;
  assert.ok(block);
  const button = block.children[1];

  await button.dispatch("keydown", { key: "Escape" });
  assert.equal(button.hasAttribute("data-dismissed"), true);
  await button.dispatch("pointerleave");
  assert.equal(button.hasAttribute("data-dismissed"), false);

  await button.dispatch("keydown", { key: "Escape" });
  assert.equal(button.hasAttribute("data-dismissed"), true);
  await button.dispatch("blur");
  assert.equal(button.hasAttribute("data-dismissed"), false);
});

test("blocks stay untouched without a clipboard writer", async () => {
  const { initCopyCode } = await loadCopyCodeModule();
  const document = createDocument(["const x = 1;\n"]);
  const timers = createTimers();

  initCopyCode({
    document,
    navigator: {},
    window: {},
    schedule: timers.schedule,
    cancel: timers.cancel,
  });

  assert.equal(document.queryCount, 0);
  assert.equal(document.codes[0].pre.replacedWith, null);
});

test("built posts load copy-code as a module", () => {
  const html = fs.readFileSync(
    path.join(rootDir, "dist", "finding-a-race-condition-with-tla-plus", "index.html"),
    "utf8",
  );

  assert.match(html, /data-copy-code-script/);
  assert.match(html, /<script type="module">[\s\S]*Copy code to clipboard/);
  assert.match(html, /pre:not\(\.mermaid\) > code/);
  assert.doesNotMatch(html, /\.\.\/scripts\//);
  assert.doesNotMatch(html, /\/assets\/js\//);
});

test("posts without code blocks omit copy-code wiring", () => {
  const html = fs.readFileSync(
    path.join(rootDir, "dist", "java-virtual-machine-architecture", "index.html"),
    "utf8",
  );

  assert.doesNotMatch(html, /data-copy-code-script/);
  assert.doesNotMatch(html, /\/assets\/js\//);
});
