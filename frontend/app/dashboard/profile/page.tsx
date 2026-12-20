"use client";

import { useEffect, useState } from "react";
import { OperatorDetails } from "@/components/dashboard/OperatorDetails";
import { BrowserSessionCard } from "@/components/dashboard/BrowserSessionCard";
import { WorkspaceAccount, useWorkspaceToken } from "@/components/dashboard/WorkspaceAccount";
import { WorkspaceHeader } from "@/components/dashboard/WorkspaceHeader";
import { WorkspacePreferenceCard } from "@/components/dashboard/WorkspacePreferenceCard";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { apiClient, type OperatorSession } from "@/services/api";
import { publicDemo } from "@/lib/publicDemo";

export default function ProfilePage() {
  const token = useWorkspaceToken();
  const { tr } = useWorkspace();
  const [signedOut, setSignedOut] = useState<"confirmed" | "local">();
  if (publicDemo) return (
    <div className="max-w-xl space-y-5">
      <WorkspaceHeader title={["Demo settings", "डेमो सेटिंग्स"]} description={[
        "Choose the display theme and language for this browser.",
        "इस ब्राउज़र के लिए थीम और भाषा चुनें।",
      ]} />
      <WorkspacePreferenceCard />
    </div>
  );
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <WorkspaceHeader title={["Profile", "प्रोफ़ाइल"]} description={[
        "Manage your account, workspace preferences, and sign-in settings.",
        "अपना खाता, कार्यक्षेत्र प्राथमिकताएँ और साइन-इन सेटिंग्स प्रबंधित करें।",
      ]} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {token ? <ProfileContent key={token} onSignedOut={(confirmed) => setSignedOut(confirmed ? "confirmed" : "local")} /> : (
          <Card className="space-y-4">
            <h2 className="text-lg font-semibold">{tr("Sign in to your account", "अपने खाते में साइन इन करें")}</h2>
            {signedOut === "confirmed" && <p role="status" className="text-sm text-success-light">{tr("Signed out.", "साइन आउट हो गया।")}</p>}
            {signedOut === "local" && <p role="alert" className="text-sm text-warning-light">{tr("Signed out in this browser. The server could not confirm sign-out.", "इस ब्राउज़र में साइन आउट हो गया। सर्वर पुष्टि नहीं कर सका।")}</p>}
            <WorkspaceAccount allowRegistration />
          </Card>
        )}
        {!token && <WorkspacePreferenceCard key="guest" />}
      </div>
    </div>
  );
}

function ProfileContent({ onSignedOut }: { onSignedOut: (confirmed: boolean) => void }) {
  const { tr } = useWorkspace();
  const [profile, setProfile] = useState<OperatorSession>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    void apiClient.getCurrentOperator(controller.signal).then(
      (result) => { if (!controller.signal.aborted) setProfile(result); },
      () => { if (!controller.signal.aborted) setFailed(true); },
    );
    return () => controller.abort();
  }, [revision]);

  if (failed) return (
    <Card className="space-y-3">
      <p role="alert" className="text-sm text-danger-light">{tr("Could not load your profile.", "प्रोफ़ाइल लोड नहीं हो सकी।")}</p>
      <Button type="button" variant="secondary" onClick={() => setRevision((value) => value + 1)}>
        {tr("Retry profile", "प्रोफ़ाइल फिर लोड करें")}
      </Button>
    </Card>
  );
  if (!profile) return <p role="status" className="text-sm text-text-secondary">{tr("Loading your profile…", "प्रोफ़ाइल लोड हो रही है…")}</p>;
  return (
    <>
      <OperatorDetails profile={profile} onSaved={setProfile} />
      <div className="min-w-0 space-y-5">
        <WorkspacePreferenceCard />
        <BrowserSessionCard lastLoginAt={profile.last_login_at} onSignedOut={onSignedOut} />
      </div>
    </>
  );
}
