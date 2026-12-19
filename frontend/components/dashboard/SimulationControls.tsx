"use client";

import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { useSimulation } from "@/hooks/useSimulation";

export function SimulationControls({ simulation, startLabel = "Start simulation" }: {
  simulation: ReturnType<typeof useSimulation>;
  startLabel?: string;
}) {
  const [createAccount, setCreateAccount] = useState(false);
  const { sessionReady, signedIn, status, pending, feedError, actionError } = simulation;

  if (!sessionReady) return null;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void simulation.signIn(String(form.get("email")), String(form.get("password")), createAccount);
  }

  return (
    <Card variant="outlined" padding="md">
      {signedIn ? (
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="primary">Simulated telemetry</Badge>
          <Button disabled={pending || !status} onClick={simulation.toggle}>
            {status?.running ? "Stop simulation" : startLabel}
          </Button>
          <Button variant="outline" disabled={pending} onClick={simulation.reload}>Reload simulation</Button>
          <Button variant="ghost" disabled={pending} onClick={simulation.signOut}>Sign out</Button>
        </div>
      ) : (
        <form method="post" className="flex flex-wrap items-end gap-3" onSubmit={onSubmit}>
          <label className="flex flex-col gap-1 text-body-sm">Email
            <input name="email" type="email" autoComplete="username" required className="rounded border border-border bg-background p-2" />
          </label>
          <label className="flex flex-col gap-1 text-body-sm">Password
            <input name="password" type="password" autoComplete={createAccount ? "new-password" : "current-password"}
              minLength={createAccount ? 8 : undefined} required className="rounded border border-border bg-background p-2" />
          </label>
          <Button type="submit" disabled={pending}>{createAccount ? "Create driver account" : "Sign in"}</Button>
          <Button type="button" variant="ghost" onClick={() => setCreateAccount(!createAccount)}>
            {createAccount ? "Use existing account" : "Create an account"}
          </Button>
        </form>
      )}
      {(actionError || feedError) && <p role="alert" className="mt-2 text-danger-light">{actionError || feedError}</p>}
    </Card>
  );
}
