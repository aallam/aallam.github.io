export const THEME_STORAGE_KEY = "theme";

/**
 * Connect the theme toggle to the root theme attribute, color-scheme meta, storage, and system preference.
 *
 * With no stored value the page follows the operating system. Clicking the button switches away
 * from the rendered theme and stores the target only when it differs from the system preference;
 * returning to the system preference removes the stored key. Initialization does not write.
 * Storage failures still allow a page-local override. Storage events synchronize other tabs
 * without writing back, and system changes update the UI while no override is stored.
 *
 * @param {object} options
 * @param {HTMLElement} options.root - Root element that receives or clears data-theme.
 * @param {HTMLMetaElement} options.meta - color-scheme meta element kept in sync with the root.
 * @param {HTMLButtonElement} options.button - Toggle button to reveal and update.
 * @param {Storage | null} options.storage - Persistent storage, or null when unavailable.
 * @param {Window | null} options.events - Event target that emits storage events.
 * @param {(query: string) => MediaQueryList} options.matchMedia - Resolves the system color scheme.
 * @param {(theme: "light" | "dark") => void} [options.notify] - Called after each applied resolved theme.
 */
export function initThemeToggle({
  root,
  meta,
  button,
  storage,
  events,
  matchMedia,
  notify = () => {},
}) {
  const systemDarkQuery = matchMedia("(prefers-color-scheme: dark)");
  let storedTheme = readStoredTheme();

  function normalizeTheme(value) {
    return value === "light" || value === "dark" ? value : null;
  }

  function readStoredTheme() {
    try {
      return normalizeTheme(storage?.getItem(THEME_STORAGE_KEY));
    } catch {
      return null;
    }
  }

  function writeStoredTheme(theme) {
    try {
      if (theme) {
        storage?.setItem(THEME_STORAGE_KEY, theme);
      } else {
        storage?.removeItem(THEME_STORAGE_KEY);
      }
    } catch {
      // The override still applies for this page when persistence is unavailable.
    }
  }

  function systemTheme() {
    return systemDarkQuery.matches ? "dark" : "light";
  }

  function resolvedTheme() {
    return storedTheme ?? systemTheme();
  }

  function applyTheme() {
    const theme = resolvedTheme();
    const nextAction = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";

    if (storedTheme) {
      root.dataset.theme = storedTheme;
    } else {
      delete root.dataset.theme;
    }

    meta.content = storedTheme ?? "light dark";
    button.hidden = false;
    button.setAttribute("aria-label", nextAction);
    button.title = nextAction;
    notify(theme);
  }

  applyTheme();

  button.addEventListener("click", () => {
    const currentTheme = resolvedTheme();
    const targetTheme = currentTheme === "dark" ? "light" : "dark";

    storedTheme = targetTheme === systemTheme() ? null : targetTheme;
    writeStoredTheme(storedTheme);
    applyTheme();
  });

  systemDarkQuery.addEventListener("change", () => {
    if (!storedTheme) {
      applyTheme();
    }
  });

  events?.addEventListener("storage", (event) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) {
      return;
    }

    storedTheme = normalizeTheme(event.newValue);
    applyTheme();
  });
}
