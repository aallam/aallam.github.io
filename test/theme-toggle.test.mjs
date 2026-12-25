import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();

async function loadThemeModule() {
  const source = fs.readFileSync(path.join(rootDir, "assets", "js", "theme-toggle.js"), "utf8");
  const dataUrl = `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;

  return import(dataUrl);
}

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  const calls = { getItem: 0, setItem: 0, removeItem: 0 };

  return {
    calls,
    getItem(key) {
      calls.getItem += 1;
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      calls.setItem += 1;
      values.set(key, value);
    },
    removeItem(key) {
      calls.removeItem += 1;
      values.delete(key);
    },
    value(key) {
      return values.has(key) ? values.get(key) : null;
    },
  };
}

function createEvents() {
  const listeners = new Map();

  return {
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    dispatchStorage(event) {
      listeners.get("storage")?.(event);
    },
  };
}

function createHarness({ storedTheme = null, storage = createStorage() } = {}) {
  if (storedTheme) {
    storage.setItem("theme", storedTheme);
    storage.calls.setItem = 0;
  }

  const root = { dataset: {} };
  const meta = { content: "light" };
  const buttonHandlers = {};
  const button = {
    hidden: true,
    title: "",
    attributes: {},
    addEventListener(type, listener) {
      buttonHandlers[type] = listener;
    },
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
    click() {
      buttonHandlers.click?.();
    },
  };
  const events = createEvents();
  const notifications = [];

  return { root, meta, button, events, storage, notifications };
}

test("initialization without a stored value applies light and reveals the toggle", async () => {
  const { initThemeToggle, THEME_STORAGE_KEY } = await loadThemeModule();
  const { root, meta, button, events, storage, notifications } = createHarness();
  assert.equal(THEME_STORAGE_KEY, "theme");

  initThemeToggle({
    root,
    meta,
    button,
    storage,
    events,
    notify: (theme) => notifications.push(theme),
  });

  assert.equal(root.dataset.theme, "light");
  assert.equal(meta.content, "light");
  assert.equal(button.hidden, false);
  assert.equal(button.attributes["aria-label"], "Switch to dark theme");
  assert.equal(button.title, "Switch to dark theme");
  assert.deepEqual(notifications, ["light"]);
  assert.equal(storage.calls.setItem, 0);
  assert.equal(storage.calls.removeItem, 0);
});

test("stored dark theme is applied during initialization", async () => {
  const { initThemeToggle } = await loadThemeModule();
  const { root, meta, button, events, storage } = createHarness({ storedTheme: "dark" });

  initThemeToggle({ root, meta, button, storage, events });

  assert.equal(root.dataset.theme, "dark");
  assert.equal(meta.content, "dark");
  assert.equal(button.attributes["aria-label"], "Switch to light theme");
  assert.equal(button.title, "Switch to light theme");
  assert.equal(storage.calls.setItem, 0);
  assert.equal(storage.calls.removeItem, 0);
});

test("clicking toggles the theme and persists only the dark override", async () => {
  const { initThemeToggle } = await loadThemeModule();
  const { root, meta, button, events, storage, notifications } = createHarness();

  initThemeToggle({
    root,
    meta,
    button,
    storage,
    events,
    notify: (theme) => notifications.push(theme),
  });

  button.click();

  assert.equal(storage.value("theme"), "dark");
  assert.equal(root.dataset.theme, "dark");
  assert.equal(meta.content, "dark");
  assert.equal(button.attributes["aria-label"], "Switch to light theme");
  assert.equal(button.title, "Switch to light theme");
  assert.deepEqual(notifications, ["light", "dark"]);

  button.click();

  assert.equal(storage.value("theme"), null);
  assert.equal(root.dataset.theme, "light");
  assert.equal(meta.content, "light");
  assert.equal(button.attributes["aria-label"], "Switch to dark theme");
  assert.deepEqual(notifications, ["light", "dark", "light"]);
});

test("storage failures do not prevent theme changes", async () => {
  const { initThemeToggle } = await loadThemeModule();
  const { root, meta, button, events } = createHarness();
  const unavailableStorage = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
    removeItem() {
      throw new Error("blocked");
    },
  };

  assert.doesNotThrow(() => {
    initThemeToggle({ root, meta, button, storage: unavailableStorage, events });
    button.click();
    button.click();
  });

  assert.equal(root.dataset.theme, "light");
  assert.equal(meta.content, "light");
  assert.equal(button.attributes["aria-label"], "Switch to dark theme");
});

test("storage events synchronize themes without writing to storage", async () => {
  const { initThemeToggle } = await loadThemeModule();
  const { root, meta, button, events, storage } = createHarness();

  initThemeToggle({ root, meta, button, storage, events });
  storage.calls.setItem = 0;
  storage.calls.removeItem = 0;

  events.dispatchStorage({ key: "theme", newValue: "dark" });
  assert.equal(root.dataset.theme, "dark");
  assert.equal(meta.content, "dark");
  assert.equal(button.attributes["aria-label"], "Switch to light theme");

  events.dispatchStorage({ key: "unrelated", newValue: "dark" });
  assert.equal(root.dataset.theme, "dark");

  events.dispatchStorage({ key: "theme", newValue: null });
  assert.equal(root.dataset.theme, "light");
  assert.equal(meta.content, "light");

  events.dispatchStorage({ key: "theme", newValue: "dark" });
  events.dispatchStorage({ key: null, newValue: null });
  assert.equal(root.dataset.theme, "light");

  assert.equal(storage.calls.setItem, 0);
  assert.equal(storage.calls.removeItem, 0);
});

test("built pages initialize the theme before styles and hide the toggle until ready", () => {
  const html = fs.readFileSync(path.join(rootDir, "_site", "index.html"), "utf8");
  const metaIndex = html.indexOf('name="color-scheme" content="light"');
  const storageReadIndex = html.indexOf('localStorage.getItem("theme") === "dark"');
  const styleIndex = html.indexOf("<style>");

  assert.ok(metaIndex !== -1, "expected a light color-scheme meta tag");
  assert.ok(storageReadIndex !== -1, "expected an early localStorage theme check");
  assert.ok(styleIndex !== -1, "expected the inline stylesheet");
  assert.ok(metaIndex < storageReadIndex, "expected the meta tag before the theme initializer");
  assert.ok(storageReadIndex < styleIndex, "expected the theme initializer before styles");

  const buttonStart = html.indexOf('<button class="theme-toggle"');
  const buttonEnd = html.indexOf("</button>", buttonStart);
  const button = html.slice(buttonStart, buttonEnd);

  assert.ok(buttonStart !== -1, "expected the theme toggle on the page");
  assert.match(button, /\bdata-theme-toggle\b/);
  assert.match(button, /\bhidden\b/);
  assert.equal((button.match(/<svg\b/g) ?? []).length, 2, "expected both theme icons");
  assert.match(html, /\/assets\/js\/theme-toggle\.js/);
  assert.match(html, /\.theme-toggle\[hidden\]\{display:none\}/);
  assert.match(html, /\.theme-toggle\{display:none\s*!important\}/);
  assert.doesNotMatch(html, /prefers-color-scheme/);
});

test("built Mermaid pages prepare light and dark diagram variants", () => {
  const html = fs.readFileSync(path.join(rootDir, "_site", "code-execution-for-mcp", "index.html"), "utf8");

  assert.match(html, /querySelectorAll\("pre\.mermaid"\)/);
  assert.match(html, /mermaid-variant--light/);
  assert.match(html, /mermaid-variant--dark/);
  assert.match(html, /tokenScope\.dataset\.mermaidTheme = theme/);
  assert.match(html, /mermaid\.render\(`mermaid-\$\{theme\}-\$\{index\}`/);
  assert.match(html, /color\("--mermaid-surface"\)/);
  assert.match(html, /startOnLoad: false/);
});
