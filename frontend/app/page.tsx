import { Navbar } from "@/components/layout/Navbar";
import { Hero } from "@/components/landing/Hero";
import { PlatformOverview } from "@/components/landing/PlatformOverview";
import { FeaturesShowcase } from "@/components/landing/FeaturesShowcase";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Technology } from "@/components/landing/Technology";
import { DashboardPreview } from "@/components/landing/DashboardPreview";
import { Impact } from "@/components/landing/Impact";
import { FAQ } from "@/components/landing/FAQ";
import { FinalCTA } from "@/components/landing/FinalCTA";
import { Footer } from "@/components/landing/Footer";

export default function HomePage() {
  return (
    <main className="page-container min-h-screen">
      <Navbar />
      <div className="pt-16 lg:pt-20">
        <Hero />
        <PlatformOverview />
        <FeaturesShowcase />
        <HowItWorks />
        <Technology />
        <DashboardPreview />
        <Impact />
        <FAQ />
        <FinalCTA />
        <Footer />
      </div>
    </main>
  );
}



