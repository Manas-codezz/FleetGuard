"use client";

import { useState, type FormEvent } from "react";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import type { WorkspaceAppearance } from "@/types/workspacePreferences";

export function WorkspacePreferenceCard() {
  const { theme, language, state, saving, signedIn, save, retry, tr } = useWorkspace();
  const [draft, setDraft] = useState<Partial<WorkspaceAppearance>>({});
  const [message, setMessage] = useState<"saved" | "failed">();
  const changed = (draft.theme !== undefined && draft.theme !== theme) || (draft.language !== undefined && draft.language !== language);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!changed || saving || state !== "ready") return;
    setMessage(undefined);
    const saved = await save(draft);
    if (saved || !signedIn) setDraft({});
    setMessage(saved ? "saved" : "failed");
  }

  return (
    <Card className="min-w-0 space-y-4">
      <h2 className="text-lg font-semibold">{tr("Workspace preferences", "कार्यक्षेत्र प्राथमिकताएँ")}</h2>
      {state === "loading" && <p role="status" className="text-sm text-text-secondary">{tr("Loading preferences…", "प्राथमिकताएँ लोड हो रही हैं…")}</p>}
      {state === "failed" && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-danger-light">{tr("Could not load your preferences.", "प्राथमिकताएँ लोड नहीं हो सकीं।")}</p>
          <Button type="button" variant="secondary" size="sm" onClick={retry}>{tr("Retry preferences", "फिर कोशिश करें")}</Button>
        </div>
      )}
      {state === "ready" && (
        <form className="space-y-4" aria-busy={saving} onSubmit={submit}>
          <p className="text-sm text-text-secondary">{signedIn
            ? tr("Theme and language follow your account when you sign in.", "साइन इन करने पर थीम और भाषा आपके खाते से लागू होती हैं।")
            : tr("Theme and language are saved in this browser.", "थीम और भाषा इस ब्राउज़र में सहेजी जाती हैं।")}</p>
          <Select id="workspace-theme" label={tr("Display theme", "डिस्प्ले थीम")} value={draft.theme ?? theme} disabled={saving}
            onChange={(event) => { setDraft((values) => ({ ...values, theme: event.target.value === "light" ? "light" : "dark" })); setMessage(undefined); }}>
            <option value="dark">{tr("Dark", "गहरी")}</option>
            <option value="light">{tr("Light", "हल्की")}</option>
          </Select>
          <Select id="workspace-language" label={tr("Language", "भाषा")} value={draft.language ?? language} disabled={saving}
            onChange={(event) => { setDraft((values) => ({ ...values, language: event.target.value === "hi" ? "hi" : "en" })); setMessage(undefined); }}>
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
          </Select>
          <Button type="submit" loading={saving} disabled={!changed}>{tr("Save preferences", "प्राथमिकताएँ सहेजें")}</Button>
          {message === "saved" && <p role="status" className="text-sm text-success-light">{tr("Preferences saved.", "प्राथमिकताएँ सहेजी गईं।")}</p>}
          {message === "failed" && <p role="alert" className="text-sm text-danger-light">{signedIn
            ? tr("Could not save preferences. Try again.", "प्राथमिकताएँ सहेजी नहीं गईं। फिर कोशिश करें।")
            : tr("Browser storage is unavailable. Preferences apply to this tab.", "ब्राउज़र स्टोरेज उपलब्ध नहीं है। प्राथमिकताएँ इस टैब पर लागू हैं।")}</p>}
        </form>
      )}
    </Card>
  );
}
