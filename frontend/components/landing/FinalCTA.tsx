"use client";

import { Button } from "@/components/ui/Button";
import { ArrowRight, Shield, Zap, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export function FinalCTA() {
  return (
    <section className="py-20 lg:py-32 relative overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-b from-background-elevated/50 to-background" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-4xl mx-auto px-6 text-center">
        <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 text-primary-light px-4 py-2 rounded-full text-body-sm font-medium mb-8">
          <Zap className="w-4 h-4" />
          <span>Ready to Build Safer Roads?</span>
        </div>

        <h2 className="text-display-md lg:text-display-lg font-bold text-text-primary mb-6">
          Building Safer Roads Starts with{" "}
          <span className="bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            Better Intelligence
          </span>
        </h2>

        <p className="text-body-lg text-text-secondary mb-12 max-w-2xl mx-auto">
          Join us in creating the world's most intelligent road safety platform.
          Whether you're a driver, fleet operator, road authority, or technology partner — there's a place for you in the ROADGUARD 360 ecosystem.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
          <Button size="xl" variant="primary" asChild>
            <a href="/dashboard/fleet">
              Launch Fleet Sentinel
              <ArrowRight className="w-5 h-5" />
            </a>
          </Button>
          <Button size="xl" variant="outline" asChild>
            <a href="#contact">Contact Partnership Team</a>
          </Button>
        </div>

        <div className="grid sm:grid-cols-3 gap-8 max-w-2xl mx-auto">
          {[
            { icon: Shield, label: "Production-Ready Architecture", desc: "Scalable, observable, secure" },
            { icon: Zap, label: "Real-Time Performance", desc: "<100ms end-to-end latency" },
            { icon: CheckCircle, label: "Open Standards", desc: "GeoJSON, MQTT, WebSocket, REST" },
          ].map((item, index) => (
            <div key={index} className="text-center p-6 bg-background-card/50 border border-border/50 rounded-2xl">
              <div className="w-12 h-12 mx-auto mb-3 bg-primary/10 rounded-xl flex items-center justify-center">
                <item.icon className="w-6 h-6 text-primary-light" />
              </div>
              <div className="font-semibold text-text-primary mb-1">{item.label}</div>
              <div className="text-body-sm text-text-secondary">{item.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}



