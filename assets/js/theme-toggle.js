export const THEME_STORAGE_KEY = "theme";

/**
 * Connect the theme toggle to the root theme attribute, color-scheme meta, and local storage.
 *
 * Initialization reads the stored preference without writing it. Clicking the button writes the
 * dark override or removes the key for light. Storage access failures still allow the theme to
 * change for the current page. Storage events synchronize other tabs without writing back.
 *
 * @param {object} options
 * @param {HTMLElement} options.root - Element that receives the data-theme attribute.
 * @param {HTMLMetaElement} options.meta - color-scheme meta element kept in sync with the root.
 * @param {HTMLButtonElement} options.button - Toggle button to reveal and update.
 * @param {Storage | null} options.storage - Persistent storage, or null when unavailable.
 * @param {Window | null} options.events - Event target that emits storage events.
 * @param {(theme: "light" | "dark") => void} [options.notify] - Called after each applied theme.
 */
export function initThemeToggle({ root, meta, button, storage, events, notify = () => {} }) {
  function readStoredTheme() {
    try {
      return storage?.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  }

  function writeTheme(theme) {
    try {
      if (theme === "dark") {
        storage?.setItem(THEME_STORAGE_KEY, "dark");
      } else {
        storage?.removeItem(THEME_STORAGE_KEY);
      }
    } catch {
      // The theme still changes for this page when persistence is unavailable.
    }
  }

  function applyTheme(theme) {
    const isDark = theme === "dark";
    const nextAction = isDark ? "Switch to light theme" : "Switch to dark theme";

    root.dataset.theme = isDark ? "dark" : "light";
    meta.content = isDark ? "dark" : "light";
    button.hidden = false;
    button.setAttribute("aria-label", nextAction);
    button.title = nextAction;
    notify(isDark ? "dark" : "light");
  }

  applyTheme(readStoredTheme());

  button.addEventListener("click", () => {
    const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";

    writeTheme(nextTheme);
    applyTheme(nextTheme);
  });

  events?.addEventListener("storage", (event) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) {
      return;
    }

    applyTheme(event.newValue === "dark" ? "dark" : "light");
  });
}
