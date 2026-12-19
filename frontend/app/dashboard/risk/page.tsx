"use client";

import { DemoBoundary } from "@/components/dashboard/DemoWorkspace";
import { DemoRisk } from "@/components/dashboard/DemoVehicleViews";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SimulationControls } from "@/components/dashboard/SimulationControls";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { simulationErrorMessage, useSimulation } from "@/hooks/useSimulation";
import { apiClient } from "@/services/api";
import type { SavedRiskAssessment, SimulationRiskAssessment } from "@/types";

const levelVariants = { safe: "success", caution: "info", warning: "warning", danger: "danger" } as const;
const factorLabels = { speed: "Current speed", speed_violations: "Recent speed violations", hazard: "Nearby camera hazards", v2v: "Received V2V hazards" };
const alertLabels = { speeding: "Speeding", camera_hazard: "Camera hazard nearby", v2v_hazard: "V2V hazard received" };

function RiskHistory({ assessment }: { assessment: SavedRiskAssessment }) {
  const { id, vehicle_id, vehicle, nearby_camera_hazards, nearby_v2v_hazards } = assessment;
  const [history, setHistory] = useState<SavedRiskAssessment[]>();
  const [alerts, setAlerts] = useState<SavedRiskAssessment[]>([]);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [, setExpiryCheck] = useState(0);

  useEffect(() => {
    let current = true;
    Promise.all([
      apiClient.getRiskHistory(vehicle_id, { limit: 25 }),
      apiClient.getRiskHistory(vehicle_id, { limit: 15, alertsOnly: true }),
    ]).then(([readings, raisedAlerts]) => {
      if (!current) return;
      setHistory(readings);
      setAlerts(raisedAlerts);
      setError("");
    }).catch((failure) => {
      if (current) setError(simulationErrorMessage(failure));
    });
    return () => { current = false; };
  }, [id, vehicle_id, retryCount]);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setRetryCount((count) => count + 1), 3000);
    return () => clearTimeout(timer);
  }, [error, retryCount]);

  const now = Date.now();
  const applicableAlerts = alerts.filter(({ alert }) => {
    if (!alert || Date.parse(alert.expires_at) <= now) return false;
    if (alert.kind === "speeding") return vehicle.speed_kph > vehicle.advisory.recommended_speed_kph;
    const hazards = alert.kind === "v2v_hazard" ? nearby_v2v_hazards : nearby_camera_hazards;
    return hazards.some((hazard) => hazard.id === alert.hazard_id);
  });
  const live = applicableAlerts.find(({ alert }) => alert?.kind === "v2v_hazard")
    ?? applicableAlerts.find(({ alert }) => alert?.kind === "camera_hazard")
    ?? applicableAlerts[0];
  const liveExpiry = live?.alert?.expires_at;
  useEffect(() => {
    if (!liveExpiry) return;
    const timer = setTimeout(() => setExpiryCheck((count) => count + 1), Math.max(0, Date.parse(liveExpiry) - Date.now()));
    return () => clearTimeout(timer);
  }, [liveExpiry]);

  return (
    <div className="space-y-6">
      {live?.alert && (
        <div key={live.id} role="alert" className="rounded-xl border border-warning/30 bg-warning/10 p-4">
          <p className="font-semibold text-text-primary">{alertLabels[live.alert.kind]}</p>
          <p className="mt-1 text-body-sm text-text-secondary">{live.alert.message}</p>
        </div>
      )}
      {error && <p role="status" className="text-body-sm text-danger-light">{error}</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card variant="elevated" padding="lg">
          <CardHeader><CardTitle>Assessment History</CardTitle></CardHeader>
          <CardContent>
            {history?.length ? (
              <div className="max-h-80 overflow-auto">
                <table className="w-full text-left text-body-sm">
                  <thead className="text-text-muted">
                    <tr><th scope="col">Recorded</th><th scope="col">Score</th><th scope="col">Risk level</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {history.map((row) => (
                      <tr key={row.id}>
                        <td className="py-2 text-text-secondary">{new Date(row.created_at).toLocaleString()}</td>
                        <td className="font-mono text-text-primary">{row.risk_score.toFixed(1)}</td>
                        <td><Badge variant={levelVariants[row.overall_risk_level]} size="sm">{row.overall_risk_level}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-body-sm text-text-secondary">{history ? "No saved assessments." : "Loading assessments…"}</p>}
          </CardContent>
        </Card>
        <Card variant="elevated" padding="lg">
          <CardHeader><CardTitle>Driver Alert History</CardTitle></CardHeader>
          <CardContent>
            {alerts.length ? (
              <ul className="max-h-80 divide-y divide-border overflow-auto">
                {alerts.map(({ id: alertId, alert, created_at, risk_score }) => alert && (
                  <li key={alertId} className="py-3">
                    <p className="font-medium text-text-primary">{alertLabels[alert.kind]}</p>
                    <p className="text-body-sm text-text-secondary">{alert.message}</p>
                    <p className="mt-1 text-caption text-text-muted">{new Date(created_at).toLocaleString()} · Risk {risk_score.toFixed(1)}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-body-sm text-text-secondary">{history ? "No saved driver alerts." : "Loading driver alerts…"}</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function RiskBreakdown({ assessment }: { assessment: SimulationRiskAssessment }) {
  const { vehicle, overall_risk_level: level } = assessment;
  return (
    <Card variant="elevated" padding="lg">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>{vehicle.label} Risk Breakdown</CardTitle>
            <p className="mt-1 text-body-sm text-text-secondary">
              Telemetry at {new Date(vehicle.timestamp).toLocaleTimeString()} ┬╖ Assessed at {new Date(assessment.assessed_at).toLocaleTimeString()}
            </p>
          </div>
          <div className="text-right">
            <Badge variant={levelVariants[level]} size="sm" dot>{level}</Badge>
            <p className="mt-1 font-mono text-display-sm font-bold text-text-primary" aria-label="Risk score">
              {assessment.risk_score.toFixed(1)} <span className="text-body-sm text-text-muted">/ 100</span>
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {assessment.factors.map((factor) => (
            <div key={factor.category} className="rounded-xl bg-background-elevated p-4">
              <dt className="font-medium text-text-primary">{factorLabels[factor.category]}</dt>
              <dd className="mt-1 font-mono text-body-lg font-bold text-text-primary">
                {(factor.score * factor.weight).toFixed(1)} / {Math.round(factor.weight * 100)} points
              </dd>
              <dd className="mt-1 text-body-sm text-text-secondary">{factor.description}</dd>
            </div>
          ))}
        </dl>
        {assessment.risk_score === 100 && assessment.factors.reduce((sum, factor) => sum + factor.score * factor.weight, 0) > 100 && (
          <p className="mt-2 text-caption text-text-muted">The total risk score is capped at 100.</p>
        )}
        {assessment.recommended_actions.length > 0 && (
          <ul className="mt-4 list-disc space-y-1 pl-5 text-body-sm text-text-secondary">
            {assessment.recommended_actions.map((action) => <li key={action}>{action}</li>)}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export default function RiskAssessment() {
  return <DemoBoundary demo={<DemoRisk />}><RiskAssessmentContent /></DemoBoundary>;
}

function RiskAssessmentContent() {
  const simulation = useSimulation(true);
  const { assessments } = simulation;
  const [vehicleId, setVehicleId] = useState("");
  const assessment = assessments.find((item) => item.vehicle_id === vehicleId) ?? assessments[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-display-md font-bold text-text-primary">Risk Assessment</h1>
        <p className="mt-1 text-body-lg text-text-secondary">
          Risk scores from simulated speed, saved violations, camera hazards, and received V2V messages.
        </p>
      </div>
      <SimulationControls simulation={simulation} />
      {simulation.signedIn && !assessment && !simulation.feedError && (
        <p role="status" className="text-body-sm text-text-secondary">
          {simulation.status ? "Start the simulation to generate a risk assessment." : "Loading risk assessmentsΓÇª"}
        </p>
      )}
      {simulation.signedIn && assessment && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-3 text-body-sm text-text-secondary">
              Vehicle
              <select
                className="rounded-xl border border-border bg-background-elevated px-3 py-2 text-text-primary"
                value={assessment.vehicle_id}
                onChange={(event) => setVehicleId(event.target.value)}
              >
                {assessments.map(({ vehicle, risk_score }) => (
                  <option key={vehicle.vehicle_id} value={vehicle.vehicle_id}>{vehicle.label} ┬╖ {risk_score.toFixed(1)}</option>
                ))}
              </select>
            </label>
            <p role="status" className="text-body-sm text-text-secondary">
              {simulation.feedError ? "Showing last received assessment"
                : simulation.status?.running ? "Live simulated telemetry" : "Simulation stopped ┬╖ using last saved telemetry"}
            </p>
          </div>
          <RiskBreakdown assessment={assessment} />
          <RiskHistory key={assessment.vehicle_id} assessment={assessment} />
          <Card variant="elevated" padding="lg">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Received V2V Hazards</CardTitle>
                <Link href="/dashboard/v2v" className="text-body-sm font-medium text-primary-light">Open V2V Communication</Link>
              </div>
            </CardHeader>
            <CardContent>
              {assessment.nearby_v2v_hazards.length ? (
                <ul className="divide-y divide-border">
                  {assessment.nearby_v2v_hazards.map((hazard) => (
                    <li className="flex flex-wrap items-center justify-between gap-2 py-3" key={hazard.id}>
                      <div>
                        <p className="text-body-sm text-text-primary">{hazard.description}</p>
                        <p className="text-caption text-text-muted">
                          From {hazard.sender_label} · {hazard.hazard_id} · {hazard.distance_m} m
                        </p>
                      </div>
                      <Badge variant={hazard.severity === "critical" ? "danger" : "warning"} size="sm">{hazard.severity}</Badge>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-body-sm text-text-secondary">No active V2V hazards for this vehicle.</p>}
            </CardContent>
          </Card>
          <Card variant="elevated" padding="lg">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Camera Hazards Within {assessment.camera_hazard_radius_m} m</CardTitle>
                <Link href="/dashboard/map" className="text-body-sm font-medium text-primary-light">Open Live Map</Link>
              </div>
            </CardHeader>
            <CardContent>
              {assessment.nearby_camera_hazards.length ? (
                <ul className="divide-y divide-border">
                  {assessment.nearby_camera_hazards.map((hazard) => (
                    <li key={hazard.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div>
                        <p className="text-body-sm text-text-primary">{hazard.description}</p>
                        <p className="text-caption text-text-muted">{hazard.hazard_id} ┬╖ {hazard.distance_m} m</p>
                      </div>
                      <Badge variant={hazard.severity === "critical" ? "danger" : "warning"} size="sm">
                        {hazard.severity} ┬╖ {hazard.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body-sm text-text-secondary">No open camera hazards within range.</p>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
