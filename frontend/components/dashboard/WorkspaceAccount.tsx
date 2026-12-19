"use client";

import { useEffect, useId, useState, useSyncExternalStore, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { apiClient, getSessionToken, subscribeToSession, type OperatorSession } from "@/services/api";

export function useWorkspaceToken() {
  return useSyncExternalStore(subscribeToSession, getSessionToken, () => null);
}

export function WorkspaceAccount() {
  const { tr } = useWorkspace();
  const formId = useId();
  const token = useWorkspaceToken();
  const [ready, setReady] = useState(false);
  const [operator, setOperator] = useState<OperatorSession | null>(null);
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [profileFailed, setProfileFailed] = useState(false);

  useEffect(() => setReady(true), []);

  useEffect(() => {
    let current = true;
    setOperator(null);
    setProfileFailed(false);
    if (token) {
      apiClient.getCurrentOperator().then(
        (profile) => { if (current) setOperator(profile); },
        () => { if (current) setProfileFailed(true); },
      );
    }
    return () => { current = false; };
  }, [token, revision]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setPending(true);
    try {
      await apiClient.signIn(String(form.get("email")).trim(), String(form.get("password")));
    } catch (failure) {
      const status = (failure as { response?: { status?: number } })?.response?.status;
      setError(status === 401
        ? tr("Check your email and password.", "अपना ईमेल और पासवर्ड जाँचें।")
        : tr("Sign-in failed. Try again.", "साइन इन विफल रहा। फिर कोशिश करें।"));
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    setError("");
    setPending(true);
    try {
      await apiClient.signOut();
    } catch (failure) {
      const status = (failure as { response?: { status?: number } })?.response?.status;
      if (status !== 401) {
        setError(tr("Signed out on this browser. The server could not confirm sign-out.", "इस ब्राउज़र से साइन आउट हो गया। सर्वर पुष्टि नहीं कर सका।"));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      {token ? (
        <>
          {operator && (
            <div role="status" className="min-w-0 break-words">
              <p className="font-semibold">{operator.full_name || operator.email}</p>
              {operator.full_name && <p className="text-sm text-text-secondary">{operator.email}</p>}
            </div>
          )}
          {!operator && !profileFailed && <p role="status" className="text-sm text-text-secondary">{tr("Checking your session…", "सत्र की जाँच हो रही है…")}</p>}
          {profileFailed && (
            <div className="space-y-2">
              <p role="alert" className="text-sm">{tr("Could not load your account.", "खाता लोड नहीं हो सका।")}</p>
              <Button type="button" variant="secondary" onClick={() => setRevision(revision + 1)}>{tr("Retry", "दोबारा कोशिश करें")}</Button>
            </div>
          )}
          <Button type="button" variant="secondary" loading={pending} onClick={signOut}>{tr("Sign out", "साइन आउट करें")}</Button>
        </>
      ) : (
        <form method="post" onSubmit={signIn} className="grid gap-4">
          <Input id={formId + "-email"} label={tr("Email", "ईमेल")} name="email" type="email" autoComplete="username" disabled={!ready} required />
          <Input id={formId + "-password"} label={tr("Password", "पासवर्ड")} name="password" type="password" autoComplete="current-password" disabled={!ready} required />
          <Button className="justify-self-start" type="submit" disabled={!ready} loading={pending}>{tr("Sign in", "साइन इन करें")}</Button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-danger-light">{error}</p>}
    </div>
  );
}
