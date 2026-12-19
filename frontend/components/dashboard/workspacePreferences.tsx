"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Theme = "dark" | "light";
type Language = "en" | "hi";
type Preferences = {
  theme: Theme;
  language: Language;
  persistent: boolean;
  setTheme: (value: Theme) => void;
  setLanguage: (value: Language) => void;
  tr: (en: string, hi: string) => string;
};

const WorkspaceContext = createContext<Preferences | null>(null);

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("Workspace preferences require the dashboard layout");
  return context;
}

export function WorkspacePreferences({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("dark");
  const [language, setLanguage] = useState<Language>("en");
  const [persistent, setPersistent] = useState(true);

  useEffect(() => {
    function sync() {
      try {
        setTheme(localStorage.getItem("theme") === "light" ? "light" : "dark");
        setLanguage(localStorage.getItem("language") === "hi" ? "hi" : "en");
      } catch {
        setPersistent(false);
      }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === "theme" || event.key === "language" || event.key === null) sync();
    }
    sync();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  function store(key: "theme" | "language", value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      setPersistent(false);
    }
  }

  const preferences: Preferences = {
    theme, language, persistent,
    setTheme(value) {
      setTheme(value);
      store("theme", value);
    },
    setLanguage(value) {
      setLanguage(value);
      store("language", value);
    },
    tr: (en, hi) => language === "hi" ? hi : en,
  };

  return (
    <WorkspaceContext.Provider value={preferences}>
      <div lang={language} data-theme={theme} className="fleet-workspace flex min-h-dvh bg-background text-text-primary">
        {children}
      </div>
    </WorkspaceContext.Provider>
  );
}
