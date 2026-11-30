import { COMPARISON_FEATURES, COMPARISON_METRICS } from "../../data/landingData";
import { Icon } from "../ui/Icons";

export function ComparisonSection() {
  return (
    <section className="w-full px-5 sm:px-6 lg:px-12 py-20 lg:py-28">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5 flex flex-col gap-5">
            <span className="text-[10px] font-bold text-primary uppercase tracking-[0.12em]">
              Linguistic Depth
            </span>
            <h2 className="font-serif text-[clamp(1.625rem,1.35rem+0.9vw,2rem)] font-medium text-on-surface tracking-tight leading-[1.24] m-0 text-balance">
              Beyond Word-for-Word Translation
            </h2>
            <p className="text-[18px] text-on-surface-variant leading-[1.65] m-0 text-pretty">
              Conventional machine translation strips away cultural respect, converts friendly
              idioms into awkward sentences, and flattens vocal tone.
            </p>

            <div className="space-y-4 pt-2">
              {COMPARISON_FEATURES.map((feature) => (
                <div className="flex items-start gap-3" key={feature.title}>
                  <span className="text-primary mt-0.5 shrink-0">
                    <Icon name="verified" size={20} />
                  </span>
                  <div>
                    <div className="text-[16px] font-semibold text-on-surface">
                      {feature.title}
                    </div>
                    <p className="text-[13px] text-on-surface-variant mt-1 mb-0 leading-[1.55]">
                      {feature.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl border border-card-border p-6 lg:p-8 shadow-xl shadow-primary/5">
            <div className="flex items-center justify-between gap-4 pb-6 mb-2">
              <h3 className="text-[16px] font-semibold text-on-surface m-0">
                Architecture Comparison
              </h3>
              <span className="text-[10px] font-bold text-primary font-mono uppercase tracking-[0.08em]">
                Side-By-Side Nuance
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Standard MT Engine */}
              <div className="p-5 rounded-xl bg-surface-container-high/45 dark:bg-[#17181A] border border-card-border flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-3.5 text-[12px] font-semibold text-on-surface">
                    <span className="text-error inline-flex">
                      <Icon name="cancel" size={20} />
                    </span>
                    <span>Standard MT Engine</span>
                  </div>
                  <div className="text-on-surface-variant text-[10px] font-bold uppercase tracking-[0.06em]">
                    Original Telugu:
                  </div>
                  <p className="text-[15px] text-on-surface mt-1 mb-0 font-medium leading-[1.55]" lang="te">
                    “మీరు కాస్త చూసి మాట్లాడండి.”
                  </p>
                  <div className="mt-4 text-on-surface-variant text-[10px] font-bold uppercase tracking-[0.06em]">
                    Literal Output:
                  </div>
                  <p className="text-[15px] text-error mt-1 mb-0 font-medium leading-[1.55]" lang="hi">
                    “आप थोड़ा देखकर बात करो।”
                  </p>
                  <p className="text-[13px] text-on-surface-variant mt-2 mb-0 italic leading-[1.5]">
                    Critical Error: Converted respectful warning into an accidental informal insult
                    ('karo' instead of 'kijiye').
                  </p>
                </div>
                <div className="mt-6 pt-3 text-on-surface-variant text-[11px] font-semibold">
                  Register: Flattened / Impolite
                </div>
              </div>

              {/* Sindhi Voice Engine */}
              <div className="p-5 rounded-xl bg-surface-container-low dark:bg-[#011B1D] border border-card-border flex flex-col justify-between shadow-sm">
                <div>
                  <div className="flex items-center gap-2 mb-3.5 text-[12px] font-semibold text-primary">
                    <Icon name="check_circle" size={20} />
                    <span>Sindhi Voice Engine</span>
                  </div>
                  <div className="text-on-surface-variant text-[10px] font-bold uppercase tracking-[0.06em]">
                    Original Telugu:
                  </div>
                  <p className="text-[15px] text-on-surface mt-1 mb-0 font-medium leading-[1.55]" lang="te">
                    “మీరు కాస్త చూసి మాట్లాడండి.”
                  </p>
                  <div className="mt-4 text-primary text-[10px] font-bold uppercase tracking-[0.06em]">
                    Nuanced Synthesis:
                  </div>
                  <p className="text-[15px] text-primary mt-1 mb-0 font-semibold leading-[1.55]" lang="hi">
                    “आप कृपया सोच-समझकर बात कीजिए।”
                  </p>
                  <p className="text-[13px] text-on-surface-variant mt-2 mb-0 italic leading-[1.5]">
                    Preserved: Honorific request ('kripya / kijiye') with appropriate social
                    gravity intact.
                  </p>
                </div>
                <div className="mt-6 pt-3 text-primary text-[11px] font-semibold">
                  Register: Culturally Fluent &amp; Respectful
                </div>
              </div>
            </div>

            <div className="mt-6 p-4 rounded-xl bg-surface-container border border-card-border flex flex-wrap items-center justify-between gap-3 font-mono text-xs text-on-surface-variant">
              {COMPARISON_METRICS.map((metric) => (
                <span key={metric.label}>
                  {metric.label} <strong className="text-primary font-bold">{metric.value}</strong>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
