import { useState } from "react";
import { NAV_ITEMS } from "../../data/landingData";
import type { ResolvedColorScheme } from "../../types/landing";
import { BrandLogo, Icon } from "../ui/Icons";

interface NavbarProps {
  activeSection: string;
  onOpenWorkspace: () => void;
  onSelectSection: (sectionId: string) => void;
  resolvedScheme: ResolvedColorScheme;
  onToggleTheme: () => void;
}

export function Navbar({
  activeSection,
  onOpenWorkspace,
  onSelectSection,
  resolvedScheme,
  onToggleTheme,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (sectionId: string) => {
    onSelectSection(sectionId);
    setMobileMenuOpen(false);
  };

  return (
    <header className="fixed top-0 inset-x-0 z-50 glass-navbar border-b border-white/70 dark:border-[#293234] shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_8px_32px_-12px_rgba(0,100,88,0.12)] dark:shadow-[inset_0_1px_0_rgba(71,160,148,0.14),0_10px_36px_-12px_rgba(1,0,9,0.85)]">
      <div className="min-h-20 max-w-7xl mx-auto px-5 sm:px-6 lg:px-12 flex items-center justify-between gap-4">
        <a
          className="inline-flex items-center gap-3.5 py-1 rounded-lg text-inherit no-underline"
          href="#platform"
          onClick={() => handleNavClick("platform")}
        >
          <span className="size-9 shrink-0 grid place-items-center">
            <BrandLogo size={34} />
          </span>
          <span className="flex flex-col">
            <span className="text-[20px] font-semibold tracking-tight text-on-surface leading-none">
              Sindhi Voice
            </span>
            <span className="text-[10px] font-bold tracking-[0.14em] uppercase text-primary mt-1 leading-none">
              Multilingual AI
            </span>
          </span>
        </a>

        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center p-1.5 rounded-full bg-white/45 dark:bg-[#17181A]/75 backdrop-blur-md border border-white/75 dark:border-[#293234] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[inset_0_1px_0_rgba(71,160,148,0.08)]"
        >
          <ul className="flex items-center gap-1 list-none m-0 p-0">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <li key={item.id}>
                  <a
                    aria-current={isActive ? "page" : undefined}
                    className={`inline-flex items-center px-4 py-2 rounded-full text-[13.5px] tracking-[0.015em] no-underline transition-all duration-200 ${
                      isActive
                        ? "bg-white/90 dark:bg-[#003031] text-primary font-bold shadow-[0_2px_10px_rgba(0,100,88,0.08)] dark:border dark:border-[#47A094]/30"
                        : "text-on-surface-variant font-semibold hover:text-on-surface hover:bg-white/55 dark:hover:bg-[#17181A]"
                    }`}
                    href={item.href}
                    onClick={(event) => {
                      if (item.id === "workspace") {
                        event.preventDefault();
                        setMobileMenuOpen(false);
                        onOpenWorkspace();
                        return;
                      }
                      handleNavClick(item.id);
                    }}
                  >
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <button
            aria-label={
              resolvedScheme === "dark"
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
            aria-pressed={resolvedScheme === "dark"}
            className="min-w-10 min-h-10 rounded-full bg-white/60 dark:bg-[#17181A]/85 backdrop-blur-md hover:bg-white/90 dark:hover:bg-[#003031] border border-white/80 dark:border-[#293234] text-on-surface-variant hover:text-on-surface flex items-center justify-center cursor-pointer shadow-sm transition-all active:scale-95"
            onClick={onToggleTheme}
            type="button"
          >
            <Icon
              name={resolvedScheme === "dark" ? "light_mode" : "dark_mode"}
              size={19}
            />
          </button>

          <a
            className="hidden sm:inline-flex items-center justify-center min-h-10 px-5 py-2.5 rounded-full bg-primary-container/95 dark:bg-[#095D54] backdrop-blur-md text-on-primary-container dark:text-[#F5F7F6] text-[14px] font-semibold tracking-[0.015em] no-underline shadow-[0_8px_28px_-6px_rgba(8,127,112,0.34)] dark:shadow-[0_8px_24px_-6px_rgba(53,141,130,0.35)] hover:bg-primary dark:hover:bg-[#358D82] hover:text-on-primary dark:hover:text-[#010009] active:scale-[0.98] transition-all duration-200"
            href="#conversation-workspace"
            onClick={(event) => {
              event.preventDefault();
              onOpenWorkspace();
            }}
          >
            Start Conversation
          </a>

          <div
            aria-hidden="true"
            className="size-9 rounded-full bg-primary dark:bg-[#095D54] text-on-primary dark:text-[#F5F7F6] dark:border dark:border-[#47A094]/35 flex items-center justify-center shadow-sm shrink-0"
          >
            <Icon name="person" size={18} />
          </div>

          <button
            aria-controls="mobile-primary-nav"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="lg:hidden min-w-10 min-h-10 rounded-full bg-white/60 dark:bg-[#17181A]/85 backdrop-blur-md hover:bg-white/90 dark:hover:bg-[#003031] border border-white/80 dark:border-[#293234] text-on-surface-variant hover:text-on-surface flex items-center justify-center cursor-pointer shadow-sm transition-all active:scale-95"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            type="button"
          >
            <Icon name={mobileMenuOpen ? "close" : "menu"} size={20} />
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile"
          className="lg:hidden border-t border-white/60 dark:border-[#293234] bg-white/85 dark:bg-[#0F0E13]/92 backdrop-blur-2xl backdrop-saturate-150 px-5 py-4 flex flex-col gap-1.5 shadow-lg"
          id="mobile-primary-nav"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[14px] font-semibold no-underline transition-colors ${
                  isActive
                    ? "bg-primary/10 dark:bg-[#003031] text-primary font-bold"
                    : "text-on-surface hover:bg-surface-container/70 dark:hover:bg-[#17181A] hover:text-primary"
                }`}
                href={item.href}
                onClick={(event) => {
                  if (item.id === "workspace") {
                    event.preventDefault();
                    setMobileMenuOpen(false);
                    onOpenWorkspace();
                    return;
                  }
                  handleNavClick(item.id);
                }}
              >
                <span>{item.label}</span>
                <Icon name="east" size={16} />
              </a>
            );
          })}
        </nav>
      )}
    </header>
  );
}
