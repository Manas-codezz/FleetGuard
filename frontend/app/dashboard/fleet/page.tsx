"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronRight, Package, Plus, Radio, Route, Search, Settings, Truck } from "lucide-react";
import { AddTruckDialog, TruckDetailsDialog } from "@/components/dashboard/FleetTruckDialogs";
import { WorkspaceAccount, useWorkspaceToken } from "@/components/dashboard/WorkspaceAccount";
import { publicDemo } from "@/lib/publicDemo";
import { DemoBanner, useDemoWorkspace } from "@/components/dashboard/DemoWorkspace";
import { WorkspaceDialog } from "@/components/dashboard/WorkspaceDialog";
import { WorkspaceHeader } from "@/components/dashboard/WorkspaceHeader";
import { WorkspaceStat } from "@/components/dashboard/WorkspaceStat";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { readRegisteredTrucks, registrationKey, registryTruck, truckStatusLabels, type RegistryTruck, type TruckStatus } from "@/lib/fleetRegistry";
import { demoTrucks } from "@/lib/demoFleet";
import { cn } from "@/lib/utils";
import type { VehicleRecord } from "@/types";

const field = "min-h-11 rounded-xl border border-border bg-background px-3 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary";
const truckColumns = "lg:grid-cols-[1.55fr_1.55fr_.7fr_1fr_44px]";
const statusTones: Partial<Record<TruckStatus, string>> = {
  on_route: "bg-emerald-500/10 fleet-good",
  maintenance: "bg-amber-500/10 fleet-warn",
  emergency: "bg-rose-500/10 fleet-danger",
};
const registryFilters: TruckStatus[] = ["on_route", "at_depot", "maintenance"];

type FleetLoad = RegistryTruck[] | "loading" | "error";

export default function FleetRegistryPage() {
  const token = useWorkspaceToken();
  return <FleetRegistry key={token || "signed-out"} signedIn={Boolean(token)} />;
}

function FleetRegistry({ signedIn }: { signedIn: boolean }) {
  const { tr, language } = useWorkspace();
  const { snapshot, selectTruck } = useDemoWorkspace();
  const [fleet, setFleet] = useState<FleetLoad>("loading");
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TruckStatus | "all">("all");
  const [dialog, setDialog] = useState<RegistryTruck | "add" | "account" | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    setFleet("loading");
    void readRegisteredTrucks(controller.signal).then(
      (records) => { if (!controller.signal.aborted) setFleet(records); },
      () => { if (!controller.signal.aborted) setFleet("error"); },
    );
    return () => controller.abort();
  }, [signedIn, revision]);

  const trucks = !signedIn ? demoTrucks : Array.isArray(fleet) ? fleet : [];
  const loaded = !signedIn || Array.isArray(fleet);
  const demoTruck = dialog && typeof dialog === "object" ? demoTrucks.find(({ id }) => id === dialog.id) : undefined;
  const text = query.trim().toLocaleLowerCase();
  const registration = registrationKey(query);
  const visible = trucks.filter((truck) => (
    (filter === "all" || truck.status === filter) &&
    (!text || [truck.registration, truck.model, truck.driver, truck.corridor?.name, truck.corridor?.code]
      .join(" ").toLocaleLowerCase().includes(text) ||
      (registration && registrationKey(truck.registration).includes(registration)))
  ));
  const filterOptions = [...registryFilters, ...(["active", "inactive", "emergency"] as const)
    .filter((status) => trucks.some((truck) => truck.status === status))];
  const payload = trucks.reduce((total, truck) => total + (truck.capacity ?? 0), 0);
  const missingPayload = trucks.some(({ capacity }) => capacity === null);
  const format = new Intl.NumberFormat(language === "hi" ? "hi-IN" : "en-IN", { maximumFractionDigits: 1 });

  function updateTruck(record: VehicleRecord) {
    const truck = registryTruck(record);
    setFleet((previous) => [truck, ...(Array.isArray(previous) ? previous.filter(({ id }) => id !== truck.id) : [])]);
  }

  return (
    <div className="fleet-registry space-y-5">
      <WorkspaceHeader title={["Fleet Registry", "वाहन रजिस्टर"]} description={[
        "View the trucks you own, their payload capacities and current assignments.",
        "अपने ट्रक, उनकी भार क्षमता और निर्धारित मार्ग देखें।",
      ]} />
      {!signedIn && <DemoBanner />}
      <section className="fleet-hero relative overflow-hidden rounded-2xl border border-primary/25 px-5 py-6 sm:p-7">
        <Image src="/fleet-truck.svg" alt="" aria-hidden width={410} height={195} priority
          className="pointer-events-none absolute bottom-0 right-0 hidden h-full w-[45%] object-contain object-right md:block" />
        <div className="relative max-w-[54ch] md:max-w-[55%]">
          <Badge className="gap-1.5 border-transparent bg-primary/10 text-xs font-semibold">
            <Radio size={12} aria-hidden />{tr("Fleet at a glance", "बेड़े की एक झलक")}
          </Badge>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-[1.75rem]">
            {tr("Your truck fleet", "आपका ट्रक बेड़ा")}
          </h2>
          <p className="mt-1.5 text-sm text-text-secondary">
            {tr("Registrations, load capacities and route assignments across Madhya Pradesh.", "मध्य प्रदेश में पंजीकरण, भार क्षमता और मार्ग की जानकारी।")}
          </p>
          <Button type="button" className="mt-4 min-h-11 rounded-xl px-3.5 text-sm" disabled={signedIn && !loaded}
            iconLeft={<Plus size={17} aria-hidden />} onClick={() => { setMessage(""); setDialog(signedIn ? "add" : "account"); }}>
            {tr("Add truck", "ट्रक जोड़ें")}
          </Button>
        </div>
      </section>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <WorkspaceStat title={tr("Total trucks", "कुल ट्रक")} value={loaded ? format.format(trucks.length) : "—"}
          note={tr("Registered vehicles", "पंजीकृत वाहन")} icon={Truck} />
        <WorkspaceStat title={tr("On route", "मार्ग पर")} value={loaded ? format.format(trucks.filter(({ status }) => status === "on_route").length) : "—"}
          note={tr("Traveling on monitored roads", "निगरानी वाले मार्गों पर")} icon={Route} color="fleet-good" />
        <WorkspaceStat title={tr("Total payload", "कुल भार क्षमता")} value={loaded && (payload > 0 || !missingPayload) ? <>{format.format(payload)} <small className="text-base text-text-secondary">t</small></> : "—"}
          note={missingPayload ? tr("Known rated capacity", "ज्ञात भार क्षमता") : tr("Combined rated capacity", "संयुक्त भार क्षमता")} icon={Package} />
        <WorkspaceStat title={tr("In maintenance", "रखरखाव में")} value={loaded ? format.format(trucks.filter(({ status }) => status === "maintenance").length) : "—"}
          note={tr("Unavailable for dispatch", "प्रेषण के लिए उपलब्ध नहीं")} icon={Settings} color="fleet-warn" />
      </div>

      <Card padding="none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">{tr("Registered trucks", "पंजीकृत ट्रक")}</h2>
              {!signedIn && <Badge variant="warning">{tr("Demo data", "डेमो डेटा")}</Badge>}
            </div>
            {loaded && <p className="text-sm text-text-secondary">{format.format(visible.length)} / {format.format(trucks.length)} {tr("vehicles", "वाहन")}</p>}
          </div>
          <div className="flex w-full flex-wrap gap-2 lg:w-auto">
            <label className="relative min-w-0 flex-1 lg:w-52">
              <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-3.5 text-text-secondary" />
              <input className={cn(field, "w-full pl-9")} type="search" disabled={!loaded}
                placeholder={tr("Search trucks…", "ट्रक खोजें…")} aria-label={tr("Search trucks", "ट्रक खोजें")}
                value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <select className={cn(field, "w-auto max-w-full")} disabled={!loaded} aria-label={tr("Filter by status", "स्थिति से फ़िल्टर करें")}
              value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}>
              <option value="all">{tr("All statuses", "सभी स्थितियाँ")}</option>
              {filterOptions.map((status) => <option key={status} value={status}>{tr(...truckStatusLabels[status])}</option>)}
            </select>
          </div>
        </div>
        {message && <p role="status" className="border-b border-border px-5 py-3 text-sm fleet-good">{message}</p>}
        {!signedIn && (
          <div className="space-y-3 p-5">
            <p className="text-sm text-text-secondary">{publicDemo
              ? tr("These registrations and drivers are fictional.", "ये पंजीकरण और चालक काल्पनिक हैं।")
              : tr("These registrations and drivers are fictional. Sign in to manage your own fleet.", "ये पंजीकरण और चालक काल्पनिक हैं। अपना बेड़ा प्रबंधित करने के लिए साइन इन करें।")}</p>
            {!publicDemo && <Button type="button" variant="secondary" onClick={() => setDialog("account")}>{tr("Sign in", "साइन इन करें")}</Button>}
          </div>
        )}
        {signedIn && fleet === "loading" && <p role="status" className="p-5 text-sm text-text-secondary">{tr("Loading trucks…", "ट्रक लोड हो रहे हैं…")}</p>}
        {signedIn && fleet === "error" && (
          <div className="space-y-3 p-5">
            <p role="alert" className="text-sm">{tr("Could not load your trucks.", "आपके ट्रक लोड नहीं हो सके।")}</p>
            <Button type="button" variant="secondary" onClick={() => setRevision((value) => value + 1)}>{tr("Retry", "फिर कोशिश करें")}</Button>
          </div>
        )}
        {loaded && (
          <>
            <div className={cn("hidden gap-3 border-b border-border bg-background-elevated/40 px-5 py-3 text-sm font-medium text-text-secondary lg:grid", truckColumns)}>
              <span>{tr("Truck / registration", "ट्रक / पंजीकरण")}</span>
              <span>{tr("Assigned corridor", "निर्धारित मार्ग")}</span>
              <span>{tr("Payload", "भार")}</span>
              <span>{tr("Status", "स्थिति")}</span>
              <span className="sr-only">{tr("Details", "विवरण")}</span>
            </div>
            {visible.length === 0 && <p className="p-5 text-sm text-text-secondary">{trucks.length
              ? tr("No trucks match these filters.", "इस फ़िल्टर से कोई ट्रक नहीं मिला।")
              : tr("No trucks have been registered yet.", "अभी कोई ट्रक पंजीकृत नहीं है।")}</p>}
            {visible.length > 0 && (
              <ul className="divide-y divide-border">
                {visible.map((truck) => (
                  <li key={truck.id} className={cn("grid items-center gap-3 p-4 text-sm sm:px-5", truckColumns)}>
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary-light"><Truck size={19} aria-hidden /></span>
                      <div className="min-w-0 break-words">
                        <p className="font-semibold">{truck.registration}</p>
                        <p className="text-text-secondary">{truck.model || tr("Model unavailable", "मॉडल उपलब्ध नहीं है")}</p>
                      </div>
                    </div>
                    <div className="min-w-0 break-words">
                      <p>{truck.corridor?.name || tr("Unassigned corridor", "मार्ग निर्धारित नहीं है")}</p>
                      <p className="text-text-secondary">{truck.corridor && truck.corridor.code + " · "}{truck.driver || tr("Unassigned driver", "चालक निर्धारित नहीं है")}</p>
                    </div>
                    <div className="font-medium">{truck.capacity === null ? "—" : format.format(truck.capacity) + " t"}</div>
                    <Badge className={cn("w-fit gap-1.5 border-transparent text-xs font-semibold", statusTones[truck.status] || "bg-background-elevated text-text-secondary")}>
                      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />{tr(...truckStatusLabels[truck.status])}
                    </Badge>
                    <Button type="button" variant="secondary" className="h-11 w-11 rounded-xl p-0"
                      aria-label={tr("View truck", "ट्रक देखें") + " " + truck.registration}
                      title={tr("Truck details", "ट्रक का विवरण")} onClick={() => { if (!signedIn) selectTruck(truck.id); setDialog(truck); }}>
                      <ChevronRight size={17} aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Card>
      {dialog === "account" && (
        <WorkspaceDialog title={tr("Sign in", "साइन इन करें")} closeLabel={tr("Close", "बंद करें")} onClose={() => setDialog(null)}><WorkspaceAccount /></WorkspaceDialog>
      )}
      {dialog === "add" && (
        <AddTruckDialog trucks={Array.isArray(fleet) ? fleet : []} onClose={() => setDialog(null)} onRegistered={updateTruck} onSaved={(record) => {
          updateTruck(record);
          setFilter("all");
          setQuery("");
          setDialog(null);
          setMessage(tr("Truck added to the fleet.", "ट्रक बेड़े में जोड़ दिया गया।"));
        }} />
      )}
      {demoTruck && (
        <WorkspaceDialog title={demoTruck.registration + " · " + tr("Demo truck", "डेमो ट्रक")}
          closeLabel={tr("Close", "बंद करें")} onClose={() => setDialog(null)}>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-4 text-sm">
            {[
              [tr("Model", "मॉडल"), demoTruck.model],
              [tr("Driver", "चालक"), demoTruck.driver],
              [tr("Driver email", "चालक का ईमेल"), demoTruck.driverEmail],
              [tr("Home depot", "मूल डिपो"), demoTruck.depot],
              [tr("Permit", "परमिट"), demoTruck.permit],
              [tr("Next service", "अगली सर्विस"), demoTruck.nextService],
              [tr("Assigned corridor", "निर्धारित मार्ग"), demoTruck.corridor?.name],
              [tr("Payload", "भार"), demoTruck.capacity + " t"],
              [tr("Status", "स्थिति"), tr(...truckStatusLabels[demoTruck.status])],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0"><dt className="text-text-secondary">{label}</dt><dd className="break-words">{value}</dd></div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-text-secondary">
            {tr("Simulated speed", "सिमुलेटेड गति")} · {snapshot.readings.find(({ truck }) => truck.id === demoTruck.id)?.speed} km/h
          </p>
        </WorkspaceDialog>
      )}
      {!demoTruck && dialog && typeof dialog === "object" && <TruckDetailsDialog truck={dialog} onClose={() => setDialog(null)} />}
    </div>
  );
}

