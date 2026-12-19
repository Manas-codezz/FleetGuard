"use client";

import { useState, type FormEvent } from "react";
import { UserRound } from "lucide-react";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { apiClient, getSessionToken, type OperatorDetailsUpdate, type OperatorSession } from "@/services/api";

export function OperatorDetails({ profile, onSaved }: {
  profile: OperatorSession;
  onSaved: (profile: OperatorSession) => void;
}) {
  const { tr, language } = useWorkspace();
  const [draft, setDraft] = useState<OperatorDetailsUpdate>(profile);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"saved" | "failed" | "phone">();
  const normalized = {
    full_name: draft.full_name?.trim() || null,
    organization: draft.organization?.trim() || null,
    contact_phone: draft.contact_phone?.trim() || null,
  };
  const dirty = normalized.full_name !== profile.full_name || normalized.organization !== profile.organization
    || normalized.contact_phone !== profile.contact_phone;
  const role = {
    driver: tr("Driver", "चालक"),
    authority: tr("Road authority", "सड़क प्राधिकरण"),
    admin: tr("Administrator", "प्रशासक"),
  }[profile.role] ?? profile.role;
  const since = new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", { dateStyle: "medium" })
    .format(new Date(profile.created_at));

  function change(field: keyof OperatorDetailsUpdate, value: string) {
    setDraft((previous) => ({ ...previous, [field]: value }));
    setStatus(undefined);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const token = getSessionToken();
    if (!token || saving || !dirty) return;
    const phone = normalized.contact_phone;
    if (phone && (!/^\+?[0-9 ()-]+$/.test(phone) || !/^\d{5,20}$/.test(phone.replace(/\D/g, "")))) {
      setStatus("phone");
      return;
    }
    setSaving(true);
    setStatus(undefined);
    try {
      const updated = await apiClient.updateCurrentOperator(normalized);
      if (getSessionToken() !== token) return;
      onSaved(updated);
      setDraft(updated);
      setStatus("saved");
    } catch {
      if (getSessionToken() === token) setStatus("failed");
    } finally {
      if (getSessionToken() === token) setSaving(false);
    }
  }

  return (
    <Card className="min-w-0 space-y-5">
      <h2 className="text-lg font-semibold">{tr("Account details", "खाते का विवरण")}</h2>
      <div className="flex items-start gap-3 border-b border-border pb-4">
        <span className="rounded-xl bg-primary/15 p-2.5 text-primary-light"><UserRound size={22} aria-hidden /></span>
        <div className="min-w-0 space-y-1">
          <p className="font-semibold [overflow-wrap:anywhere]">{profile.full_name || profile.email}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge size="sm" variant="neutral">{role}</Badge>
            <p className="text-sm text-text-secondary">{tr("Member since", "सदस्यता शुरू")} <time dateTime={profile.created_at}>{since}</time></p>
          </div>
        </div>
      </div>
      <form className="space-y-4" onSubmit={save} aria-busy={saving}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input id="operator-name" label={tr("Display name", "नाम")} autoComplete="name"
            value={draft.full_name ?? ""} maxLength={255} disabled={saving} onChange={(event) => change("full_name", event.target.value)} />
          <Input id="operator-email" label={tr("Sign-in email", "साइन-इन ईमेल")} type="email"
            value={profile.email} readOnly autoComplete="username" />
          <Input id="operator-organization" label={tr("Organization", "संगठन")} autoComplete="organization"
            value={draft.organization ?? ""} maxLength={120} disabled={saving} onChange={(event) => change("organization", event.target.value)} />
          <Input id="operator-phone" label={tr("Contact phone", "संपर्क फ़ोन")} autoComplete="tel" type="tel" maxLength={40}
            value={draft.contact_phone ?? ""} disabled={saving} onChange={(event) => change("contact_phone", event.target.value)}
            error={status === "phone" ? tr("Enter a phone number with 5 to 20 digits.", "5 से 20 अंकों वाला फ़ोन नंबर दर्ज करें।") : undefined} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={saving} disabled={!dirty}>{tr("Save account details", "खाते का विवरण सहेजें")}</Button>
          {status === "saved" && <p role="status" className="text-sm text-success-light">{tr("Account details saved.", "खाते का विवरण सहेजा गया।")}</p>}
          {status === "failed" && <p role="alert" className="text-sm text-danger-light">{tr("Could not save your details. Try again.", "विवरण सहेजा नहीं गया। फिर कोशिश करें।")}</p>}
        </div>
      </form>
    </Card>
  );
}
