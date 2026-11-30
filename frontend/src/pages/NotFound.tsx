import { BrandLogo, Icon } from "../components/ui/Icons";
import type { ResolvedColorScheme } from "../types/landing";

interface NotFoundProps {
  onBackToHome: () => void;
  onToggleTheme: () => void;
  resolvedScheme: ResolvedColorScheme;
}

export function NotFound({
  onBackToHome,
  onToggleTheme,
  resolvedScheme,
}: NotFoundProps) {
  return (
    <div className="min-h-dvh bg-surface text-on-surface flex flex-col overflow-x-hidden">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-on-primary focus:shadow-lg focus:no-underline"
        href="#main-content"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-card-border bg-surface/90 backdrop-blur-xl">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="inline-flex min-w-0 items-center gap-2.5 border-0 bg-transparent p-0 text-left text-inherit">
            <BrandLogo size={31} />
            <span className="grid min-w-0 gap-0.5">
              <strong className="truncate text-sm font-extrabold tracking-tight">Sindhi Voice</strong>
              <small className="hidden text-[8px] font-extrabold uppercase tracking-[0.1em] text-primary sm:block">Multilingual Communication</small>
            </span>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              aria-label={`Switch to ${resolvedScheme === "light" ? "dark" : "light"} theme`}
              aria-pressed={resolvedScheme === "dark"}
              className="grid size-9 place-items-center rounded-full border-0 bg-surface-container text-on-surface-variant transition-all hover:-translate-y-0.5 hover:bg-surface-container-high hover:text-on-surface"
              onClick={onToggleTheme}
              type="button"
            >
              <Icon name={resolvedScheme === "light" ? "dark_mode" : "light_mode"} size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6 sm:py-24 flex flex-col items-center justify-center" id="main-content">
        <div className="text-center animate-scale-in">
          <div className="inline-flex items-center justify-center size-24 shrink-0 rounded-full bg-primary/10 text-primary mb-8">
            <span className="text-6xl font-extrabold tracking-tight">404</span>
          </div>

          <h1 className="m-0 font-serif text-[clamp(2rem,1.5rem+2vw,3rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-on-surface mb-4">
            Oops! Lost in translation? 🤔
          </h1>

          <p className="m-0 max-w-xl mx-auto text-[16px] font-medium leading-[1.65] text-on-surface-variant mb-10">
            The page you&apos;re looking for doesn&apos;t exist. It may have been moved or the URL may be incorrect.
          </p>

          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-2.5 min-h-12 px-8 py-3.5 rounded-full bg-primary text-on-primary text-[14px] font-extrabold tracking-[0.015em] no-underline shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
          >
            <Icon name="home" size={20} />
            <span>Back to Home</span>
          </button>
        </div>
      </main>

      <footer className="w-full bg-surface-container-low/90 backdrop-blur-md relative z-10 mt-auto border-t border-card-border shadow-[0_-1px_12px_rgba(8,127,112,0.03)]">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-12 py-8 text-center">
          <p className="m-0 text-[12px] font-medium text-on-surface-variant">
            © 2026 Sindhi Voice. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}