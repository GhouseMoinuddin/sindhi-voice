import { useCallback, useEffect, useState } from "react";
import type { ResolvedColorScheme } from "../types/landing";

const STORAGE_KEY = "sindhi-voice-color-scheme";

function readInitialScheme(): ResolvedColorScheme {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function applySchemeToDocument(scheme: ResolvedColorScheme) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", scheme);
  }
  document.documentElement.dataset.theme = scheme;
  document.documentElement.classList.toggle("dark", scheme === "dark");
}

/**
 * Defaults the landing page to Light mode while allowing the user to switch
 * between Light and Dark themes with persistence across sessions and tabs.
 */
export function useTheme() {
  const [resolvedScheme, setResolvedScheme] = useState<ResolvedColorScheme>(() =>
    readInitialScheme()
  );

  useEffect(() => {
    applySchemeToDocument(resolvedScheme);
  }, [resolvedScheme]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setResolvedScheme(event.newValue === "dark" ? "dark" : "light");
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const toggleTheme = useCallback(() => {
    setResolvedScheme((prev) => {
      const next: ResolvedColorScheme = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        /* Ignore storage failures under strict privacy settings. */
      }
      return next;
    });
  }, []);

  return { resolvedScheme, toggleTheme };
}
