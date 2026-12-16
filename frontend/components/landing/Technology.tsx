"use client";

import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Server, Cpu, Wifi, Satellite, Database, Shield, Code, Eye, Zap, Globe, HardDrive, Layers } from "lucide-react";
import { cn } from "@/lib/utils";

const techCategories = [
  {
    title: "AI & Computer Vision",
    icon: Cpu,
    color: "primary",
    technologies: [
      { name: "YOLOv8", description: "Real-time object detection", category: "Model" },
      { name: "OpenCV", description: "Image preprocessing & postprocessing", category: "Library" },
      { name: "Ultralytics", description: "Model training & deployment", category: "Framework" },
      { name: "ONNX Runtime", description: "Cross-platform inference", category: "Runtime" },
      { name: "CUDA", description: "GPU acceleration", category: "Hardware" },
      { name: "TensorRT", description: "Inference optimization", category: "Optimization" },
    ],
  },
  {
    title: "Backend & Real-time",
    icon: Server,
    color: "success",
    technologies: [
      { name: "FastAPI", description: "High-performance Python API", category: "Framework" },
      { name: "SQLAlchemy 2.0", description: "Async ORM with type safety", category: "ORM" },
      { name: "PostgreSQL 16", description: "Primary database with JSONB", category: "Database" },
      { name: "Redis 7", description: "Caching, Pub/Sub, sessions", category: "Cache" },
      { name: "WebSockets", description: "Native real-time communication", category: "Protocol" },
      { name: "Alembic", description: "Database migrations", category: "Tool" },
    ],
  },
  {
    title: "Frontend & Visualization",
    icon: Globe,
    color: "warning",
    technologies: [
      { name: "Next.js 14", description: "React framework with App Router", category: "Framework" },
      { name: "TypeScript 5", description: "Type-safe development", category: "Language" },
      { name: "Tailwind CSS", description: "Utility-first styling", category: "Styling" },
      { name: "Recharts", description: "Composable charting library", category: "Charts" },
      { name: "Leaflet", description: "Interactive maps", category: "Maps" },
      { name: "Lucide React", description: "Consistent icon system", category: "Icons" },
    ],
  },
  {
    title: "IoT & Communication",
    icon: Wifi,
    color: "danger",
    technologies: [
      { name: "ESP-NOW", description: "Peer-to-peer 2.4GHz protocol", category: "Protocol" },
      { name: "ESP32", description: "Dual-core microcontroller", category: "Hardware" },
      { name: "ESP32-CAM", description: "Camera module for AI", category: "Hardware" },
      { name: "GPS Modules", description: "Position & speed data", category: "Sensor" },
      { name: "IMU Sensors", description: "Acceleration & orientation", category: "Sensor" },
      { name: "Serial/USB", description: "Gateway communication", category: "Interface" },
    ],
  },
  {
    title: "Maps & Geospatial",
    icon: Layers,
    color: "info",
    technologies: [
      { name: "OpenStreetMap", description: "Free map tiles & data", category: "Data" },
      { name: "Leaflet", description: "Lightweight map library", category: "Library" },
      { name: "GeoJSON", description: "Geometry encoding", category: "Format" },
      { name: "PostGIS", description: "Spatial database extensions", category: "Extension" },
      { name: "OSRM", description: "Routing engine", category: "Service" },
      { name: "Nominatim", description: "Geocoding service", category: "Service" },
    ],
  },
  {
    title: "Security & Observability",
    icon: Shield,
    color: "neutral",
    technologies: [
      { name: "JWT (HS256)", description: "Stateless authentication", category: "Auth" },
      { name: "bcrypt", description: "Password hashing", category: "Crypto" },
      { name: "structlog", description: "Structured JSON logging", category: "Logging" },
      { name: "Prometheus", description: "Metrics collection", category: "Monitoring" },
      { name: "Sentry", description: "Error tracking", category: "Monitoring" },
      { name: "Rate Limiting", description: "API protection", category: "Security" },
    ],
  },
];

export function Technology() {
  return (
    <section id="technology" className="py-20 lg:py-32">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-block text-body-sm font-medium text-primary-light mb-4">Technology Stack</span>
          <h2 className="text-display-md lg:text-display-lg font-bold text-text-primary mb-6">
            Built with Modern, Production-Grade Technologies
          </h2>
          <p className="text-body-lg text-text-secondary">
            Every component is chosen for performance, reliability, and scalability. No experimental or unproven dependencies.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {techCategories.map((category, catIndex) => (
            <Card key={category.title} variant="elevated" padding="lg" hover className="group">
              <div className="flex items-center gap-3 mb-6">
                <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", `bg-${category.color}/10`)}>
                  <category.icon className={cn("w-6 h-6", `text-${category.color}-light`)} />
                </div>
                <div>
                  <h3 className="text-heading-md font-semibold text-text-primary">{category.title}</h3>
                  <p className="text-body-sm text-text-secondary">{category.technologies.length} technologies</p>
                </div>
              </div>

              <div className="space-y-3">
                {category.technologies.map((tech, techIndex) => (
                  <div
                    key={tech.name}
                    className="flex items-center justify-between p-3 bg-background-card/50 rounded-xl border border-border/50 hover:border-primary/30 transition-all duration-200 group-hover:translate-x-1"
                    style={{ animationDelay: `${(catIndex * 6 + techIndex) * 30}ms` }}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", `bg-${category.color}/10`)}>
                        <Code className={cn("w-4 h-4", `text-${category.color}-light`)} />
                      </div>
                      <div>
                        <div className="font-medium text-text-primary">{tech.name}</div>
                        <div className="text-body-sm text-text-secondary">{tech.description}</div>
                      </div>
                    </div>
                    <Badge variant="neutral" size="sm">{tech.category}</Badge>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>

        <div className="mt-16">
          <Card variant="glass" padding="xl" className="text-center">
            <div className="max-w-3xl mx-auto">
              <h3 className="text-heading-lg font-semibold text-text-primary mb-4">Designed for Production Scale</h3>
              <p className="text-body-lg text-text-secondary mb-8">
                Horizontal scaling, database connection pooling, Redis caching, structured logging, and comprehensive monitoring
                are built into the architecture from day one.
              </p>
              <div className="grid sm:grid-cols-3 gap-8 text-center">
                <div>
                  <div className="text-display-md font-bold text-primary-light">Horizontal</div>
                  <div className="text-body-sm text-text-secondary">Stateless services scale horizontally</div>
                </div>
                <div>
                  <div className="text-display-md font-bold text-success-light">Observable</div>
                  <div className="text-body-sm text-text-secondary">Prometheus metrics + Sentry errors</div>
                </div>
                <div>
                  <div className="text-display-md font-bold text-warning-light">Secure</div>
                  <div className="text-body-sm text-text-secondary">JWT auth, rate limiting, encryption</div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}



