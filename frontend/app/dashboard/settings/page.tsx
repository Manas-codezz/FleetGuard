"use client";

import { WorkspaceHeader } from "@/components/dashboard/WorkspaceHeader";
import { WorkspacePreferenceCard } from "@/components/dashboard/WorkspacePreferenceCard";
import { useWorkspaceToken } from "@/components/dashboard/WorkspaceAccount";

export default function SettingsPage() {
  const token = useWorkspaceToken();
  return (
    <div className="max-w-xl space-y-5">
      <WorkspaceHeader title={["Settings", "सेटिंग्स"]} description={[
        "Set your workspace preferences.",
        "कार्यक्षेत्र की प्राथमिकताएँ सेट करें।",
      ]} />
      <WorkspacePreferenceCard key={token || "guest"} />
    </div>
  );
}
