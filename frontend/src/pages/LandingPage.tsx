import { useEffect, useState } from "react";
import { NAV_ITEMS } from "../data/landingData";
import type { Language } from "../services/languageService";
import type { ResolvedColorScheme } from "../types/landing";
import { Footer } from "../components/layout/Footer";
import { Navbar } from "../components/layout/Navbar";
import { ComparisonSection } from "../components/sections/ComparisonSection";
import { CtaSection } from "../components/sections/CtaSection";
import { HeroSection } from "../components/sections/HeroSection";
import { HowItWorksSection } from "../components/sections/HowItWorksSection";
import { LanguagesSection } from "../components/sections/LanguagesSection";
import { LiveSandboxSection } from "../components/sections/LiveSandboxSection";
import { ScenariosSection } from "../components/sections/ScenariosSection";

interface LandingPageProps {
  languages: Language[];
  loading: boolean;
  error: string;
  onRetryLanguages: () => Promise<void>;
  onOpenWorkspace: () => void;
  resolvedScheme: ResolvedColorScheme;
  onToggleTheme: () => void;
}

export function LandingPage({
  languages,
  loading,
  error,
  onRetryLanguages,
  onOpenWorkspace,
  resolvedScheme,
  onToggleTheme,
}: LandingPageProps) {
  const [activeSection, setActiveSection] = useState("platform");

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;

    const observedIds = NAV_ITEMS.map((item) => item.id);
    const elements = observedIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible?.target.id) {
          setActiveSection(visible.target.id);
        }
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: 0 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="bg-surface text-on-surface min-h-dvh relative flex flex-col overflow-x-clip">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-on-primary focus:shadow-lg focus:no-underline"
        href="#main-content"
      >
        Skip to main content
      </a>

      {/* Fixed Atmospheric Ambient Glows */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-[20%] left-1/2 -translate-x-1/2 w-[min(900px,110vw)] h-[500px] bg-secondary-fixed/25 dark:bg-[#358D82]/18 rounded-full blur-[140px]" />
        <div className="absolute top-[40%] -right-[15%] size-[600px] bg-primary-fixed/20 dark:bg-[#003031]/45 rounded-full blur-[160px]" />
      </div>

      <Navbar
        activeSection={activeSection}
        onOpenWorkspace={onOpenWorkspace}
        onSelectSection={setActiveSection}
        resolvedScheme={resolvedScheme}
        onToggleTheme={onToggleTheme}
      />

      <main className="w-full pt-20 relative z-10 flex-1" id="main-content" tabIndex={-1}>
        <HeroSection onOpenWorkspace={onOpenWorkspace} />
        <LiveSandboxSection />
        <HowItWorksSection />
        <ScenariosSection />
        <ComparisonSection />
        <LanguagesSection
          error={error}
          languages={languages}
          loading={loading}
          onRetry={onRetryLanguages}
        />
        <CtaSection onOpenWorkspace={onOpenWorkspace} />
      </main>

      <Footer />
    </div>
  );
}
