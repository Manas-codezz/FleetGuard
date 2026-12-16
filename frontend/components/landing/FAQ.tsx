"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/Card";
import { ChevronDown, ChevronUp, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const faqs = [
  {
    question: "What is ROADGUARD 360?",
    answer:
      "ROADGUARD 360 is an AI-powered intelligent road safety platform that combines dynamic speed intelligence, computer vision hazard detection, vehicle-to-vehicle communication, and unified risk assessment to prevent accidents on rural roads and highways.",
  },
  {
    question: "How does the speed intelligence work?",
    answer:
      "Our Dynamic Speed Intelligence engine calculates real-time recommended safe speeds by analyzing posted speed limits, upcoming road curves (from GPS map data), current weather conditions, visibility, road surface conditions, AI-detected hazards, and V2V alerts from nearby vehicles. Each factor contributes to a weighted speed recommendation with full explainability.",
  },
  {
    question: "What hazards can the AI detect?",
    answer:
      "The YOLOv8-based detection system identifies vehicles (cars, trucks, motorcycles), pedestrians, cyclists, animals (deer, livestock), road debris, fallen objects, and construction zones. Detection runs at 30 FPS with confidence scoring and distance estimation. Road defect detection (potholes, cracks) requires specialized model training and validation.",
  },
  {
    question: "How does V2V communication work without cellular networks?",
    answer:
      "Vehicles equipped with ESP32 modules communicate directly using ESP-NOW, a peer-to-peer 2.4 GHz protocol by Espressif. This creates a mesh network with 200-500m range and <50ms latency. Messages include heartbeats, emergency brake alerts, hazard warnings, and speed advisories. A gateway bridges ESP-NOW to the cloud backend for dashboard integration.",
  },
  {
    question: "Is this C-V2X / AIS-230 compliant?",
    answer:
      "No. The current V2V implementation uses ESP-NOW for prototyping and development. It is NOT compliant with C-V2X (Cellular Vehicle-to-Everything) or AIS-230 standards. The architecture is designed with future C-V2X readiness in mind — message formats, security frameworks, and channel management are abstracted for protocol migration.",
  },
  {
    question: "What hardware is required?",
    answer:
      "For full deployment: ESP32 vehicle units (A & B) for V2V, ESP32-CAM for hazard detection, GPS modules for positioning, and a gateway device to bridge ESP-NOW to the cloud. For development and testing: webcam/video input for AI detection, simulated telemetry, and software-only V2V simulation. All hardware integration is in Build 5.",
  },
  {
    question: "How is data privacy handled?",
    answer:
      "Privacy by design: Telemetry data contains no personally identifiable information. Vehicle IDs are pseudonymous. Camera feeds are processed locally (edge inference) — only detection metadata (class, confidence, bounding box, location) is transmitted. Raw video never leaves the edge device. Users control data sharing preferences.",
  },
  {
    question: "Can authorities access the platform?",
    answer:
      "Yes. The Road Intelligence Dashboard provides authorities with live hazard maps, risk heatmaps, infrastructure issue reporting (potholes, damaged signs, broken lights, etc.), report workflow management (Reported → Verified → Assigned → Resolved), and analytics. Role-based access control ensures appropriate data visibility.",
  },
  {
    question: "What's the deployment timeline?",
    answer:
      "The platform is developed in 5 builds: Build 1 (Foundation) complete, Build 2 (Speed Intelligence) in progress, Build 3 (AI Detection) planned, Build 4 (Authority Dashboard) planned, Build 5 (V2V & Integration) planned. Each build delivers production-ready components. Full integration targeted for Q3 2025.",
  },
  {
    question: "Is the platform open source?",
    answer:
      "The core platform is proprietary. However, we support open standards: OpenStreetMap for mapping, GeoJSON for geometry, MQTT/WebSocket for real-time data, and standard REST APIs. The hardware gateway firmware and simulation tools may be released under open licenses for community development.",
  },
];

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="py-20 lg:py-32 bg-background-elevated/50">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-block text-body-sm font-medium text-primary-light mb-4">Frequently Asked Questions</span>
          <h2 className="text-display-md lg:text-display-lg font-bold text-text-primary mb-6">
            Everything You Need to Know
          </h2>
          <p className="text-body-lg text-text-secondary">
            Technical details, deployment questions, and platform capabilities answered.
          </p>
        </div>

        <div className="max-w-3xl mx-auto space-y-4">
          {faqs.map((faq, index) => (
            <Card
              key={index}
              variant={openIndex === index ? "elevated" : "outlined"}
              padding="md"
              className="group overflow-hidden"
            >
              <button
                className="w-full flex items-center justify-between p-2"
                onClick={() => setOpenIndex(openIndex === index ? null : index)}
                aria-expanded={openIndex === index}
              >
                <div className="flex items-center gap-3 flex-1 text-left">
                  <HelpCircle className="w-5 h-5 text-primary-light flex-shrink-0" />
                  <span className="font-medium text-text-primary">{faq.question}</span>
                </div>
                <div className={cn("flex-shrink-0 transition-transform duration-200", openIndex === index && "rotate-180")}>
                  {openIndex === index ? <ChevronUp className="w-5 h-5 text-text-secondary" /> : <ChevronDown className="w-5 h-5 text-text-muted" />}
                </div>
              </button>

              <div className={cn("overflow-hidden transition-all duration-300", openIndex === index ? "max-h-96 opacity-100" : "max-h-0 opacity-0")}>
                <div className="pt-2 pb-2 text-text-secondary leading-relaxed">
                  {faq.answer}
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="mt-16 text-center">
          <p className="text-body-lg text-text-secondary mb-6">Have more questions?</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <a href="mailto:contact@roadguard360.com" className="text-body-md font-medium text-primary-light hover:text-primary transition-colors">
              Contact our team →
            </a>
            <a href="/docs" className="text-body-md font-medium text-text-secondary hover:text-text-primary transition-colors">
              View technical documentation
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}



