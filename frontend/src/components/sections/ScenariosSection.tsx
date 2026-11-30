import { SCENARIO_CARDS } from "../../data/landingData";
import { Icon } from "../ui/Icons";

export function ScenariosSection() {
  return (
    <section
      className="w-full px-5 sm:px-6 lg:px-12 py-20 bg-surface-container-low/40 dark:bg-[#02040C]"
      id="use-cases"
    >
      <div className="max-w-6xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-[10px] font-bold text-primary uppercase tracking-[0.12em]">
            Ground-Truth Scenarios
          </span>
          <h2 className="font-serif text-[clamp(1.625rem,1.35rem+0.9vw,2rem)] font-medium text-on-surface mt-2 mb-0 text-balance leading-[1.24]">
            Engineered for Daily Encounters
          </h2>
          <p className="text-[15px] leading-[1.65] text-on-surface-variant mt-3 mb-0 text-pretty">
            From bustling street bazaars to clinical consultations, conversational nuances matter
            most in moments where every phrase carries weight.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {SCENARIO_CARDS.map((scenario) => (
            <article
              className="bg-surface-container-lowest rounded-2xl border border-card-border p-8 shadow-sm hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/5 transition-all duration-200 flex flex-col justify-between"
              key={scenario.kicker}
            >
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div
                    aria-hidden="true"
                    className="size-10 rounded-full bg-surface-container flex items-center justify-center text-primary shrink-0"
                  >
                    <Icon name={scenario.icon} size={20} />
                  </div>
                  <span className="text-[10px] font-semibold text-on-surface-variant uppercase tracking-[0.08em] font-mono">
                    {scenario.kicker}
                  </span>
                </div>

                <h3 className="text-[20px] font-semibold text-on-surface m-0 leading-[1.35]">
                  {scenario.title}
                </h3>
                <p className="text-[15px] text-on-surface-variant mt-2 mb-0 leading-[1.65]">
                  {scenario.description}
                </p>

                <div className="mt-6 p-4 rounded-xl bg-surface-container-low dark:bg-[#011B1D] border border-card-border flex flex-col gap-2">
                  {scenario.dialogues.map((line) => (
                    <div
                      className="flex items-baseline gap-2 text-[13px] leading-[1.55] text-on-surface"
                      key={line.speakerCode}
                    >
                      <span
                        className={`text-[10px] font-bold tracking-[0.04em] shrink-0 ${
                          line.tone === "primary" ? "text-primary" : "text-secondary"
                        }`}
                      >
                        {line.speakerCode}
                      </span>
                      <span lang={line.langTag}>{line.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex items-center gap-2 text-primary text-[11px] font-semibold">
                <Icon name="check_circle" size={16} />
                <span>{scenario.footerNote}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
