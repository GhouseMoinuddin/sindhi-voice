import { WORKFLOW_STEPS } from "../../data/landingData";
import { Icon } from "../ui/Icons";

export function HowItWorksSection() {
  return (
    <section className="w-full px-5 sm:px-6 lg:px-12 py-20 lg:py-28" id="how-it-works">
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-14">
          <span className="text-[10px] font-bold text-primary uppercase tracking-[0.12em]">
            Architectural Foundation
          </span>
          <h2 className="font-serif text-[clamp(1.75rem,1.35rem+1.4vw,2.5rem)] font-semibold text-on-surface mt-2 mb-0 tracking-tight leading-[1.2] text-balance">
            Communication Without Boundaries
          </h2>
          <p className="text-[18px] leading-[1.65] text-on-surface-variant mt-3 mb-0 text-pretty">
            Voice isn't just words—it is breath, tempo, and cultural intention. We designed
            Sindhi Voice to translate the emotion and respect woven into regional speech.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {WORKFLOW_STEPS.map((step) => (
            <article
              className="group bg-surface-container-lowest p-8 rounded-2xl border border-card-border shadow-sm hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300 flex flex-col justify-between"
              key={step.number}
            >
              <div>
                <div className="flex items-center justify-between mb-8">
                  <span
                    aria-hidden="true"
                    className="font-serif text-[40px] leading-none font-semibold italic text-primary/30 group-hover:text-primary transition-colors"
                  >
                    {step.number}
                  </span>
                  <div
                    aria-hidden="true"
                    className="size-12 rounded-xl bg-surface-container flex items-center justify-center text-primary"
                  >
                    <Icon name={step.icon} size={24} />
                  </div>
                </div>
                <h3 className="text-[20px] font-semibold text-on-surface mt-0 mb-3 leading-[1.35]">
                  {step.title}
                </h3>
                <p className="text-[15px] text-on-surface-variant leading-[1.65] m-0">
                  {step.description}
                </p>
              </div>

              <div className="mt-8 pt-4">
                <span className="text-[10px] font-bold text-primary uppercase font-mono tracking-[0.06em]">
                  {step.footerTag}
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
