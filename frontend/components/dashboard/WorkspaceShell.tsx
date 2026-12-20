"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  Bell, TrendingUp, ChevronLeft, ChevronRight, CircleHelp, Globe,
  MapPinned, MessageSquare, Moon, Settings, Sparkles, Sun, Truck, UserRound, Video, Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { BrandMark } from "@/components/layout/BrandMark";
import { WorkspaceAccount, useWorkspaceToken } from "@/components/dashboard/WorkspaceAccount";
import { DemoWorkspace } from "@/components/dashboard/DemoWorkspace";
import { WorkspaceDialog } from "@/components/dashboard/WorkspaceDialog";
import { WorkspaceLink } from "@/components/dashboard/WorkspaceLink";
import { useWorkspace, WorkspacePreferences } from "@/components/dashboard/workspacePreferences";
import type { WorkspaceAppearance } from "@/types/workspacePreferences";
import { cn } from "@/lib/utils";
import { publicDemo } from "@/lib/publicDemo";
import { hazardStatusChanged } from "@/lib/notificationsData";
import { apiClient } from "@/services/api";

const groups = [
  {
    title: ["Fleet management", "बेड़ा प्रबंधन"],
    items: [
      { path: "/dashboard/fleet", name: ["Fleet Registry", "वाहन रजिस्टर"], icon: Truck, help: ["Review your registered trucks and their assignments.", "पंजीकृत ट्रक और उनके निर्धारित मार्ग देखें।"] },
      { path: "/dashboard", name: ["Dashboard", "डैशबोर्ड"], icon: TrendingUp, help: ["Review fleet activity and open the detailed operations tools.", "बेड़े की गतिविधि और संचालन उपकरण देखें।"] },
    ],
  },
  {
    title: ["Safety & operations", "सुरक्षा और संचालन"],
    items: [
      { path: "/dashboard/notifications", name: ["Notifications", "सूचनाएँ"], icon: Bell, help: ["Review road hazards and speed advisories.", "सड़क के खतरे और गति संबंधी सूचनाएँ देखें।"] },
      { path: "/dashboard/hazards", name: ["Live Feed", "लाइव फ़ीड"], icon: Video, help: ["Select a vehicle and upload a clip to review detections.", "डिटेक्शन देखने के लिए वाहन चुनें और वीडियो अपलोड करें।"] },
      { path: "/dashboard/map", name: ["Live Map", "लाइव मानचित्र"], icon: MapPinned, help: ["Explore the map to find monitored roads, trucks, and hazards.", "निगरानी वाले मार्गों, ट्रकों और खतरों को मानचित्र पर देखें।"] },
      { path: "/dashboard/v2v", name: ["Driver Messages", "चालक संदेश"], icon: MessageSquare, help: ["Review V2V history and share hazards with eligible nearby vehicles.", "V2V इतिहास देखें और पास के पात्र वाहनों को खतरे की सूचना भेजें।"] },
    ],
  },
  {
    title: ["Workspace", "कार्यक्षेत्र"],
    items: [
      { path: "/dashboard/profile", name: ["Profile", "प्रोफ़ाइल"], icon: UserRound, help: ["Review your account and manage your session.", "अपना खाता देखें और सत्र प्रबंधित करें।"] },
      { path: "/dashboard/settings", name: ["Settings", "सेटिंग्स"], icon: Settings, help: ["Choose the language and appearance of your workspace.", "अपने कार्यक्षेत्र की भाषा और थीम चुनें।"] },
    ],
  },
] as const;

const tools = [
  ["/dashboard/speed", "Speed Intelligence", "गति विश्लेषण"],
  ["/dashboard/risk", "Risk Assessment", "जोखिम आकलन"],
  ["/dashboard/hotspots", "Hotspots", "हॉटस्पॉट"],
  ["/dashboard/analytics", "Analytics", "विश्लेषण"],
  ["/dashboard/authority", "Authority Dashboard", "प्राधिकरण डैशबोर्ड"],
  ["/dashboard/infrastructure", "Infrastructure Reports", "बुनियादी ढाँचे की रिपोर्ट"],
] as const;

const helpControl = "min-h-11 rounded-[20px] border border-border bg-transparent px-3.5 py-0 text-sm text-text-primary hover:bg-background-elevated";

export function WorkspaceShell({ children }: { children: ReactNode }) {
  return <WorkspacePreferences><DemoWorkspace><WorkspaceChrome>{children}</WorkspaceChrome></DemoWorkspace></WorkspacePreferences>;
}

function WorkspaceChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname().replace(/\/$/, "");
  const previousPath = useRef(pathname);
  const main = useRef<HTMLElement>(null);
  const { theme, language, save, saving, state, tr } = useWorkspace();
  const [appearanceFailed, setAppearanceFailed] = useState(false);
  const token = useWorkspaceToken();
  const [collapsed, setCollapsed] = useState(false);
  const [dialog, setDialog] = useState<"help" | "account" | "tools" | null>(null);
  const [helpAnswer, setHelpAnswer] = useState<"page" | "live">();
  const [notifications, setNotifications] = useState(0);
  const railLabel = collapsed ? "hidden" : "hidden md:flex";
  const row = cn(
    "workspace-nav-row relative flex min-h-11 w-full items-center justify-center gap-3 rounded-xl border border-transparent text-sm font-medium",
    !collapsed && "md:justify-start md:px-2.5",
  );
  const active = groups.flatMap(({ items }) => [...items]).find(({ path }) => pathname === path);
  const pageHelp = active?.help ?? ["Use the sidebar to return to a workspace screen.", "कार्यक्षेत्र पर लौटने के लिए साइडबार का उपयोग करें।"];

  useEffect(() => {
    if (pathname === previousPath.current) return;
    previousPath.current = pathname;
    const heading = main.current?.querySelector("h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }, [pathname]);

  useEffect(() => {
    let current = true;
    let timer: ReturnType<typeof setTimeout>;
    let request: AbortController | undefined;
    setNotifications(0);
    if (!token) return;

    async function updateCount() {
      clearTimeout(timer);
      request?.abort();
      const controller = new AbortController();
      request = controller;
      try {
        const hazards = await apiClient.getHazards({ pageSize: 1, openOnly: true, signal: controller.signal });
        if (current && !controller.signal.aborted) setNotifications(hazards.total);
      } catch {
        // The alerts view owns its request errors and retry action.
      }
      if (current && !controller.signal.aborted) timer = setTimeout(updateCount, 30_000);
    }

    void updateCount();
    window.addEventListener(hazardStatusChanged, updateCount);
    return () => {
      current = false;
      request?.abort();
      clearTimeout(timer);
      window.removeEventListener(hazardStatusChanged, updateCount);
    };
  }, [token, pathname]);

  const accountLabel = token ? tr("Account", "खाता") : tr("Sign in", "साइन इन करें");
  const collapseLabel = collapsed ? tr("Expand sidebar", "साइडबार फैलाएँ") : tr("Collapse sidebar", "साइडबार छोटा करें");
  async function quickSave(changes: Partial<WorkspaceAppearance>) {
    setAppearanceFailed(false);
    setAppearanceFailed(!await save(changes));
  }
  const controls = [
    { Icon: Globe, label: language === "en" ? "English / हिन्दी" : "हिन्दी / English", title: tr("Switch language", "भाषा बदलें"), action: () => void quickSave({ language: language === "en" ? "hi" : "en" }) },
    { Icon: theme === "dark" ? Sun : Moon, label: theme === "dark" ? tr("Light theme", "हल्की थीम") : tr("Dark theme", "गहरी थीम"), title: tr("Switch theme", "थीम बदलें"), action: () => void quickSave({ theme: theme === "dark" ? "light" : "dark" }) },
    { Icon: collapsed ? ChevronRight : ChevronLeft, label: collapseLabel, title: collapseLabel, action: () => setCollapsed(!collapsed) },
  ];

  return (
    <>
      <a href="#workspace-content" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-background-card focus:p-2">
        {tr("Skip to content", "मुख्य सामग्री पर जाएँ")}
      </a>
      <aside className={cn("workspace-sidebar sticky top-0 z-20 flex h-dvh w-16 shrink-0 flex-col border-r border-border", collapsed ? "md:w-[72px]" : "md:w-60")}>
        <WorkspaceLink href="/dashboard" aria-label="Fleet Guard dashboard" className="workspace-brand flex min-h-[88px] shrink-0 items-center gap-3 px-2 md:px-3">
          <BrandMark className={cn("mx-auto h-10 w-10 shrink-0", !collapsed && "md:mx-0")} />
          <span className={cn("min-w-0 flex-col", railLabel)}>
            <span className="font-semibold tracking-tight">Fleet Guard</span>
            <span className="text-sm text-text-secondary">{tr("Operations console", "संचालन कंसोल")}</span>
          </span>
        </WorkspaceLink>
        <nav aria-label={tr("Main navigation", "मुख्य नेविगेशन")} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-2.5 pb-3 md:px-3">
          {groups.map(({ title, items }) => (
            <div key={title[0]} className="space-y-1">
              <p className={cn("px-2.5 pb-1 text-xs font-semibold uppercase tracking-widest text-primary-light", railLabel)}>{tr(title[0], title[1])}</p>
              {items.filter(({ path }) => !publicDemo || path !== "/dashboard/profile").map(({ path, name, icon: Icon }) => (
                <WorkspaceLink key={path} href={path} title={tr(name[0], name[1])} aria-label={tr(name[0], name[1])}
                  aria-current={pathname === path ? "page" : undefined} className={row}>
                  <Icon size={18} className="shrink-0" aria-hidden />
                  <span className={railLabel}>{tr(name[0], name[1])}</span>
                  {path === "/dashboard/notifications" && notifications > 0 && (
                    <span className={cn("workspace-count absolute right-0.5 top-0.5 rounded-full px-1 text-xs leading-4 text-white", !collapsed && "md:static md:ml-auto md:px-1.5")}>
                      {notifications}
                    </span>
                  )}
                </WorkspaceLink>
              ))}
            </div>
          ))}
          <div className="space-y-1 border-t border-border pt-3">
            {!publicDemo && <button type="button" className={row} aria-haspopup="dialog" aria-label={accountLabel} title={accountLabel} onClick={() => setDialog("account")}>
              <UserRound size={18} className="shrink-0" aria-hidden /><span className={railLabel}>{accountLabel}</span>
            </button>}
            <button type="button" className={row} aria-haspopup="dialog" aria-label={tr("Operations tools", "संचालन उपकरण")} title={tr("Operations tools", "संचालन उपकरण")} onClick={() => setDialog("tools")}>
              <Wrench size={18} className="shrink-0" aria-hidden /><span className={railLabel}>{tr("Operations tools", "संचालन उपकरण")}</span>
            </button>
          </div>
        </nav>
        <div className="shrink-0 space-y-1 border-t border-border px-2.5 py-2 md:px-3">
          {controls.map(({ Icon, label, title, action }, index) => (
            <button key={index} type="button" className={cn(row, index === 2 && "hidden md:flex")} aria-label={title} title={title}
              aria-expanded={index === 2 ? !collapsed : undefined} disabled={index < 2 && (saving || state !== "ready")} onClick={action}>
              <Icon size={18} className="shrink-0" aria-hidden /><span className={railLabel}>{label}</span>
            </button>
          ))}
        </div>
      </aside>
      <main ref={main} id="workspace-content" tabIndex={-1} className="mx-auto min-w-0 max-w-[1480px] flex-1 px-3 pb-24 pt-6 sm:px-6 sm:pt-8 lg:px-8">
        {appearanceFailed && <p role="alert" className="mb-3 text-sm text-danger-light">{tr("Could not save the appearance change.", "थीम या भाषा का बदलाव सहेजा नहीं गया।")}</p>}
        {children}
      </main>
      <div className="group fixed bottom-4 right-4 z-30 sm:bottom-6 sm:right-6">
        <span className="pointer-events-none absolute bottom-full right-0 mb-2 hidden whitespace-nowrap rounded-lg border border-border bg-background-card px-3 py-1.5 text-sm group-hover:block group-focus-within:block">
          {tr("Open AI help preview", "AI सहायता पूर्वावलोकन खोलें")}
        </span>
        <Button type="button" className="workspace-help h-12 rounded-[20px] border px-4 text-sm hover:bg-primary-dark" aria-haspopup="dialog" iconLeft={<Sparkles size={18} aria-hidden />} onClick={() => { setHelpAnswer(undefined); setDialog("help"); }}>
          {tr("AI Help", "AI सहायता")}
        </Button>
      </div>
      {dialog && (
        <WorkspaceDialog
          title={dialog === "help" ? tr("Fleet assistant", "बेड़ा सहायक") : dialog === "account" ? accountLabel : tr("Operations tools", "संचालन उपकरण")}
          closeLabel={tr("Close", "बंद करें")}
          closeClassName={dialog === "help" ? "rounded-[20px] border border-border text-text-primary" : undefined}
          onClose={() => setDialog(null)}
        >
          {dialog === "help" && (
            <>
              <p className="text-sm text-text-secondary">{tr("Help preview · guided answers, no AI service connected.", "सहायता पूर्वावलोकन · कोई AI सेवा कनेक्ट नहीं है।")}</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="ghost" className={helpControl} iconLeft={<CircleHelp size={16} aria-hidden />} onClick={() => setHelpAnswer("page")}>
                  {tr("Explain this page", "यह पेज समझाएँ")}
                </Button>
                <Button type="button" variant="ghost" className={helpControl} onClick={() => setHelpAnswer("live")}>
                  {tr("Is this live?", "क्या यह लाइव है?")}
                </Button>
              </div>
              <div role="status">
                {helpAnswer && (
                  <p className="mt-3 rounded-[20px] border border-border p-3 text-sm">
                    {helpAnswer === "page" ? tr(pageHelp[0], pageHelp[1]) : tr(
                      "Fleet assistant uses predefined answers. Operational screens label any demo or simulated data they display.",
                      "बेड़ा सहायक पूर्वनिर्धारित उत्तर देता है। संचालन स्क्रीन पर डेमो या सिमुलेशन डेटा चिह्नित होता है।",
                    )}
                  </p>
                )}
              </div>
            </>
          )}
          {dialog === "account" && <WorkspaceAccount />}
          {dialog === "tools" && (
            <div className="grid gap-1">
              {tools.map(([path, en, hi]) => (
                <WorkspaceLink key={path} href={path} onClick={publicDemo ? undefined : () => setDialog(null)}
                  className="workspace-nav-row rounded-xl px-3 py-2.5 text-sm">{tr(en, hi)}</WorkspaceLink>
              ))}
            </div>
          )}
        </WorkspaceDialog>
      )}
    </>
  );
}
