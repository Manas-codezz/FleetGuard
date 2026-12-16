"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ArrowRight, Gauge, Video, Wifi, Brain, Map, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

const modules = [
  {
    id: "speed",
    title: "Dynamic Speed Intelligence",
    description:
      "Context-aware speed recommendations based on road curvature, weather conditions, visibility, and real-time hazards. Calculates safe advisory speeds that adapt to changing conditions.",
    icon: Gauge,
    color: "primary",
    features: [
      "Curve-based speed adjustment",
      "Weather & visibility integration",
      "Real-time hazard awareness",
      "Speed violation history",
    ],
  },
  {
    id: "hazards",
    title: "AI Road Hazard Detection",
    description:
      "YOLO-powered computer vision detects vehicles, pedestrians, cyclists, animals, and road debris in real-time. Generates instant hazard alerts with severity classification.",
    icon: Video,
    color: "danger",
    features: [
      "Multi-class object detection",
      "Real-time video processing",
      "Confidence scoring",
      "Hazard event generation",
    ],
  },
  {
    id: "v2v",
    title: "Vehicle-to-Vehicle Communication",
    description:
      "Direct ESP-NOW communication between vehicles shares speed, position, and emergency alerts. Enables collision avoidance and cooperative awareness without cellular infrastructure.",
    icon: Wifi,
    color: "warning",
    features: [
      "ESP-NOW protocol",
      "Emergency brake alerts",
      "Hazard broadcasting",
      "Low-latency mesh network",
    ],
  },
  {
    id: "risk",
    title: "Unified Road Risk Assessment",
    description:
      "Fuses speed, weather, AI detections, V2V data, and road conditions into a single explainable risk score. Prioritizes alerts by severity and relevance for drivers and authorities.",
    icon: Brain,
    color: "success",
    features: [
      "Multi-source data fusion",
      "Explainable risk factors",
      "Alert prioritization",
      "Authority escalation",
    ],
  },
  {
    id: "authority",
    title: "Road Intelligence for Authorities",
    description:
      "Live hazard maps, risk heatmaps, and infrastructure reporting tools. Track potholes, damaged signs, and dangerous curves through verified workflow from report to resolution.",
    icon: Map,
    color: "info",
    features: [
      "Live hazard mapping",
      "Risk heatmap visualization",
      "Infrastructure reporting",
      "Analytics & trends",
    ],
  },
  {
    id: "integration",
    title: "Complete System Integration",
    description:
      "All modules work as one unified platform. Hazard detections feed speed intelligence, V2V alerts inform risk assessment, and authority actions close the safety loop.",
    icon: AlertTriangle,
    color: "primary",
    features: [
      "Unified data contracts",
      "Cross-module alerts",
      "End-to-end workflows",
      "Single dashboard",
    ],
  },
];

export function PlatformOverview() {
  return (
    <section id="platform" className="py-20 lg:py-32 bg-background-elevated/50">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-block text-body-sm font-medium text-primary-light mb-4">Platform Overview</span>
          <h2 className="text-display-md lg:text-display-lg font-bold text-text-primary mb-6">
            Five Integrated Modules, One Unified Safety Platform
          </h2>
          <p className="text-body-lg text-text-secondary">
            ROADGUARD 360 combines speed intelligence, AI detection, V2V communication,
            risk assessment, and authority tools into a single platform that works together seamlessly.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {modules.map((module, index) => (
            <Card
              key={module.id}
              variant="elevated"
              padding="lg"
              hover
              className="group relative overflow-hidden"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div
                className={cn(
                  "absolute top-0 left-0 right-0 h-1 transition-all duration-500 group-hover:opacity-100",
                  `bg-${module.color}`
                )}
              />
              <CardHeader>
                <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center mb-4", `bg-${module.color}/10`)}>
                  <module.icon className={cn("w-6 h-6", `text-${module.color}-light`)} />
                </div>
                <CardTitle className="text-heading-md">{module.title}</CardTitle>
                <CardDescription>{module.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <ul className="space-y-2">
                  {module.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-body-sm text-text-secondary">
                      <span className={cn("w-1.5 h-1.5 rounded-full", `bg-${module.color}`)} />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full mt-4 justify-start group-hover:text-primary-light"
                  iconRight={<ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />}
                >
                  Learn more
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}



