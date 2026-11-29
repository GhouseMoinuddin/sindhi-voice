import { BrandLogo, Icon } from "../components/ui/Icons";
import type { ResolvedColorScheme } from "../types/landing";

interface ModeSelectionProps {
  onOpenRemote: () => void;
  onOpenInPerson: () => void;
  onBackToLanding: () => void;
  onToggleTheme: () => void;
  resolvedScheme: ResolvedColorScheme;
}

export function ModeSelection({
  onOpenRemote,
  onOpenInPerson,
  onBackToLanding,
  onToggleTheme,
  resolvedScheme,
}: ModeSelectionProps) {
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
          <button
            aria-label="Back to landing page"
            className="inline-flex items-center gap-2 rounded-full border-0 bg-transparent p-2 text-on-surface-variant transition-all hover:bg-surface-container hover:text-on-surface"
            onClick={onBackToLanding}
            type="button"
          >
            <Icon name="arrow_back" size={20} />
          </button>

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

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6 sm:py-16" id="main-content">
        <section className="text-center max-w-3xl mx-auto mb-16">
          <p className="m-0 text-[10px] font-extrabold uppercase tracking-[0.115em] text-primary">Sindhi Voice</p>
          <h1 className="m-0 mt-3 font-serif text-[clamp(2.2rem,1.6rem+2.5vw,3.5rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-on-surface">
            Choose how you want to communicate
          </h1>
          <p className="m-0 mt-4 max-w-xl mx-auto text-[15px] font-medium leading-[1.7] text-on-surface-variant">
            Across the world or across the table — select the mode that fits your conversation.
          </p>
        </section>

        <section className="grid grid-cols-1 gap-6 md:grid-cols-2 max-w-4xl mx-auto" aria-labelledby="modes-title">
          <div id="modes-title" className="sr-only">Communication modes</div>

          <article
            className="group relative rounded-3xl border border-card-border bg-surface-container-lowest p-7 sm:p-9 shadow-[0_10px_28px_rgba(0,83,72,0.055)] transition-all duration-300 hover:border-primary/30 hover:shadow-[0_16px_40px_rgba(8,127,112,0.12)]"
            onClick={onOpenRemote}
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onOpenRemote(); }}
            role="button"
            aria-label="Open Remote Conversation mode"
          >
            <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
            <div className="relative flex flex-col h-full">
              <div className="inline-flex items-center justify-center size-14 shrink-0 rounded-2xl bg-primary/10 text-primary mb-5 group-hover:scale-105 transition-transform duration-300">
                <Icon name="commute" size={28} />
              </div>
              <h2 className="m-0 font-serif text-[23px] font-semibold tracking-[-0.04em] text-on-surface mb-3">Remote Conversation</h2>
              <p className="m-0 mb-6 text-[14px] font-medium leading-[1.65] text-on-surface-variant flex-1">
                Talk with someone in another location. Create a room, share the link, and converse in your languages.
              </p>
              <ul className="space-y-2.5 text-sm font-medium text-on-surface-variant mb-6">
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> Create or join a conversation room</li>
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> Share via link or room code</li>
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> Real-time voice translation</li>
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> Two participants, any languages</li>
              </ul>
              <div className="inline-flex items-center gap-2 rounded-full border border-card-border bg-transparent px-4 py-2.5 text-sm font-extrabold text-primary transition-all hover:bg-surface-container hover:text-on-surface group-hover:bg-primary group-hover:text-on-primary">
                <span>Start remote conversation</span>
                <Icon name="arrow_downward" size={18} />
              </div>
            </div>
          </article>

          <article
            className="group relative rounded-3xl border border-card-border bg-surface-container-lowest p-7 sm:p-9 shadow-[0_10px_28px_rgba(0,83,72,0.055)] transition-all duration-300 hover:border-primary/30 hover:shadow-[0_16px_40px_rgba(8,127,112,0.12)]"
            onClick={onOpenInPerson}
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onOpenInPerson(); }}
            role="button"
            aria-label="Open In-Person Conversation mode"
          >
            <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
            <div className="relative flex flex-col h-full">
              <div className="inline-flex items-center justify-center size-14 shrink-0 rounded-2xl bg-primary/10 text-primary mb-5 group-hover:scale-105 transition-transform duration-300">
                <Icon name="storefront" size={28} />
              </div>
              <h2 className="m-0 font-serif text-[23px] font-semibold tracking-[-0.04em] text-on-surface mb-3">In-Person Conversation</h2>
              <p className="m-0 mb-6 text-[14px] font-medium leading-[1.65] text-on-surface-variant flex-1">
                Translate conversations between people physically together. Use one device or two.
              </p>
              <ul className="space-y-2.5 text-sm font-medium text-on-surface-variant mb-6">
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> One device: shared microphone</li>
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> Two devices: local room</li>
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> Automatic language detection</li>
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> Regional dialect support</li>
              </ul>
              <div className="inline-flex items-center gap-2 rounded-full border border-card-border bg-transparent px-4 py-2.5 text-sm font-extrabold text-primary transition-all hover:bg-surface-container hover:text-on-surface group-hover:bg-primary group-hover:text-on-primary">
                <span>Start in-person conversation</span>
                <Icon name="arrow_downward" size={18} />
              </div>
            </div>
          </article>
        </section>

        <section className="mt-16 max-w-3xl mx-auto text-center">
          <p className="m-0 text-[12px] font-semibold leading-5 text-on-surface-variant">
            Telugu ↔ Hindi translation available today. Other scheduled languages ready for future support.
          </p>
        </section>
      </main>
    </div>
  );
}