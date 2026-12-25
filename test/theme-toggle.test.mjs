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

function createSystemDarkQuery(initialDark) {
  const listeners = [];

  return {
    matches: initialDark,
    addEventListener(type, listener) {
      if (type === "change") {
        listeners.push(listener);
      }
    },
    setDark(isDark) {
      this.matches = isDark;
      for (const listener of listeners) {
        listener({ matches: isDark });
      }
    },
  };
}

function createHarness({ storedTheme = null, systemDark = false, storage = createStorage() } = {}) {
  if (storedTheme) {
    storage.setItem("theme", storedTheme);
    storage.calls.setItem = 0;
  }

  const root = { dataset: {} };
  const meta = { content: "light dark" };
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
  const media = createSystemDarkQuery(systemDark);
  const notifications = [];

  return { root, meta, button, events, media, storage, notifications };
}

function startThemeToggle(initThemeToggle, harness) {
  initThemeToggle({
    root: harness.root,
    meta: harness.meta,
    button: harness.button,
    storage: harness.storage,
    events: harness.events,
    matchMedia: () => harness.media,
    notify: (theme) => harness.notifications.push(theme),
  });
}

test("system light reveals the toggle without storing an override", async () => {
  const { initThemeToggle, THEME_STORAGE_KEY } = await loadThemeModule();
  const harness = createHarness({ systemDark: false });
  assert.equal(THEME_STORAGE_KEY, "theme");

  startThemeToggle(initThemeToggle, harness);

  assert.equal(harness.root.dataset.theme, undefined);
  assert.equal(harness.meta.content, "light dark");
  assert.equal(harness.button.hidden, false);
  assert.equal(harness.button.attributes["aria-label"], "Switch to dark theme");
  assert.equal(harness.button.title, "Switch to dark theme");
  assert.deepEqual(harness.notifications, ["light"]);
  assert.equal(harness.storage.calls.setItem, 0);
  assert.equal(harness.storage.calls.removeItem, 0);
});

test("system dark resolves dark without storing an override", async () => {
  const { initThemeToggle } = await loadThemeModule();
  const harness = createHarness({ systemDark: true });

  startThemeToggle(initThemeToggle, harness);

  assert.equal(harness.root.dataset.theme, undefined);
  assert.equal(harness.meta.content, "light dark");
  assert.equal(harness.button.attributes["aria-label"], "Switch to light theme");
  assert.equal(harness.button.title, "Switch to light theme");
  assert.deepEqual(harness.notifications, ["dark"]);
  assert.equal(harness.storage.calls.setItem, 0);
  assert.equal(harness.storage.calls.removeItem, 0);
});

test("stored overrides are applied during initialization", async () => {
  const { initThemeToggle } = await loadThemeModule();
  const dark = createHarness({ storedTheme: "dark", systemDark: false });
  const light = createHarness({ storedTheme: "light", systemDark: true });

  startThemeToggle(initThemeToggle, dark);
  startThemeToggle(initThemeToggle, light);

  assert.equal(dark.root.dataset.theme, "dark");
  assert.equal(dark.meta.content, "dark");
  assert.equal(dark.button.attributes["aria-label"], "Switch to light theme");
  assert.equal(dark.storage.calls.setItem, 0);
  assert.equal(dark.storage.calls.removeItem, 0);

  assert.equal(light.root.dataset.theme, "light");
  assert.equal(light.meta.content, "light");
  assert.equal(light.button.attributes["aria-label"], "Switch to dark theme");
  assert.equal(light.storage.calls.setItem, 0);
  assert.equal(light.storage.calls.removeItem, 0);
});

test("clicking from system light stores dark and returns to system light", async () => {
  const { initThemeToggle } = await loadThemeModule();
  const harness = createHarness({ systemDark: false });

  startThemeToggle(initThemeToggle, harness);

  harness.button.click();

  assert.equal(harness.storage.value("theme"), "dark");
  assert.equal(harness.root.dataset.theme, "dark");
  assert.equal(harness.meta.content, "dark");
  assert.equal(harness.button.attributes["aria-label"], "Switch to light theme");
  assert.equal(harness.button.title, "Switch to light theme");
  assert.deepEqual(harness.notifications, ["light", "dark"]);

  harness.button.click();

  assert.equal(harness.storage.value("theme"), null);
  assert.equal(harness.root.dataset.theme, undefined);
  assert.equal(harness.meta.content, "light dark");
  assert.equal(harness.button.attributes["aria-label"], "Switch to dark theme");
  assert.deepEqual(harness.notifications, ["light", "dark", "light"]);
});

test("clicking from system dark stores light and returns to system dark", async () => {
  const { initThemeToggle } = await loadThemeModule();
  const harness = createHarness({ systemDark: true });

  startThemeToggle(initThemeToggle, harness);

  harness.button.click();

  assert.equal(harness.storage.value("theme"), "light");
  assert.equal(harness.root.dataset.theme, "light");
  assert.equal(harness.meta.content, "light");
  assert.equal(harness.button.attributes["aria-label"], "Switch to dark theme");
  assert.deepEqual(harness.notifications, ["dark", "light"]);

  harness.button.click();

  assert.equal(harness.storage.value("theme"), null);
  assert.equal(harness.root.dataset.theme, undefined);
  assert.equal(harness.meta.content, "light dark");
  assert.equal(harness.button.attributes["aria-label"], "Switch to light theme");
  assert.deepEqual(harness.notifications, ["dark", "light", "dark"]);
});

test("system changes update the default but keep a stored override", async () => {
  const { initThemeToggle } = await loadThemeModule();
  const defaultHarness = createHarness({ systemDark: false });
  const overrideHarness = createHarness({ storedTheme: "dark", systemDark: false });

  startThemeToggle(initThemeToggle, defaultHarness);
  defaultHarness.media.setDark(true);
  assert.equal(defaultHarness.root.dataset.theme, undefined);
  assert.equal(defaultHarness.button.attributes["aria-label"], "Switch to light theme");
  assert.deepEqual(defaultHarness.notifications, ["light", "dark"]);

  defaultHarness.media.setDark(false);
  assert.equal(defaultHarness.button.attributes["aria-label"], "Switch to dark theme");
  assert.deepEqual(defaultHarness.notifications, ["light", "dark", "light"]);

  startThemeToggle(initThemeToggle, overrideHarness);
  overrideHarness.media.setDark(true);
  assert.equal(overrideHarness.storage.value("theme"), "dark");
  assert.equal(overrideHarness.root.dataset.theme, "dark");
  assert.equal(overrideHarness.button.attributes["aria-label"], "Switch to light theme");
  assert.deepEqual(overrideHarness.notifications, ["dark"]);
});

test("storage failures still allow a page-local override", async () => {
  const { initThemeToggle } = await loadThemeModule();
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
  const harness = createHarness({ systemDark: false, storage: unavailableStorage });

  assert.doesNotThrow(() => {
    startThemeToggle(initThemeToggle, harness);
    harness.button.click();
    assert.equal(harness.root.dataset.theme, "dark");
    assert.equal(harness.meta.content, "dark");
    harness.button.click();
  });

  assert.equal(harness.root.dataset.theme, undefined);
  assert.equal(harness.meta.content, "light dark");
  assert.equal(harness.button.attributes["aria-label"], "Switch to dark theme");
});

test("storage events synchronize stored overrides without writing", async () => {
  const { initThemeToggle } = await loadThemeModule();
  const harness = createHarness({ systemDark: false });

  startThemeToggle(initThemeToggle, harness);
  harness.storage.calls.setItem = 0;
  harness.storage.calls.removeItem = 0;

  harness.events.dispatchStorage({ key: "theme", newValue: "dark" });
  assert.equal(harness.root.dataset.theme, "dark");
  assert.equal(harness.meta.content, "dark");
  assert.equal(harness.button.attributes["aria-label"], "Switch to light theme");

  harness.events.dispatchStorage({ key: "unrelated", newValue: "light" });
  assert.equal(harness.root.dataset.theme, "dark");

  harness.events.dispatchStorage({ key: "theme", newValue: "light" });
  assert.equal(harness.root.dataset.theme, "light");
  assert.equal(harness.meta.content, "light");
  assert.equal(harness.button.attributes["aria-label"], "Switch to dark theme");

  harness.events.dispatchStorage({ key: "theme", newValue: null });
  assert.equal(harness.root.dataset.theme, undefined);
  assert.equal(harness.meta.content, "light dark");

  harness.events.dispatchStorage({ key: "theme", newValue: "dark" });
  harness.events.dispatchStorage({ key: null, newValue: null });
  assert.equal(harness.root.dataset.theme, undefined);

  assert.equal(harness.storage.calls.setItem, 0);
  assert.equal(harness.storage.calls.removeItem, 0);
});

test("built pages initialize the theme before styles and hide the toggle until ready", () => {
  const html = fs.readFileSync(path.join(rootDir, "_site", "index.html"), "utf8");
  const metaIndex = html.indexOf('name="color-scheme" content="light dark"');
  const storageReadIndex = html.indexOf('localStorage.getItem("theme")');
  const styleIndex = html.indexOf("<style>");

  assert.ok(metaIndex !== -1, "expected a system-aware color-scheme meta tag");
  assert.ok(storageReadIndex !== -1, "expected an early localStorage theme check");
  assert.ok(styleIndex !== -1, "expected the inline stylesheet");
  assert.ok(metaIndex < storageReadIndex, "expected the meta tag before the theme initializer");
  assert.ok(storageReadIndex < styleIndex, "expected the theme initializer before styles");
  assert.match(html, /theme === "light" \|\| theme === "dark"/);
  assert.match(html, /color-scheme:light dark/);
  assert.match(html, /prefers-color-scheme:\s*dark/);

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
