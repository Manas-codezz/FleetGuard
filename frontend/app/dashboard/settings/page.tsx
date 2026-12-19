"use client";

import { WorkspaceHeader } from "@/components/dashboard/WorkspaceHeader";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Card } from "@/components/ui/Card";

const field = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary";

export default function SettingsPage() {
  const { theme, language, setTheme, setLanguage, persistent, tr } = useWorkspace();
  return (
    <div className="space-y-5">
      <WorkspaceHeader title={["Settings", "सेटिंग्स"]} description={[
        "Set your workspace preferences.", "कार्यक्षेत्र की प्राथमिकताएँ सेट करें।",
      ]} />
      <Card className="grid max-w-xl gap-4 p-5" padding="none">
        <h2 className="text-lg font-semibold">{tr("Workspace preferences", "कार्यक्षेत्र प्राथमिकताएँ")}</h2>
        <label className="grid gap-1 text-sm">
          {tr("Display theme", "डिस्प्ले थीम")}
          <select className={field} value={theme} onChange={(event) => setTheme(event.target.value === "light" ? "light" : "dark")}>
            <option value="dark">{tr("Dark", "गहरी")}</option>
            <option value="light">{tr("Light", "हल्की")}</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          {tr("Language", "भाषा")}
          <select className={field} value={language} onChange={(event) => setLanguage(event.target.value === "hi" ? "hi" : "en")}>
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
          </select>
        </label>
        <p className="text-sm text-text-secondary" role="status">
          {persistent ? tr("Appearance and language are saved in this browser.", "थीम और भाषा इस ब्राउज़र में सहेजी जाती हैं।")
            : tr("Browser storage is unavailable. These preferences apply to this tab.", "ब्राउज़र स्टोरेज उपलब्ध नहीं है। ये प्राथमिकताएँ इस टैब पर लागू होती हैं।")}
        </p>
      </Card>
    </div>
  );
}
