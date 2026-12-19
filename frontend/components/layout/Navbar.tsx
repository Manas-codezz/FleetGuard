"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Menu, X, Car, Zap, MapPin } from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";

const navItems = [
  { href: "#platform", label: "Platform" },
  { href: "#features", label: "Features" },
  { href: "#technology", label: "Technology" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#impact", label: "Impact" },
  { href: "#faq", label: "FAQ" },
];

export function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-all duration-300",
        isScrolled
          ? "bg-background/95 backdrop-blur-md border-b border-border"
          : "bg-transparent"
      )}
    >
      <nav className="max-w-7xl mx-auto px-6" aria-label="Main navigation">
        <div className="flex items-center justify-between h-16 lg:h-20">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Fleet Guard home">
            <BrandMark />
            <span className="text-heading-lg font-bold text-text-primary">Fleet Guard</span>
          </Link>

          <div className="hidden lg:flex items-center gap-8">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-body-md text-text-secondary hover:text-text-primary transition-colors font-medium"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="hidden lg:flex items-center gap-3">
            <Link href="/dashboard" className="text-body-md text-text-secondary hover:text-text-primary transition-colors font-medium">
              Dashboard
            </Link>
            <Button variant="primary" size="md" asChild>
              <Link href="/dashboard">Open Fleet Guard</Link>
            </Button>
          </div>

          <button
            className="lg:hidden p-2 text-text-secondary hover:text-text-primary"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </nav>

      {isMobileMenuOpen && (
        <div className="lg:hidden border-t border-border bg-background animate-slide-down">
          <div className="px-6 py-4 space-y-4">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="block text-body-md text-text-secondary hover:text-text-primary transition-colors font-medium"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {item.label}
              </Link>
            ))}
            <div className="flex flex-col gap-3 pt-4 border-t border-border">
              <Link href="/dashboard" className="text-center text-body-md text-text-secondary hover:text-text-primary transition-colors font-medium" onClick={() => setIsMobileMenuOpen(false)}>
                Dashboard
              </Link>
              <Button variant="primary" size="md" className="w-full" asChild>
                <Link href="/dashboard" onClick={() => setIsMobileMenuOpen(false)}>Open Fleet Guard</Link>
              </Button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}



