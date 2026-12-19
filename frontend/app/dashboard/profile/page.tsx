"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { WorkspaceAccount, useWorkspaceToken } from "@/components/dashboard/WorkspaceAccount";
import { WorkspaceHeader } from "@/components/dashboard/WorkspaceHeader";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { apiClient, getSessionToken, type OperatorSession } from "@/services/api";

const field = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary";

export default function ProfilePage() {
  const { tr } = useWorkspace();
  const token = useWorkspaceToken();
  return (
    <div className="space-y-5">
      <WorkspaceHeader title={["Profile", "प्रोफ़ाइल"]} description={[
        "Manage your operator profile.",
        "अपनी ऑपरेटर प्रोफ़ाइल प्रबंधित करें।",
      ]} />
      <Card className="max-w-xl space-y-4 p-5" padding="none">
        <h2 className="text-lg font-semibold">{tr("Operator details", "ऑपरेटर विवरण")}</h2>
        {token ? <OperatorDetails key={token} /> : <WorkspaceAccount />}
      </Card>
    </div>
  );
}

function OperatorDetails() {
  const { tr } = useWorkspace();
  const [operator, setOperator] = useState<OperatorSession>();
  const [name, setName] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [outcome, setOutcome] = useState<"saved" | "invalid" | "failed">();
  const inFlight = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoadFailed(false);
    void apiClient.getCurrentOperator(controller.signal).then((profile) => {
      if (controller.signal.aborted) return;
      setOperator(profile);
      setName(profile.full_name ?? "");
    }).catch(() => {
      if (!controller.signal.aborted) setLoadFailed(true);
    });
    return () => controller.abort();
  }, [revision]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !operator) return;
    const submitted = name.trim();
    if (!submitted || Array.from(submitted).length > 255) {
      setOutcome("invalid");
      return;
    }
    if (submitted === operator.full_name) return;
    const token = getSessionToken();
    if (!token) return;
    inFlight.current = true;
    setSaving(true);
    setOutcome(undefined);
    try {
      const updated = await apiClient.updateCurrentOperator(submitted);
      if (getSessionToken() !== token) return;
      setOperator(updated);
      setName(updated.full_name ?? "");
      setOutcome("saved");
    } catch {
      if (getSessionToken() === token) setOutcome("failed");
    } finally {
      inFlight.current = false;
      if (getSessionToken() === token) setSaving(false);
    }
  }

  if (loadFailed) return (
    <div className="space-y-2">
      <p role="alert" className="text-sm text-danger-light">{tr("Could not load your profile.", "प्रोफ़ाइल लोड नहीं हो सकी।")}</p>
      <Button type="button" variant="secondary" onClick={() => setRevision((value) => value + 1)}>{tr("Retry profile", "प्रोफ़ाइल फिर लोड करें")}</Button>
    </div>
  );
  if (!operator) return <p role="status" className="text-sm text-text-secondary">{tr("Loading your profile…", "प्रोफ़ाइल लोड हो रही है…")}</p>;

  return (
    <form className="grid gap-4" onSubmit={save} aria-busy={saving}>
      <label className="grid gap-1 text-sm">
        {tr("Display name", "नाम")}
        <input className={field} name="full_name" autoComplete="name" value={name} required disabled={saving}
          aria-invalid={outcome === "invalid"} aria-describedby={outcome === "invalid" ? "profile-name-error" : undefined}
          onChange={(event) => { setName(event.currentTarget.value); setOutcome(undefined); }} />
      </label>
      <label className="grid gap-1 text-sm">
        {tr("Email", "ईमेल")}
        <input className={field + " text-text-secondary"} type="email" value={operator.email} readOnly />
      </label>
      <label className="grid gap-1 text-sm">
        {tr("Organization", "संगठन")}
        <input className={field + " text-text-secondary"} value="" readOnly placeholder={tr("Unavailable", "उपलब्ध नहीं है")} />
      </label>
      <Button type="submit" className="min-h-11 justify-self-start px-3.5" loading={saving} disabled={name.trim() === (operator.full_name ?? "")}>
        {tr("Save profile", "प्रोफ़ाइल सहेजें")}
      </Button>
      {outcome === "invalid" && <p id="profile-name-error" role="alert" className="text-sm text-danger-light">{tr("Enter a display name of 1 to 255 characters.", "1 से 255 अक्षरों का नाम दर्ज करें।")}</p>}
      {outcome === "failed" && <p role="alert" className="text-sm text-danger-light">{tr("Could not save your profile. Try again.", "प्रोफ़ाइल सहेजी नहीं जा सकी। फिर कोशिश करें।")}</p>}
      <p role="status" className="text-sm text-text-secondary">{outcome === "saved" ? tr("Profile saved.", "प्रोफ़ाइल सहेजी गई।") : tr("Your display name is saved to your account.", "आपका नाम आपके खाते में सहेजा जाता है।")}</p>
    </form>
  );
}
