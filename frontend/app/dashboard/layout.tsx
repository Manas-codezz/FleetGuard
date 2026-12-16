"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  LayoutDashboard,
  Gauge,
  Video,
  Map,
  AlertTriangle,
  Truck,
  BarChart3,
  Settings,
  Shield,
  Wifi,
  Brain,
  ChevronLeft,
  ChevronRight,
  Bell,
  User,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Building2,
  FileText,
  ClipboardList,
} from "lucide-react";

const navigation = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Speed Intelligence", href: "/dashboard/speed", icon: Gauge },
  { name: "Hazard Detection", href: "/dashboard/hazards", icon: Video },
  { name: "Live Map", href: "/dashboard/map", icon: Map },
  { name: "Risk Assessment", href: "/dashboard/risk", icon: Brain },
  { name: "V2V Communication", href: "/dashboard/v2v", icon: Wifi },
  { name: "Fleet Management", href: "/dashboard/fleet", icon: Truck },
  { name: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { name: "Authority Dashboard", href: "/dashboard/authority", icon: Building2 },
  { name: "Infrastructure Reports", href: "/dashboard/infrastructure", icon: ClipboardList },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
];

const userNav = [
  { name: "Profile", href: "/dashboard/profile", icon: User },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("dark");

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-50 h-screen bg-background-card border-r border-border transition-all duration-300 flex flex-col",
          sidebarCollapsed ? "w-20" : "w-64",
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
        aria-label="Main navigation"
      >
        <div className="flex items-center justify-between h-16 lg:h-20 px-4 border-b border-border">
          {!sidebarCollapsed && (
            <Link href="/dashboard" className="flex items-center gap-2.5" aria-label="ROADGUARD 360 Home">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary-dark flex items-center justify-center">
                <Shield className="w-5 h-5 text-white" />
              </div>
              <span className="text-heading-lg font-bold text-text-primary">ROADGUARD 360</span>
            </Link>
          )}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className={cn(
              "p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-background-elevated transition-colors",
              sidebarCollapsed && "ml-auto"
            )}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!sidebarCollapsed}
          >
            {sidebarCollapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Dashboard navigation">
          {navigation.map((item) => {
            const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-body-md font-medium transition-all duration-200",
                  isActive
                    ? "bg-primary/10 text-primary-light"
                    : "text-text-secondary hover:text-text-primary hover:bg-background-elevated",
                  sidebarCollapsed && "justify-center px-2"
                )}
                aria-current={isActive ? "page" : undefined}
                title={sidebarCollapsed ? item.name : undefined}
              >
                <item.icon className={cn("w-5 h-5 flex-shrink-0", isActive && "text-primary-light")} />
                {!sidebarCollapsed && <span>{item.name}</span>}
                {isActive && !sidebarCollapsed && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-border">
          {!sidebarCollapsed ? (
            <div className="space-y-2">
              <Link
                href="/dashboard/profile"
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-body-md font-medium transition-all duration-200",
                  "text-text-secondary hover:text-text-primary hover:bg-background-elevated"
                )}
              >
                <User className="w-5 h-5" />
                <span>Profile</span>
              </Link>
              <Link
                href="/dashboard/settings"
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-body-md font-medium transition-all duration-200",
                  "text-text-secondary hover:text-text-primary hover:bg-background-elevated"
                )}
              >
                <Settings className="w-5 h-5" />
                <span>Settings</span>
              </Link>
              <button className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-body-md font-medium transition-all duration-200 w-full",
                "text-text-secondary hover:text-danger-light hover:bg-danger/10"
              )}>
                <LogOut className="w-5 h-5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Link href="/dashboard/profile" className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-background-elevated transition-colors" title="Profile">
                <User className="w-5 h-5" />
              </Link>
              <Link href="/dashboard/settings" className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-background-elevated transition-colors" title="Settings">
                <Settings className="w-5 h-5" />
              </Link>
              <button className="p-2 rounded-lg text-text-secondary hover:text-danger-light hover:bg-danger/10 transition-colors" title="Sign Out">
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main content */}
      <div className={cn("transition-all duration-300", sidebarCollapsed ? "lg:ml-20" : "lg:ml-64")}>
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-background/95 backdrop-blur-md border-b border-border">
          <div className="flex items-center justify-between h-16 px-6">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-background-elevated transition-colors"
                aria-label="Open navigation"
              >
                <Menu className="w-5 h-5" />
              </button>
              <h1 className="text-heading-lg font-semibold text-text-primary hidden sm:block">
                {navigation.find((n) => pathname === n.href || (n.href !== "/dashboard" && pathname.startsWith(n.href)))?.name || "Dashboard"}
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <button className="relative p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-background-elevated transition-colors" aria-label="Notifications">
                <Bell className="w-5 h-5" />
                <span className="absolute top-1 right-1 w-2 h-2 bg-danger rounded-full" />
              </button>

              <button
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-background-elevated transition-colors"
                aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              >
                {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>

              <div className="hidden sm:flex items-center gap-3 px-3 py-1.5 bg-background-elevated rounded-xl">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <Shield className="w-4 h-4 text-primary-light" />
                </div>
                <div className="text-right">
                  <p className="font-medium text-text-primary text-body-sm">Demo User</p>
                  <p className="text-caption text-text-muted">Driver</p>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-6 lg:p-8" role="main">
          {children}
        </main>
      </div>
    </div>
  );
}



