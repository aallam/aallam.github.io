export const THEME_STORAGE_KEY = "theme";

export type Theme = "light" | "dark";

export interface ThemeToggleOptions {
  root: HTMLElement;
  meta: HTMLMetaElement;
  button: HTMLButtonElement;
  storage: Storage | null;
  events: Window | null;
  matchMedia: (query: string) => MediaQueryList;
  notify?: (theme: Theme) => void;
}

/**
 * Connect the theme toggle to the root theme attribute, color-scheme meta, storage, and system preference.
 *
 * With no stored value the page follows the operating system. Clicking the button switches away
 * from the rendered theme and stores the target only when it differs from the system preference;
 * returning to the system preference removes the stored key. Initialization does not write.
 * Storage failures still allow a page-local override. Storage events synchronize other tabs
 * without writing back, and system changes update the UI while no override is stored.
 */
export function initThemeToggle({
  root,
  meta,
  button,
  storage,
  events,
  matchMedia,
  notify = () => {},
}: ThemeToggleOptions): void {
  const systemDarkQuery = matchMedia("(prefers-color-scheme: dark)");
  let storedTheme = readStoredTheme();

  function normalizeTheme(value: string | null | undefined): Theme | null {
    return value === "light" || value === "dark" ? value : null;
  }

  function readStoredTheme(): Theme | null {
    try {
      return normalizeTheme(storage?.getItem(THEME_STORAGE_KEY));
    } catch {
      return null;
    }
  }

  function writeStoredTheme(theme: Theme | null): void {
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

  function systemTheme(): Theme {
    return systemDarkQuery.matches ? "dark" : "light";
  }

  function resolvedTheme(): Theme {
    return storedTheme ?? systemTheme();
  }

  function applyTheme(): void {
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
    const targetTheme: Theme = currentTheme === "dark" ? "light" : "dark";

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
