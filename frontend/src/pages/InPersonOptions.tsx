import { Icon } from "../components/ui/Icons";
import type { ResolvedColorScheme } from "../types/landing";

interface InPersonOptionsProps {
  onSelectOneDevice: () => void;
  onSelectTwoDevices: () => void;
  onBack: () => void;
  onToggleTheme: () => void;
  resolvedScheme: ResolvedColorScheme;
}

export function InPersonOptions({
  onSelectOneDevice,
  onSelectTwoDevices,
  onBack,
  onToggleTheme,
  resolvedScheme,
}: InPersonOptionsProps) {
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
            aria-label="Back to mode selection"
            className="inline-flex min-w-0 items-center gap-2.5 border-0 bg-transparent p-0 text-left text-inherit transition-opacity hover:opacity-80"
            onClick={onBack}
            type="button"
          >
            <Icon name="arrow_back" size={24} />
            <span className="grid min-w-0 gap-0.5">
              <strong className="truncate text-sm font-extrabold tracking-tight">Sindhi Voice</strong>
              <small className="hidden text-[8px] font-extrabold uppercase tracking-[0.1em] text-primary sm:block">In-Person Conversation</small>
            </span>
          </button>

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

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6 sm:py-16" id="main-content">
        <div className="mb-12 text-center">
          <p className="m-0 text-[10px] font-extrabold uppercase tracking-[0.115em] text-primary">In-Person Conversation</p>
          <h1 className="m-0 mt-2 font-serif text-[clamp(1.8rem,1.3rem+1.5vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.04em] text-on-surface">
            How would you like to converse?
          </h1>
          <p className="m-0 mt-3 text-[14px] font-medium leading-[1.65] text-on-surface-variant">
            Choose the experience that fits your situation.
          </p>
        </div>

        <section className="grid grid-cols-1 gap-6 md:grid-cols-2" aria-labelledby="options-title">
          <div id="options-title" className="sr-only">Device options</div>

          <article
            className="group relative rounded-3xl border border-card-border bg-surface-container-lowest p-7 sm:p-9 shadow-[0_10px_28px_rgba(0,83,72,0.055)] transition-all duration-300 hover:border-primary/30 hover:shadow-[0_16px_40px_rgba(8,127,112,0.12)]"
            onClick={onSelectOneDevice}
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelectOneDevice(); }}
            role="button"
            aria-label="Use one device for conversation"
          >
            <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
            <div className="relative flex flex-col h-full">
              <div className="inline-flex items-center justify-center size-14 shrink-0 rounded-2xl bg-primary/10 text-primary mb-5 group-hover:scale-105 transition-transform duration-300">
                <Icon name="phone_android" size={28} />
              </div>
              <h2 className="m-0 font-serif text-[23px] font-semibold tracking-[-0.04em] text-on-surface mb-3">One Device</h2>
              <p className="m-0 mb-6 text-[14px] font-medium leading-[1.65] text-on-surface-variant flex-1">
                Share a single phone. Pass it back and forth or place it between you. The microphone captures the current speaker.
              </p>
              <ul className="space-y-2.5 text-sm font-medium text-on-surface-variant mb-6">
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> One shared microphone</li>
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> Automatic language detection</li>
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> Manual direction selector if needed</li>
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> Audio plays on the same device</li>
              </ul>
              <div className="inline-flex items-center gap-2 rounded-full border border-card-border bg-transparent px-4 py-2.5 text-sm font-extrabold text-primary transition-all hover:bg-surface-container hover:text-on-surface group-hover:bg-primary group-hover:text-on-primary">
                <span>Use one device</span>
                <Icon name="arrow_downward" size={18} />
              </div>
            </div>
          </article>

          <article
            className="group relative rounded-3xl border border-card-border bg-surface-container-lowest p-7 sm:p-9 shadow-[0_10px_28px_rgba(0,83,72,0.055)] transition-all duration-300 hover:border-primary/30 hover:shadow-[0_16px_40px_rgba(8,127,112,0.12)]"
            onClick={onSelectTwoDevices}
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelectTwoDevices(); }}
            role="button"
            aria-label="Use two devices for conversation"
          >
            <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
            <div className="relative flex flex-col h-full">
              <div className="inline-flex items-center justify-center size-14 shrink-0 rounded-2xl bg-primary/10 text-primary mb-5 group-hover:scale-105 transition-transform duration-300">
                <Icon name="devices" size={28} />
              </div>
              <h2 className="m-0 font-serif text-[23px] font-semibold tracking-[-0.04em] text-on-surface mb-3">Two Devices</h2>
              <p className="m-0 mb-6 text-[14px] font-medium leading-[1.65] text-on-surface-variant flex-1">
                Each person uses their own phone. Create a local room and join via code or link. Each microphone captures its own speaker.
              </p>
              <ul className="space-y-2.5 text-sm font-medium text-on-surface-variant mb-6">
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> Two independent microphones</li>
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> Local room via code/link</li>
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> Each device plays incoming audio</li>
                <li className="flex items-center gap-2"><Icon name="check_circle" size={16} className="text-primary" /> Reuses remote conversation infrastructure</li>
              </ul>
              <div className="inline-flex items-center gap-2 rounded-full border border-card-border bg-transparent px-4 py-2.5 text-sm font-extrabold text-primary transition-all hover:bg-surface-container hover:text-on-surface group-hover:bg-primary group-hover:text-on-primary">
                <span>Use two devices</span>
                <Icon name="arrow_downward" size={18} />
              </div>
            </div>
          </article>
        </section>

        <div className="mt-12 rounded-xl border border-card-border bg-surface-container-lowest p-5">
          <p className="m-0 text-center text-[11px] font-semibold leading-5 text-on-surface-variant">
            Both options support Telugu ↔ Hindi translation with regional dialect preferences. The translation engine is the same.
          </p>
        </div>
      </main>
    </div>
  );
}