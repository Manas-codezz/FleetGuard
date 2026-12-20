import { publicDemo } from "@/lib/publicDemo";

const TOKEN_KEY = "auth_token";
const REMEMBER_KEY = "fleetguard:remember-session";
const TAB_SESSION_KEY = "fleetguard:tab-session";
const SESSION_EVENT = "fleetguard:session";

function readStorage(storage: "localStorage" | "sessionStorage", key: string) {
  try {
    return typeof window === "undefined" ? null : window[storage].getItem(key);
  } catch {
    return null;
  }
}

function isTabSession() {
  return readStorage("sessionStorage", TAB_SESSION_KEY) === "yes";
}

export function getSessionToken() {
  if (publicDemo) return null;
  return readStorage(isTabSession() ? "sessionStorage" : "localStorage", TOKEN_KEY);
}

export function getRememberSession() {
  if (getSessionToken()) return !isTabSession();
  return readStorage("localStorage", REMEMBER_KEY) !== "no";
}

export function subscribeToSession(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === TOKEN_KEY || event.key === TAB_SESSION_KEY || event.key === REMEMBER_KEY || event.key === null) onChange();
  };
  window.addEventListener(SESSION_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(SESSION_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function storeBrowserSession(token: string, remember: boolean) {
  if (remember) {
    localStorage.setItem(TOKEN_KEY, token);
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TAB_SESSION_KEY);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(TAB_SESSION_KEY, "yes");
    // Moving an active shared session to this tab removes its browser-wide copy.
    if (readStorage("localStorage", TOKEN_KEY) === token) localStorage.removeItem(TOKEN_KEY);
  }
  try {
    localStorage.setItem(REMEMBER_KEY, remember ? "yes" : "no");
  } catch {
    // The current session can still use tab storage when browser storage is unavailable.
  }
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function clearBrowserSession() {
  // Keep the tab flag after sign-out so this tab cannot fall through to another tab's account.
  const storage = isTabSession() ? sessionStorage : localStorage;
  storage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event(SESSION_EVENT));
}
