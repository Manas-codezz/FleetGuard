"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { apiClient, getSessionToken, subscribeToSession } from "@/services/api";
import type { SavedWorkspacePreferences, WorkspaceAppearance } from "@/types/workspacePreferences";

type Preferences = WorkspaceAppearance & {
  signedIn: boolean;
  state: "loading" | "ready" | "failed";
  saving: boolean;
  save: (changes: Partial<WorkspaceAppearance>) => Promise<boolean>;
  retry: () => void;
  tr: (en: string, hi: string) => string;
};

const WorkspaceContext = createContext<Preferences | null>(null);

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("Workspace preferences require the dashboard layout");
  return context;
}

export function WorkspacePreferences({ children }: { children: ReactNode }) {
  const token = useSyncExternalStore(subscribeToSession, getSessionToken, () => null);
  const [guest, setGuest] = useState<WorkspaceAppearance>({ theme: "dark", language: "en" });
  const [account, setAccount] = useState<{ token: string; settings: SavedWorkspacePreferences | null }>();
  const [revision, setRevision] = useState(0);
  const [savingToken, setSavingToken] = useState<string>();
  const request = useRef<string>();
  const settings = account?.token === token ? account.settings : undefined;
  const theme = settings?.theme ?? guest.theme;
  const language = settings?.language ?? guest.language;
  const state = !token || settings ? "ready" : settings === null ? "failed" : "loading";

  useEffect(() => {
    function sync() {
      try {
        setGuest({
          theme: localStorage.getItem("theme") === "light" ? "light" : "dark",
          language: localStorage.getItem("language") === "hi" ? "hi" : "en",
        });
      } catch {
        // The workspace can still use its default appearance when storage is unavailable.
      }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === "theme" || event.key === "language" || event.key === null) sync();
    }
    sync();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    void apiClient.getWorkspacePreferences(controller.signal).then(
      (settings) => { if (!controller.signal.aborted) setAccount({ token, settings }); },
      () => { if (!controller.signal.aborted) setAccount({ token, settings: null }); },
    );
    return () => controller.abort();
  }, [token, revision]);

  async function save(changes: Partial<WorkspaceAppearance>) {
    if (!token) {
      setGuest((previous) => ({ ...previous, ...changes }));
      try {
        if (changes.theme) localStorage.setItem("theme", changes.theme);
        if (changes.language) localStorage.setItem("language", changes.language);
        return true;
      } catch {
        return false;
      }
    }
    if (state !== "ready" || request.current === token || getSessionToken() !== token) return false;
    request.current = token;
    setSavingToken(token);
    try {
      const updated = await apiClient.updateWorkspacePreferences(changes);
      if (getSessionToken() !== token) return false;
      setAccount({ token, settings: updated });
      return true;
    } catch {
      return false;
    } finally {
      if (request.current === token) {
        request.current = undefined;
        setSavingToken(undefined);
      }
    }
  }

  const preferences: Preferences = {
    theme, language, state, save, signedIn: Boolean(token), saving: Boolean(token && savingToken === token),
    retry() {
      setAccount(undefined);
      setRevision((value) => value + 1);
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
