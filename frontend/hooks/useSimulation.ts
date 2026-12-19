"use client";

import { useEffect, useState } from "react";
import { apiClient, getSessionToken, subscribeToSession } from "@/services/api";
import type { SavedRiskAssessment, SimulationMapVehicle, SimulationStatusResponse } from "@/types";

export function simulationErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "apiError" in error) {
    const message = (error.apiError as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "Request failed. Check that the backend is running.";
}

export function useSimulation(includeRisk = false, scenario?: "v2v_pair") {
  const [sessionReady, setSessionReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [status, setStatus] = useState<SimulationStatusResponse | null>(null);
  const [vehicles, setVehicles] = useState<SimulationMapVehicle[]>([]);
  const [assessments, setAssessments] = useState<SavedRiskAssessment[]>([]);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState("");
  const [feedError, setFeedError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    function syncSession() {
      setSignedIn(Boolean(getSessionToken()));
      setStatus(null);
      setVehicles([]);
      setAssessments([]);
      setRevision((current) => current + 1);
    }
    syncSession();
    setSessionReady(true);
    return subscribeToSession(syncSession);
  }, []);

  useEffect(() => {
    if (!signedIn || pending) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let lastStatus: SimulationStatusResponse | undefined;

    async function poll() {
      try {
        if (lastStatus?.running) await apiClient.advanceSimulation();
        const nextStatusRequest = apiClient.getSimulationStatus();
        const feedRequest = includeRisk
          ? apiClient.refreshSimulationRisk().then((risk) => ({ risk, snapshot: risk.map(({ vehicle }) => vehicle) }))
          : apiClient.getSimulationSnapshot().then((snapshot) => ({ risk: [], snapshot }));
        const [nextStatus, { risk, snapshot }] = await Promise.all([nextStatusRequest, feedRequest]);
        if (cancelled) return;
        lastStatus = nextStatus;
        setStatus(nextStatus);
        setVehicles(snapshot);
        setAssessments(risk);
        setFeedError("");
      } catch (failure) {
        if (cancelled) return;
        if (!localStorage.getItem("auth_token")) {
          setSignedIn(false);
          setStatus(null);
          setVehicles([]);
          setAssessments([]);
          setActionError("");
          setFeedError("Your session expired. Sign in to resume the simulation.");
          return;
        }
        setFeedError(simulationErrorMessage(failure));
      }
      const interval = lastStatus?.running ? lastStatus.config.update_interval_ms : 2000;
      timer = setTimeout(poll, interval);
    }

    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [signedIn, pending, revision, includeRisk]);

  async function signIn(email: string, password: string, createAccount: boolean) {
    setPending(true);
    setActionError("");
    setFeedError("");
    try {
      if (createAccount) await apiClient.registerDriver(email, password);
      await apiClient.signIn(email, password);
      setSignedIn(true);
    } catch (failure) {
      setActionError(simulationErrorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  function signOut() {
    apiClient.setAuthToken(null);
    setSignedIn(false);
    setStatus(null);
    setVehicles([]);
    setAssessments([]);
    setActionError("");
    setFeedError("");
  }

  async function toggle() {
    if (!status) return;
    setPending(true);
    setActionError("");
    try {
      setStatus(status.running ? await apiClient.stopSimulation() : await apiClient.startSimulation(scenario));
    } catch (failure) {
      setActionError(simulationErrorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  function reload() {
    setActionError("");
    setRevision((current) => current + 1);
  }

  return {
    sessionReady, signedIn, status, vehicles, assessments, pending, feedError, actionError,
    signIn, signOut, toggle, reload,
  };
}
