import { FOOTER_COLUMNS } from "../../data/landingData";
import { BrandLogo } from "../ui/Icons";

export function Footer() {
  return (
    <footer className="w-full bg-surface-container-low/90 backdrop-blur-md relative z-10 mt-auto border-t border-card-border shadow-[0_-1px_12px_rgba(8,127,112,0.03)]">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-12 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-12">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <BrandLogo size={28} />
              <span className="text-[20px] font-semibold tracking-tight text-on-surface">
                Sindhi Voice
              </span>
            </div>
            <p className="text-[13px] leading-[1.65] text-on-surface-variant m-0">
              An AI-powered, voice-first translator that helps people communicate naturally across Indian languages.
            </p>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <div key={column.heading}>
              <h2 className="text-[16px] font-semibold text-on-surface mb-4 mt-0">
                {column.heading}
              </h2>
              <ul className="space-y-2.5 list-none m-0 p-0 text-[13px] text-on-surface-variant">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <a
                      className="text-on-surface-variant hover:text-primary no-underline transition-colors"
                      href={link.href}
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="pt-8 border-t border-surface-container flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-on-surface-variant">
          <p className="m-0">© 2026 Sindhi Voice. All rights reserved.</p>
          <span className="text-[10px] font-bold tracking-[0.08em] uppercase text-secondary">
            Prototype · v1.0
          </span>
        </div>
      </div>
    </footer>
  );
}
