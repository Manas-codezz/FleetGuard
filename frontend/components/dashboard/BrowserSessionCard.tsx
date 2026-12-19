"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { getRememberSession, getSessionToken, storeBrowserSession, subscribeToSession } from "@/lib/browserSession";
import { apiClient } from "@/services/api";

export function BrowserSessionCard({ lastLoginAt, onSignedOut }: {
  lastLoginAt: string | null;
  onSignedOut: (confirmed: boolean) => void;
}) {
  const { tr, language } = useWorkspace();
  const remembered = useSyncExternalStore(subscribeToSession, getRememberSession, () => true);
  const [draft, setDraft] = useState<boolean>();
  const [message, setMessage] = useState<"saved" | "failed">();
  const [leaving, setLeaving] = useState(false);
  const lastLogin = lastLoginAt && new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", {
    dateStyle: "medium", timeStyle: "short",
  }).format(new Date(lastLoginAt));

  function save(event: FormEvent) {
    event.preventDefault();
    const token = getSessionToken();
    if (!token || draft === undefined || draft === remembered || leaving) return;
    try {
      storeBrowserSession(token, draft);
      setDraft(undefined);
      setMessage("saved");
    } catch {
      setMessage("failed");
    }
  }

  async function signOut() {
    if (leaving) return;
    setLeaving(true);
    try {
      await apiClient.signOut();
      onSignedOut(true);
    } catch (error) {
      const alreadyEnded = (error as { response?: { status?: number } }).response?.status === 401;
      onSignedOut(alreadyEnded);
    } finally {
      setLeaving(false);
    }
  }

  return (
    <Card className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{tr("Session settings", "सत्र सेटिंग्स")}</h2>
        <Badge variant="success" dot size="sm">{tr("Signed in", "साइन इन है")}</Badge>
      </div>
      {lastLoginAt && lastLogin && <p className="text-sm text-text-secondary">
        {tr("Last account sign-in", "खाते का अंतिम साइन इन")} · <time dateTime={lastLoginAt}>{lastLogin}</time>
      </p>}
      <form className="space-y-3" onSubmit={save}>
        <label className="flex min-h-9 items-start gap-3 text-sm font-medium">
          <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-primary" checked={draft ?? remembered}
            onChange={(event) => { setDraft(event.target.checked); setMessage(undefined); }} disabled={leaving}
            aria-describedby="profile-session-description" />
          {tr("Keep me signed in on this browser", "इस ब्राउज़र में मुझे साइन इन रखें")}
        </label>
        <p id="profile-session-description" className="text-sm text-text-secondary">{tr(
          "When off, this session is kept in this tab. Session expiry still applies.",
          "बंद होने पर सत्र इसी टैब में रहता है। सत्र की समय-सीमा फिर भी लागू होती है।",
        )}</p>
        <Button type="submit" disabled={draft === undefined || draft === remembered || leaving}>{tr("Save session setting", "सत्र सेटिंग सहेजें")}</Button>
        {message === "saved" && <p role="status" className="text-sm text-success-light">{tr("Session setting saved.", "सत्र सेटिंग सहेजी गई।")}</p>}
        {message === "failed" && <p role="alert" className="text-sm text-danger-light">{tr("Could not save the session setting in this browser.", "इस ब्राउज़र में सत्र सेटिंग सहेजी नहीं गई।")}</p>}
      </form>
      <div className="border-t border-border pt-4">
        <Button type="button" variant="secondary" loading={leaving} onClick={() => void signOut()}>{tr("Sign out", "साइन आउट करें")}</Button>
      </div>
    </Card>
  );
}
