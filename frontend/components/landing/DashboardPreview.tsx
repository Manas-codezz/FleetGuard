"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ArrowRight, Monitor, Smartphone, Tablet, Maximize } from "lucide-react";
import { cn } from "@/lib/utils";

const dashboardViews = [
  {
    title: "Driver Safety Dashboard",
    description: "Real-time speed vs recommended speed, upcoming curves, hazard alerts, V2V messages, and weather warnings.",
    features: ["Current speed: 87 km/h", "Recommended: 65 km/h", "Active hazards: 3", "V2V alerts: 2 nearby"],
    accent: "primary",
  },
  {
    title: "AI Hazard Detection Panel",
    description: "Live camera feed with YOLOv8 bounding boxes, confidence scores, hazard classification, and detection history.",
    features: ["Detection FPS: 30", "Classes detected: 8", "Avg confidence: 0.87", "Active alerts: 5"],
    accent: "danger",
  },
  {
    title: "Road Intelligence Dashboard",
    description: "Live hazard map with clustering, risk heatmaps, infrastructure reports, blackspot identification, and analytics.",
    features: ["Hazards mapped: 1,247", "Reports open: 23", "Resolution time: 4.2 days", "Blackspots: 12"],
    accent: "success",
  },
];

export function DashboardPreview() {
  return (
    <section id="dashboard-preview" className="py-20 lg:py-32 bg-background-elevated/50">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-block text-body-sm font-medium text-primary-light mb-4">Dashboard Preview</span>
          <h2 className="text-display-md lg:text-display-lg font-bold text-text-primary mb-6">
            Three Interfaces, One Mission
          </h2>
          <p className="text-body-lg text-text-secondary">
            Each dashboard is purpose-built for its user — drivers get clarity, AI operators get detail, authorities get actionable intelligence.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-16">
          {dashboardViews.map((view, index) => (
            <Card key={view.title} variant="elevated" padding="lg" hover className="group flex flex-col">
              <CardHeader>
                <div className="flex items-center justify-between mb-4">
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", `bg-${view.accent}/10`)}>
                    <Monitor className={cn("w-5 h-5", `text-${view.accent}-light`)} />
                  </div>
                  <Badge variant={view.accent as any} size="sm">Live Preview</Badge>
                </div>
                <CardTitle className="text-heading-md">{view.title}</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col">
                <p className="text-body-md text-text-secondary mb-6">{view.description}</p>

                <div className="space-y-2 mb-6 flex-1">
                  {view.features.map((feature) => (
                    <div key={feature} className="flex items-center gap-2 text-body-sm text-text-secondary">
                      <div className={cn("w-1.5 h-1.5 rounded-full", `bg-${view.accent}`)} />
                      <span>{feature}</span>
                    </div>
                  ))}
                </div>

                <Button variant="outline" size="sm" className="w-full justify-center group-hover:border-primary/50 group-hover:text-primary-light" iconRight={<ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />}>
                  View {view.title}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card variant="glass" padding="xl">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h3 className="text-heading-lg font-semibold text-text-primary mb-4">Responsive Across All Devices</h3>
              <p className="text-body-lg text-text-secondary mb-8">
                The ROADGUARD 360 dashboard adapts seamlessly from desktop command centers to tablet field units and mobile driver displays.
                Touch-optimized controls, responsive layouts, and progressive disclosure ensure usability everywhere.
              </p>
              <div className="flex flex-wrap gap-4">
                <div className="flex items-center gap-3 p-3 bg-background-card/50 rounded-xl border border-border/50">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Monitor className="w-5 h-5 text-primary-light" />
                  </div>
                  <div>
                    <div className="font-medium text-text-primary">Desktop</div>
                    <div className="text-body-sm text-text-secondary">Full multi-panel layout</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-background-card/50 rounded-xl border border-border/50">
                  <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                    <Tablet className="w-5 h-5 text-success-light" />
                  </div>
                  <div>
                    <div className="font-medium text-text-primary">Tablet</div>
                    <div className="text-body-sm text-text-secondary">Collapsible sidebar, touch targets</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-background-card/50 rounded-xl border border-border/50">
                  <div className="w-10 h-10 rounded-lg bg-warning/10 flex items-center justify-center">
                    <Smartphone className="w-5 h-5 text-warning-light" />
                  </div>
                  <div>
                    <div className="font-medium text-text-primary">Mobile</div>
                    <div className="text-body-sm text-text-secondary">Stacked cards, bottom navigation</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative">
              <div className="aspect-video bg-gradient-to-br from-background-elevated to-background-card rounded-2xl border border-border/50 flex items-center justify-center relative overflow-hidden group">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary/5 via-transparent to-transparent" />
                <div className="relative z-10 text-center p-8">
                  <Maximize className="w-16 h-16 mx-auto mb-4 text-primary/50 group-hover:text-primary/80 transition-colors" />
                  <h4 className="text-heading-lg font-semibold text-text-primary mb-2">Interactive Dashboard Demo</h4>
                  <p className="text-body-md text-text-secondary max-w-sm mx-auto mb-6">
                    Experience the live dashboard with simulated vehicle data, real-time hazard alerts, and interactive maps.
                  </p>
                  <Button size="lg" variant="primary" asChild>
                    <a href="/dashboard">Launch Dashboard <ArrowRight className="w-5 h-5" /></a>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}



