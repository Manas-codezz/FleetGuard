"use client";

import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ArrowRight, Satellite, Video, Wifi, Brain, AlertTriangle, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const steps = [
  {
    number: "01",
    title: "Collect Road & Vehicle Intelligence",
    description:
      "GPS-equipped vehicles stream telemetry (speed, position, heading) at 1Hz. Road geometry database provides curve radii, speed limits, and road classification. Weather API delivers real-time conditions.",
    icon: Satellite,
    details: [
      "Vehicle telemetry: speed, heading, acceleration",
      "Road geometry: 50,000+ curves mapped",
      "Weather: OpenWeatherMap integration",
      "Camera feeds: webcam, RTSP, ESP32-CAM",
    ],
    accent: "primary",
  },
  {
    number: "02",
    title: "Detect Hazards & Evaluate Conditions",
    description:
      "YOLOv8 processes camera frames at 30 FPS detecting vehicles, pedestrians, animals, and debris. Road condition analysis evaluates surface, visibility, and weather impact. V2V messages add peer vehicle awareness.",
    icon: Video,
    details: [
      "12-class object detection",
      "Distance & velocity estimation",
      "Weather & visibility scoring",
      "V2V hazard broadcasts",
    ],
    accent: "danger",
  },
  {
    number: "03",
    title: "Calculate Risk & Recommend Safer Speeds",
    description:
      "Risk fusion engine weights 8 factors (speed, curves, weather, visibility, AI hazards, V2V, road condition, traffic) into a unified 0-100 risk score. Speed engine computes advisory speed with per-factor explanations.",
    icon: Brain,
    details: [
      "8-factor weighted algorithm",
      "Real-time risk levels: Safe→Danger",
      "Advisory speed with explanations",
      "Driver alert prioritization",
    ],
    accent: "success",
  },
  {
    number: "04",
    title: "Deliver Alerts & Road Intelligence",
    description:
      "Driver dashboard shows current vs recommended speed, upcoming hazards, and V2V alerts. Authority dashboard receives hazard maps, infrastructure reports, and risk heatmaps. V2V mesh broadcasts emergency warnings to nearby vehicles.",
    icon: AlertTriangle,
    details: [
      "Driver: speed, hazards, V2V alerts",
      "Authority: maps, reports, analytics",
      "V2V: emergency brake, hazard relay",
      "Infrastructure: report → resolve workflow",
    ],
    accent: "warning",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="py-20 lg:py-32 bg-background-elevated/50">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-block text-body-sm font-medium text-primary-light mb-4">How It Works</span>
          <h2 className="text-display-md lg:text-display-lg font-bold text-text-primary mb-6">
            Four Steps to Safer Roads
          </h2>
          <p className="text-body-lg text-text-secondary">
            Our platform continuously cycles through data collection, hazard detection, risk assessment, and alert delivery — all in real-time.
          </p>
        </div>

        <div className="relative">
          <div className="hidden lg:block absolute left-1/2 top-0 bottom-0 w-0.5 bg-gradient-to-b from-primary/30 via-primary/10 to-transparent -translate-x-1/2" />

          <div className="space-y-12 relative">
            {steps.map((step, index) => (
              <div
                key={step.number}
                className={cn(
                  "relative flex flex-col lg:flex-row items-start gap-8",
                  index % 2 === 1 ? "lg:flex-row-reverse" : ""
                )}
              >
                <div className={cn("flex-shrink-0 w-16 h-16 rounded-2xl flex items-center justify-center text-display-sm font-bold", `bg-${step.accent}/10 text-${step.accent}-light`, "relative z-10")}>
                  {step.number}
                  <div className={cn("absolute -inset-1 rounded-2xl border-2 animate-pulse-slow", `border-${step.accent}/20`)} />
                </div>

                <div className={cn("flex-1 lg:w-1/2", index % 2 === 1 ? "lg:pl-8" : "lg:pr-8")}>
                  <div className="flex items-center gap-3 mb-4">
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", `bg-${step.accent}/10`)}>
                      <step.icon className={cn("w-5 h-5", `text-${step.accent}-light`)} />
                    </div>
                    <Badge variant={step.accent as any} size="md">Step {index + 1}</Badge>
                  </div>
                  <h3 className="text-heading-lg font-semibold text-text-primary mb-3">{step.title}</h3>
                  <p className="text-body-lg text-text-secondary mb-6">{step.description}</p>

                  <div className="grid sm:grid-cols-2 gap-3">
                    {step.details.map((detail, i) => (
                      <div key={i} className="flex items-start gap-2 text-body-sm text-text-secondary">
                        <CheckCircle className={cn("w-4 h-4 flex-shrink-0 mt-0.5", `text-${step.accent}-light`)} />
                        <span>{detail}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-20 text-center">
          <div className="inline-flex items-center gap-3 bg-background-card border border-border rounded-2xl p-6 max-w-3xl mx-auto">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <ArrowRight className="w-6 h-6 text-primary-light" />
            </div>
            <div className="text-left">
              <h4 className="text-heading-md font-semibold text-text-primary">Continuous Safety Loop</h4>
              <p className="text-body-md text-text-secondary mt-1">
                This cycle repeats every second, creating a living safety system that adapts to changing road conditions, new hazards, and vehicle movements in real-time.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}



