import { Icon } from "../ui/Icons";

interface CtaSectionProps {
  onOpenWorkspace: () => void;
}

export function CtaSection({ onOpenWorkspace }: CtaSectionProps) {
  return (
    <section className="w-full px-5 sm:px-6 lg:px-12 py-20 lg:py-28">
      <div className="max-w-5xl mx-auto rounded-3xl bg-gradient-to-br from-[#087f70] via-[#006458] to-[#004e45] dark:from-[#003031] dark:via-[#011B1D] dark:to-[#095D54] dark:border dark:border-[#293234] p-10 lg:p-16 text-center text-white shadow-[0_28px_60px_-18px_rgba(0,100,88,0.35)] dark:shadow-[0_28px_64px_-18px_rgba(53,141,130,0.32)] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 size-80 bg-secondary-fixed/20 dark:bg-[#358D82]/25 rounded-full blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 size-80 bg-surface-bright/20 dark:bg-[#47A094]/18 rounded-full blur-3xl"
        />

        <div className="relative z-10 max-w-3xl mx-auto flex flex-col items-center">
          <span className="text-[10px] font-semibold text-[#70f9db] dark:text-[#47A094] uppercase tracking-[0.14em] font-mono">
            The Future of Voice Is Fluid
          </span>
          <h2 className="font-serif text-[clamp(1.75rem,1.35rem+1.4vw,2.5rem)] font-semibold text-white mt-4 mb-0 tracking-tight leading-[1.18] text-balance">
            Start Conversations Beyond Language.
          </h2>
          <p className="text-[18px] text-white/85 mt-4 mb-0 leading-[1.6] max-w-xl text-pretty">
            Experience real-time, context-preserving voice translation built specifically for the
            diverse cultural rhythm of India.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <a
              className="min-h-12 inline-flex items-center gap-3 px-8 py-3.5 rounded-full bg-white text-[#006458] text-[14px] font-bold no-underline shadow-lg hover:scale-[1.03] active:scale-[0.97] transition-all"
              href="#conversation-workspace"
              onClick={(event) => {
                event.preventDefault();
                onOpenWorkspace();
              }}
            >
              <Icon name="mic" size={20} />
              <span>Start Free Conversation</span>
            </a>
            <a
              className="min-h-12 inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-white/15 border border-white/20 text-white text-[14px] font-semibold no-underline hover:bg-white/25 transition-all"
              href="#how-it-works"
            >
              <span>Explore the Experience</span>
              <Icon name="east" size={18} />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
