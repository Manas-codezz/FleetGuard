"use client";

import { Button } from "@/components/ui/Button";
import { ArrowRight, Shield, Zap, Eye, Wifi, Truck, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

const stats = [
  { value: "94%", label: "Hazard Detection Accuracy", icon: Eye },
  { value: "<100ms", label: "V2V Latency", icon: Wifi },
  { value: "40%+", label: "Accident Reduction", icon: Shield },
  { value: "24/7", label: "Real-time Monitoring", icon: Truck },
];

export function Hero() {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-16 lg:pt-20">
      <div className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-b from-background via-background to-background-elevated" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-primary-dark/10 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: "1.5s" }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-7xl mx-auto px-6 py-20 lg:py-32">
        <div className="text-center max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 text-primary-light px-4 py-2 rounded-full text-body-sm font-medium mb-8 animate-fade-in">
            <Zap className="w-4 h-4" />
            <span>New: AI-Powered Predictive Hazard Detection Now Live</span>
          </div>

          <h1 className="text-display-xl lg:text-display-lg font-bold text-text-primary mb-6 animate-slide-up stagger-1 leading-tight">
            Making Every Road Safer with{" "}
            <span className="bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              Intelligent Technology
            </span>
          </h1>

          <p className="text-body-lg lg:text-body-lg text-text-secondary mb-10 max-w-2xl mx-auto animate-slide-up stagger-2 leading-relaxed">
            An AI-powered road safety platform that predicts hazards, recommends safer speeds,
            and connects vehicles with real-time road intelligence for rural roads and highways.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-slide-up stagger-3">
            <Button size="xl" variant="primary" asChild>
              <a href="#platform">
                Explore the Platform
                <ArrowRight className="w-5 h-5" />
              </a>
            </Button>
            <Button size="xl" variant="secondary" asChild>
              <a href="/dashboard">View Live Dashboard</a>
            </Button>
          </div>
        </div>

        <div className="mt-20 grid grid-cols-2 lg:grid-cols-4 gap-6 max-w-4xl mx-auto animate-slide-up stagger-4">
          {stats.map((stat, index) => (
            <div
              key={stat.label}
              className="text-center p-4 lg:p-6 bg-background-card/50 backdrop-blur-sm border border-border/50 rounded-2xl hover:border-primary/30 transition-all duration-300"
              style={{ animationDelay: `${(index + 5) * 50}ms` }}
            >
              <div className="w-12 h-12 mx-auto mb-3 bg-primary/10 rounded-xl flex items-center justify-center">
                <stat.icon className="w-6 h-6 text-primary-light" />
              </div>
              <div className="text-display-sm font-bold text-text-primary">{stat.value}</div>
              <div className="text-body-sm text-text-secondary mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 animate-bounce">
        <svg className="w-6 h-6 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
        </svg>
      </div>
    </section>
  );
}



