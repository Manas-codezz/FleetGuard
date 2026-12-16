"use client";

import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Users, Shield, TrendingDown, MapPin, Clock, Truck } from "lucide-react";
import { cn } from "@/lib/utils";

const impactMetrics = [
  { value: "40%+", label: "Projected Accident Reduction", icon: TrendingDown, color: "success" },
  { value: "2.5M+", label: "Rural Highway Miles Coverable", icon: MapPin, color: "primary" },
  { value: "<100ms", label: "End-to-End Alert Latency", icon: Clock, color: "warning" },
  { value: "24/7", label: "Autonomous Operation", icon: Shield, color: "danger" },
];

const targetAudiences = [
  {
    title: "Individual Drivers",
    description: "Real-time speed guidance, hazard warnings, and V2V alerts on a distraction-free interface designed for glanceable safety.",
    icon: Users,
    benefits: ["Safer speed compliance", "Advance hazard awareness", "Emergency vehicle alerts", "Weather-adaptive guidance"],
  },
  {
    title: "Commercial Fleets",
    description: "Fleet-wide safety monitoring, driver behavior analytics, route risk scoring, and compliance reporting for insurance and regulatory requirements.",
    icon: Truck,
    benefits: ["Fleet risk dashboard", "Driver coaching data", "Insurance premium reduction", "Regulatory compliance"],
  },
  {
    title: "Road Authorities",
    description: "Live hazard maps, infrastructure issue tracking, risk heatmaps for investment prioritization, and data-driven road safety interventions.",
    icon: MapPin,
    benefits: ["Real-time hazard visibility", "Infrastructure workflow", "Investment prioritization", "Public safety reporting"],
  },
  {
    title: "Emergency Services",
    description: "Instant accident notification, precise location sharing, hazard context for responders, and route clearance coordination.",
    icon: Shield,
    benefits: ["Automatic crash alerts", "Precise GPS location", "Scene hazard awareness", "Traffic coordination"],
  },
];

const problemStatement = [
  {
    stat: "1.35M",
    label: "Global road traffic deaths annually (WHO)",
    severity: "critical",
  },
  {
    stat: "50%",
    label: "Fatalities occur on rural roads",
    severity: "high",
  },
  {
    stat: "30%",
    label: "Speed-related fatalities",
    severity: "high",
  },
  {
    stat: "90%+",
    label: "Accidents involve human error",
    severity: "critical",
  },
];

export function Impact() {
  return (
    <section id="impact" className="py-20 lg:py-32">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-block text-body-sm font-medium text-primary-light mb-4">Intended Impact</span>
          <h2 className="text-display-md lg:text-display-lg font-bold text-text-primary mb-6">
            Solving the World's Most Preventable Safety Crisis
          </h2>
          <p className="text-body-lg text-text-secondary">
            Road accidents claim 1.35 million lives annually. Rural highways are disproportionately dangerous.
            Our platform targets the root causes: speed, visibility, communication gaps, and delayed response.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          {impactMetrics.map((metric, index) => (
            <Card key={metric.label} variant="elevated" padding="lg" hover className="text-center group">
              <div className={cn("w-14 h-14 mx-auto mb-4 rounded-xl flex items-center justify-center", `bg-${metric.color}/10`)}>
                <metric.icon className={cn("w-7 h-7", `text-${metric.color}-light`)} />
              </div>
              <div className="text-display-md font-bold text-text-primary mb-1">{metric.value}</div>
              <div className="text-body-md text-text-secondary">{metric.label}</div>
              <div className={cn("mt-3 inline-block px-3 py-1 rounded-full text-caption font-medium", `bg-${metric.color}/20 text-${metric.color}-light`)}>Target</div>
            </Card>
          ))}
        </div>

        <div className="mb-16">
          <h3 className="text-heading-lg font-semibold text-text-primary text-center mb-8">The Problem We Address</h3>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {problemStatement.map((problem, index) => (
              <Card key={problem.label} variant="outlined" padding="lg" className="text-center group hover:border-danger/50">
                <div className="text-display-sm font-bold text-danger-light mb-1">{problem.stat}</div>
                <div className="text-body-md text-text-secondary">{problem.label}</div>
                <div className={cn("mt-3 inline-block px-3 py-1 rounded-full text-caption font-medium", `bg-${problem.severity}/20 text-${problem.severity}-light`)}>
                  {problem.severity.charAt(0).toUpperCase() + problem.severity.slice(1)} Priority
                </div>
              </Card>
            ))}
          </div>
        </div>

        <div className="mb-16">
          <h3 className="text-heading-lg font-semibold text-text-primary text-center mb-8">Who Benefits</h3>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {targetAudiences.map((audience, index) => (
              <Card key={audience.title} variant="elevated" padding="lg" hover>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <audience.icon className="w-5 h-5 text-primary-light" />
                  </div>
                  <h4 className="text-heading-md font-semibold text-text-primary">{audience.title}</h4>
                </div>
                <p className="text-body-md text-text-secondary mb-4">{audience.description}</p>
                <ul className="space-y-2">
                  {audience.benefits.map((benefit) => (
                    <li key={benefit} className="flex items-center gap-2 text-body-sm text-text-secondary">
                      <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </div>

        <Card variant="glass" padding="xl" className="text-center">
          <div className="max-w-3xl mx-auto">
            <h3 className="text-heading-lg font-semibold text-text-primary mb-4">Our Commitment</h3>
            <p className="text-body-lg text-text-secondary mb-8">
              ROADGUARD 360 is built on the principle that technology should save lives, not just collect data.
              Every feature is measured against one metric: does it reduce the probability of a crash?
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Badge variant="success" size="md" dot>Zero-fatality vision</Badge>
              <Badge variant="primary" size="md" dot>Open data standards</Badge>
              <Badge variant="warning" size="md" dot>Privacy by design</Badge>
              <Badge variant="info" size="md" dot>Continuous improvement</Badge>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}



