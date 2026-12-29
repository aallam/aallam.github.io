import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Theme } from "../src/scripts/theme-toggle.ts";

const rootDir = process.cwd();

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface StorageCalls {
  getItem: number;
  setItem: number;
  removeItem: number;
}

interface TestStorage extends StorageLike {
  calls: StorageCalls;
  value(key: string): string | null;
}

interface StorageChangeEvent {
  key: string | null;
  newValue: string | null;
}

type StorageListener = (event: StorageChangeEvent) => void;

interface TestEvents {
  addEventListener(type: string, listener: StorageListener): void;
  dispatchStorage(event: StorageChangeEvent): void;
}

interface SystemDarkChangeEvent {
  matches: boolean;
}

type SystemDarkListener = (event: SystemDarkChangeEvent) => void;

interface TestSystemDarkQuery {
  matches: boolean;
  addEventListener(type: string, listener: SystemDarkListener): void;
  setDark(isDark: boolean): void;
}

interface TestRoot {
  dataset: { theme?: string };
}

interface TestMeta {
  content: string;
}

interface TestButton {
  hidden: boolean;
  title: string;
  attributes: Record<string, string>;
  addEventListener(type: string, listener: () => void): void;
  setAttribute(name: string, value: string): void;
  click(): void;
}

interface ThemeToggleInitOptions {
  root: TestRoot;
  meta: TestMeta;
  button: TestButton;
  storage: StorageLike | null;
  events: TestEvents | null;
  matchMedia: (query: string) => TestSystemDarkQuery;
  notify?: (theme: Theme) => void;
}

type InitThemeToggle = (options: ThemeToggleInitOptions) => void;

interface ThemeModule {
  initThemeToggle: InitThemeToggle;
  THEME_STORAGE_KEY: string;
}

interface Harness<TStorage extends StorageLike = TestStorage> {
  root: TestRoot;
  meta: TestMeta;
  button: TestButton;
  events: TestEvents;
  media: TestSystemDarkQuery;
  storage: TStorage;
  notifications: Theme[];
}

async function loadThemeModule(): Promise<ThemeModule> {
  return import(pathToFileURL(path.join(rootDir, "src", "scripts", "theme-toggle.ts")).href);
}

function createStorage(initial: Record<string, string> = {}): TestStorage {
  const values = new Map<string, string>(Object.entries(initial));
  const calls: StorageCalls = { getItem: 0, setItem: 0, removeItem: 0 };

  return {
    calls,
    getItem(key: string): string | null {
      calls.getItem += 1;
      return values.has(key) ? (values.get(key) ?? null) : null;
    },
    setItem(key: string, value: string): void {
      calls.setItem += 1;
      values.set(key, value);
    },
    removeItem(key: string): void {
      calls.removeItem += 1;
      values.delete(key);
    },
    value(key: string): string | null {
      return values.has(key) ? (values.get(key) ?? null) : null;
    },
  };
}

function createEvents(): TestEvents {
  const listeners = new Map<string, StorageListener>();

  return {
    addEventListener(type: string, listener: StorageListener): void {
      listeners.set(type, listener);
    },
    dispatchStorage(event: StorageChangeEvent): void {
      listeners.get("storage")?.(event);
    },
  };
}

function createSystemDarkQuery(initialDark: boolean): TestSystemDarkQuery {
  const listeners: SystemDarkListener[] = [];

  return {
    matches: initialDark,
    addEventListener(type: string, listener: SystemDarkListener): void {
      if (type === "change") {
        listeners.push(listener);
      }
    },
    setDark(isDark: boolean): void {
      this.matches = isDark;
      for (const listener of listeners) {
        listener({ matches: isDark });
      }
    },
  };
}

interface HarnessOptions<TStorage extends StorageLike> {
  storedTheme?: Theme | null;
  systemDark?: boolean;
  storage?: TStorage;
}

function createHarness<TStorage extends StorageLike = TestStorage>({
  storedTheme = null,
  systemDark = false,
  storage,
}: HarnessOptions<TStorage> = {}): Harness<TStorage> {
  const activeStorage = (storage ?? createStorage()) as TStorage & Partial<TestStorage>;

  if (storedTheme) {
    activeStorage.setItem("theme", storedTheme);
    activeStorage.calls!.setItem = 0;
  }

  const root: TestRoot = { dataset: {} };
  const meta: TestMeta = { content: "light dark" };
  const buttonHandlers: Record<string, (() => void) | undefined> = {};
  const button: TestButton = {
    hidden: true,
    title: "",
    attributes: {},
    addEventListener(type: string, listener: () => void): void {
      buttonHandlers[type] = listener;
    },
    setAttribute(name: string, value: string): void {
      this.attributes[name] = value;
    },
    click(): void {
      buttonHandlers.click?.();
    },
  };
  const events = createEvents();
  const media = createSystemDarkQuery(systemDark);
  const notifications: Theme[] = [];

  return { root, meta, button, events, media, storage: activeStorage, notifications };
}

function startThemeToggle(initThemeToggle: InitThemeToggle, harness: Harness<StorageLike>): void {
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
  const html = fs.readFileSync(path.join(rootDir, "dist", "index.html"), "utf8");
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
  assert.match(html, /<script type="module">[\s\S]*themechange/);
  assert.doesNotMatch(html, /\/assets\/js\//);
  assert.match(
    html,
    /(?:\.theme-toggle\[hidden\]\{display:none\}|\.theme-toggle\{[^{}]*&\[hidden\]\{display:none\})/,
  );
  assert.match(html, /\.theme-toggle\{display:none\s*!important\}/);
});

test("built pages omit Mermaid wiring when no post enables it", () => {
  const html = fs.readFileSync(path.join(rootDir, "dist", "hello-world", "index.html"), "utf8");

  assert.doesNotMatch(html, /data-mermaid-script/);
  assert.doesNotMatch(html, /mermaid@11\.14\.0/);
  assert.doesNotMatch(html, /\/assets\/js\//);
});
