"use client";

import { DemoBoundary } from "@/components/dashboard/DemoWorkspace";
import { DemoLiveFeed } from "@/components/dashboard/DemoSafetyViews";

import { useEffect, useRef, useState } from "react";
import { FeedDetectionFrames, FeedHazardReport } from "@/components/dashboard/FeedDetectionRecords";
import { DetectionHistory } from "@/components/dashboard/DetectionHistory";
import { DetectionMetrics } from "@/components/dashboard/DetectionMetrics";
import { GatewayCameraMonitor } from "@/components/dashboard/GatewayCameraMonitor";
import { LiveVideoMonitor } from "@/components/dashboard/LiveVideoMonitor";
import { VideoAnalysisDialog } from "@/components/dashboard/VideoAnalysisDialog";
import { WorkspaceAccount, useWorkspaceToken } from "@/components/dashboard/WorkspaceAccount";
import { WorkspaceDialog } from "@/components/dashboard/WorkspaceDialog";
import { WorkspaceHeader } from "@/components/dashboard/WorkspaceHeader";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Card } from "@/components/ui/Card";
import { hazardStatusChanged } from "@/lib/notificationsData";
import type { VideoAnalysis } from "@/types";

export default function LiveFeedPage() {
  return <DemoBoundary demo={<DemoLiveFeed />}><LiveFeedPageContent /></DemoBoundary>;
}

function LiveFeedPageContent() {
  const token = useWorkspaceToken();
  const { tr } = useWorkspace();
  const [analysisFile, setAnalysisFile] = useState<File | null>(null);
  const [signIn, setSignIn] = useState(false);
  const [cameraRevision, setCameraRevision] = useState(0);
  const previousToken = useRef(token);

  useEffect(() => {
    if (previousToken.current) setAnalysisFile(null);
    if (token) setSignIn(false);
    previousToken.current = token;
  }, [token]);

  return (
    <div className="space-y-5">
      <WorkspaceHeader title={["Live Feed", "लाइव फ़ीड"]} description={[
        "Preview camera footage and review saved hazard detection results.",
        "कैमरा फ़ुटेज का पूर्वावलोकन करें और सहेजे गए खतरे के डिटेक्शन देखें।",
      ]} />
      <GatewayCameraMonitor key={token} onDetection={() => {
        setCameraRevision((value) => value + 1);
        window.dispatchEvent(new Event(hazardStatusChanged));
      }} />
      <LiveVideoMonitor onAnalyze={(file) => {
        setAnalysisFile(file);
        if (!token) setSignIn(true);
      }} />
      <FeedAnalysis key={token || "signed-out"} signedIn={Boolean(token)} file={analysisFile} cameraRevision={cameraRevision}
        onSignIn={() => setSignIn(true)} onCloseUpload={() => setAnalysisFile(null)} />
      {signIn && !token && (
        <WorkspaceDialog title={tr("Sign in", "साइन इन करें")} closeLabel={tr("Close", "बंद करें")}
          onClose={() => { setSignIn(false); setAnalysisFile(null); }}>
          <WorkspaceAccount />
        </WorkspaceDialog>
      )}
    </div>
  );
}

function FeedAnalysis({ signedIn, file, cameraRevision, onSignIn, onCloseUpload }: {
  signedIn: boolean;
  file: File | null;
  cameraRevision: number;
  onSignIn: () => void;
  onCloseUpload: () => void;
}) {
  const { tr, language } = useWorkspace();
  const [latest, setLatest] = useState<{ analysis: VideoAnalysis; filename: string }>();
  const [revision, setRevision] = useState(0);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const number = new Intl.NumberFormat(language === "hi" ? "hi-IN" : "en-IN");

  useEffect(() => {
    if (!revision) return;
    const frame = requestAnimationFrame(() => {
      resultHeading.current?.scrollIntoView({ block: "nearest" });
      resultHeading.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [revision]);

  return (
    <>
      <DetectionMetrics signedIn={signedIn} revision={revision + cameraRevision} onSignIn={onSignIn} />
      {latest && (
        <Card padding="none" className="space-y-4 p-4 sm:p-5">
          <div className="border-b border-border pb-3">
            <h2 ref={resultHeading} tabIndex={-1} className="text-lg font-semibold">{tr("Analysis results", "विश्लेषण के परिणाम")}</h2>
            <p className="mt-1 break-words text-sm text-text-secondary">{latest.filename}</p>
            <p role="status" className="mt-2 text-sm">
              {tr(
                "Frames analyzed: " + number.format(latest.analysis.frames_analyzed) + " · Detection frames saved: " + number.format(latest.analysis.detections.length) + " · Hazards saved: " + number.format(latest.analysis.hazards.length),
                "विश्लेषित फ़्रेम: " + number.format(latest.analysis.frames_analyzed) + " · सहेजे गए डिटेक्शन फ़्रेम: " + number.format(latest.analysis.detections.length) + " · सहेजे गए खतरे: " + number.format(latest.analysis.hazards.length),
              )}
            </p>
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="min-w-0 space-y-3">
              <h3 className="font-semibold">{tr("Detected hazards", "पहचाने गए खतरे")}</h3>
              {latest.analysis.hazards.length ? (
                <ul className="space-y-3">
                  {latest.analysis.hazards.map((hazard) => <li key={hazard.id} className="rounded-xl border border-border p-3">
                    <FeedHazardReport hazard={hazard} onChange={(updated) => setLatest((report) => report && {
                      ...report,
                      analysis: { ...report.analysis, hazards: report.analysis.hazards.map((row) => row.id === updated.id ? updated : row) },
                    })} />
                  </li>)}
                </ul>
              ) : <p className="text-sm text-text-secondary">{tr("No hazards were saved from this clip.", "इस वीडियो से कोई खतरा नहीं सहेजा गया।")}</p>}
            </section>
            <section className="min-w-0 space-y-3">
              <h3 className="font-semibold">{tr("Detection frames", "डिटेक्शन फ़्रेम")}</h3>
              <FeedDetectionFrames detections={latest.analysis.detections} />
            </section>
          </div>
        </Card>
      )}
      {signedIn && <DetectionHistory analysisRevision={revision + cameraRevision} />}
      {signedIn && file && (
        <VideoAnalysisDialog file={file} onClose={onCloseUpload} onAnalyzed={(analysis, filename) => {
          setLatest({ analysis, filename });
          setRevision((value) => value + 1);
          onCloseUpload();
          if (analysis.hazards.length) window.dispatchEvent(new Event(hazardStatusChanged));
        }} />
      )}
    </>
  );
}
