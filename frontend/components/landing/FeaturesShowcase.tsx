"use client";

import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ArrowRight, Zap, Eye, Wifi, Brain, Shield, MapPin, Truck, Smartphone, Satellite, Gauge, Video } from "lucide-react";
import { cn } from "@/lib/utils";

const features = [
  {
    title: "Real-Time Speed Intelligence",
    description:
      "Our Dynamic Speed Intelligence engine continuously calculates the optimal safe speed for current road conditions. It factors in posted limits, upcoming curves, weather, visibility, road surface conditions, and detected hazards.",
    icon: Gauge,
    image: null,
    features: [
      "Curve-based speed reduction using GPS map data",
      "Weather API integration for rain, fog, ice adjustments",
      "AI hazard detection feeds speed recommendations",
      "V2V emergency brake warnings",
      "Speed violation logging and history",
    ],
    stats: [
      { label: "Update Rate", value: "1 Hz" },
      { label: "Curve Database", value: "50,000+" },
      { label: "Accuracy", value: "±2 km/h" },
    ],
    accent: "primary",
  },
  {
    title: "AI-Powered Hazard Detection",
    description:
      "Computer vision pipeline using YOLOv8 processes camera feeds at 30 FPS to detect and classify road hazards. Supports webcam, video files, RTSP streams, and future ESP32-CAM hardware integration.",
    icon: Video,
    image: null,
    features: [
      "10+ hazard classes: vehicles, pedestrians, animals, debris",
      "Bounding box visualization with confidence scores",
      "Distance estimation and relative velocity",
      "Severity classification (Low/Medium/High/Critical)",
      "Detection history with timestamps and metadata",
    ],
    stats: [
      { label: "Model", value: "YOLOv8n" },
      { label: "Inference", value: "<30ms" },
      { label: "Classes", value: "12" },
    ],
    accent: "danger",
  },
  {
    title: "Vehicle-to-Vehicle Mesh Network",
    description:
      "ESP-NOW based direct communication between vehicles creates a resilient mesh network. Vehicles share speed, position, heading, and emergency alerts without cellular or internet dependency.",
    icon: Wifi,
    image: null,
    features: [
      "Heartbeat messages every 100ms",
      "Emergency brake broadcast",
      "Hazard alert forwarding (3-hop TTL)",
      "AES-128 encryption option",
      "Gateway bridges to cloud backend",
    ],
    stats: [
      { label: "Latency", value: "<50ms" },
      { label: "Range", value: "200-500m" },
      { label: "Hops", value: "3" },
    ],
    accent: "warning",
  },
  {
    title: "Unified Risk Fusion Engine",
    description:
      "Multi-source data fusion combines speed telemetry, weather, AI detections, V2V messages, and road geometry into a single explainable risk score with prioritized actionable alerts.",
    icon: Brain,
    image: null,
    features: [
      "Weighted risk factor algorithm",
      "Real-time risk level: Safe/Caution/Warning/Danger",
      "Per-factor explanation for transparency",
      "Driver alert prioritization",
      "Authority escalation triggers",
    ],
    stats: [
      { label: "Factors", value: "8" },
      { label: "Update Rate", value: "Real-time" },
      { label: "Explainability", value: "Full" },
    ],
    accent: "success",
  },
];

export function FeaturesShowcase() {
  return (
    <section id="features" className="py-20 lg:py-32">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-block text-body-sm font-medium text-primary-light mb-4">Key Features</span>
          <h2 className="text-display-md lg:text-display-lg font-bold text-text-primary mb-6">
            Technology That Anticipates Danger Before It Happens
          </h2>
          <p className="text-body-lg text-text-secondary">
            Each feature is designed to work independently and amplify each other when combined.
          </p>
        </div>

        <div className="space-y-16">
          {features.map((feature, index) => (
            <div
              key={feature.title}
              className={cn(
                "grid lg:grid-cols-2 gap-12 items-center",
                index % 2 === 1 ? "lg:flex-row-reverse" : ""
              )}
            >
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", `bg-${feature.accent}/10`)}>
                    <feature.icon className={cn("w-5 h-5", `text-${feature.accent}-light`)} />
                  </div>
                  <Badge variant={feature.accent as any} size="md">
                    {index + 1}. Core Module
                  </Badge>
                </div>

                <h3 className="text-display-sm font-bold text-text-primary">{feature.title}</h3>
                <p className="text-body-lg text-text-secondary leading-relaxed">{feature.description}</p>

                <div className="space-y-3">
                  {feature.features.map((f, i) => (
                    <div key={i} className="flex items-start gap-3 text-body-md text-text-secondary">
                      <div className={cn("w-2 h-2 mt-2 rounded-full flex-shrink-0", `bg-${feature.accent}`)} />
                      <span>{f}</span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
                  {feature.stats.map((stat) => (
                    <div key={stat.label} className="text-center">
                      <div className="text-heading-md font-bold text-text-primary">{stat.value}</div>
                      <div className="text-body-sm text-text-muted">{stat.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="relative">
                <Card variant="glass" padding="none" className="aspect-video overflow-hidden">
                  <div className="w-full h-full bg-gradient-to-br from-background-elevated to-background-card flex items-center justify-center relative overflow-hidden">
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary/10 via-transparent to-transparent" />
                    <div className="relative z-10 text-center p-8">
                      <div className={cn("w-24 h-24 mx-auto mb-6 rounded-2xl flex items-center justify-center", `bg-${feature.accent}/10`)}>
                        <feature.icon className={cn("w-12 h-12", `text-${feature.accent}-light`)} />
                      </div>
                      <h4 className="text-heading-lg font-semibold text-text-primary mb-2">{feature.title} Preview</h4>
                      <p className="text-body-md text-text-secondary max-w-sm mx-auto">
                        Interactive dashboard showing real-time {feature.title.toLowerCase()} with live data visualization.
                      </p>
                    </div>
                  </div>
                </Card>
                <div className="absolute -bottom-6 -right-6 w-32 h-32 bg-primary/5 rounded-full blur-2xl" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}



