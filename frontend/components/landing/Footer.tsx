"use client";

import Link from "next/link";
import { Shield, Car, Zap, MapPin, Github, Twitter, Linkedin, Mail, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const footerLinks = {
  product: [
    { label: "Dynamic Speed Intelligence", href: "#speed" },
    { label: "AI Hazard Detection", href: "#hazards" },
    { label: "V2V Communication", href: "#v2v" },
    { label: "Risk Assessment", href: "#risk" },
    { label: "Authority Dashboard", href: "#authority" },
  ],
  technology: [
    { label: "AI & Computer Vision", href: "#ai" },
    { label: "Backend Architecture", href: "#backend" },
    { label: "IoT & Hardware", href: "#hardware" },
    { label: "Maps & Geospatial", href: "#maps" },
    { label: "Security", href: "#security" },
  ],
  company: [
    { label: "About Us", href: "/about" },
    { label: "Careers", href: "/careers" },
    { label: "Blog", href: "/blog" },
    { label: "Press", href: "/press" },
    { label: "Contact", href: "/contact" },
  ],
  resources: [
    { label: "Documentation", href: "/docs" },
    { label: "API Reference", href: "/api-docs" },
    { label: "GitHub", href: "https://github.com/roadguard360" },
    { label: "Community", href: "/community" },
    { label: "Status", href: "/status" },
  ],
};

export function Footer() {
  return (
    <footer className="bg-background-elevated border-t border-border">
      <div className="max-w-7xl mx-auto px-6 py-16 lg:py-24">
        <div className="grid lg:grid-cols-6 gap-8 lg:gap-12 mb-16">
          <div className="lg:col-span-2 space-y-6">
            <Link href="/" className="flex items-center gap-2.5" aria-label="ROADGUARD 360 Home">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary-dark flex items-center justify-center">
                <Shield className="w-5 h-5 text-white" />
              </div>
              <span className="text-heading-lg font-bold text-text-primary">ROADGUARD 360</span>
            </Link>
            <p className="text-body-md text-text-secondary max-w-xs">
              Making every road safer with intelligent technology. AI-powered hazard detection,
              predictive speed intelligence, and vehicle-to-vehicle communication for rural roads and highways.
            </p>
            <div className="flex items-center gap-4">
              <a href="https://github.com/roadguard360" target="_blank" rel="noopener noreferrer" className="text-text-muted hover:text-text-primary transition-colors" aria-label="GitHub">
                <Github className="w-5 h-5" />
              </a>
              <a href="https://twitter.com/roadguard360" target="_blank" rel="noopener noreferrer" className="text-text-muted hover:text-text-primary transition-colors" aria-label="Twitter">
                <Twitter className="w-5 h-5" />
              </a>
              <a href="https://linkedin.com/company/roadguard360" target="_blank" rel="noopener noreferrer" className="text-text-muted hover:text-text-primary transition-colors" aria-label="LinkedIn">
                <Linkedin className="w-5 h-5" />
              </a>
              <a href="mailto:contact@roadguard360.com" className="text-text-muted hover:text-text-primary transition-colors" aria-label="Email">
                <Mail className="w-5 h-5" />
              </a>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-text-primary mb-4">Product</h4>
            <ul className="space-y-3">
              {footerLinks.product.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="text-body-md text-text-secondary hover:text-primary-light transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-text-primary mb-4">Technology</h4>
            <ul className="space-y-3">
              {footerLinks.technology.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="text-body-md text-text-secondary hover:text-primary-light transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-text-primary mb-4">Company</h4>
            <ul className="space-y-3">
              {footerLinks.company.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="text-body-md text-text-secondary hover:text-primary-light transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-text-primary mb-4">Resources</h4>
            <ul className="space-y-3">
              {footerLinks.resources.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    target={link.href.startsWith("http") ? "_blank" : undefined}
                    rel={link.href.startsWith("http") ? "noopener noreferrer" : undefined}
                    className="text-body-md text-text-secondary hover:text-primary-light transition-colors flex items-center gap-2"
                  >
                    {link.label}
                    {link.href.startsWith("http") && <ArrowRight className="w-3.5 h-3.5" />}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-border">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
            <p className="text-body-sm text-text-muted">
              © 2024 ROADGUARD 360. All rights reserved. Building safer roads through intelligence.
            </p>
            <div className="flex items-center gap-6 text-body-sm text-text-muted">
              <Link href="/privacy" className="hover:text-text-primary transition-colors">Privacy Policy</Link>
              <Link href="/terms" className="hover:text-text-primary transition-colors">Terms of Service</Link>
              <Link href="/cookies" className="hover:text-text-primary transition-colors">Cookie Policy</Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}



