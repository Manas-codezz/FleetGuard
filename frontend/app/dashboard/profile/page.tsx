"use client";

import { useEffect, useState } from "react";
import { OperatorDetails } from "@/components/dashboard/OperatorDetails";
import { WorkspaceAccount, useWorkspaceToken } from "@/components/dashboard/WorkspaceAccount";
import { WorkspaceHeader } from "@/components/dashboard/WorkspaceHeader";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { apiClient, type OperatorSession } from "@/services/api";

export default function ProfilePage() {
  const token = useWorkspaceToken();
  const { tr } = useWorkspace();
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <WorkspaceHeader title={["Profile", "प्रोफ़ाइल"]} description={[
        "Manage your Fleet Guard account.",
        "अपना Fleet Guard खाता प्रबंधित करें।",
      ]} />
      {token ? <ProfileContent key={token} /> : (
        <Card className="max-w-lg space-y-4">
          <h2 className="text-lg font-semibold">{tr("Sign in to your account", "अपने खाते में साइन इन करें")}</h2>
          <WorkspaceAccount allowRegistration />
        </Card>
      )}
    </div>
  );
}

function ProfileContent() {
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
  return <OperatorDetails profile={profile} onSaved={setProfile} />;
}
