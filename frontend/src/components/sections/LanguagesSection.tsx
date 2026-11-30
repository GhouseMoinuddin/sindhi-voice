import { useEffect, useRef, useState } from "react";
import { getLanguageMetadata } from "../../data/landingData";
import type { Language } from "../../services/languageService";
import { speakUtterancePreview, stopUtterancePreview } from "../../utils/speechPreview";
import { Icon } from "../ui/Icons";

interface LanguagesSectionProps {
  languages: Language[];
  loading: boolean;
  error: string;
  onRetry: () => Promise<void>;
}

export function LanguagesSection({
  languages,
  loading,
  error,
  onRetry,
}: LanguagesSectionProps) {
  const [playingCode, setPlayingCode] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      stopUtterancePreview();
    };
  }, []);

  const handleSampleVoice = (code: string, phrase: string, locale: string) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setPlayingCode(code);
    speakUtterancePreview(phrase, locale, 1);
    timerRef.current = window.setTimeout(() => {
      setPlayingCode(null);
    }, 2000);
  };

  return (
    <section
      className="w-full px-5 sm:px-6 lg:px-12 py-20 bg-surface-container-low/50 dark:bg-[#02040C]"
      id="languages"
    >
      <div className="max-w-6xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-[10px] font-bold text-primary uppercase tracking-[0.12em]">
            Multilingual Matrix
          </span>
          <h2 className="font-serif text-[clamp(1.625rem,1.35rem+0.9vw,2rem)] font-medium text-on-surface mt-2 mb-0 text-balance leading-[1.24]">
            Your Language. Your Voice.
          </h2>
          <p className="text-[15px] leading-[1.65] text-on-surface-variant mt-3 mb-0 text-pretty">
            Trained on rich phonetic corpuses across regional dialects with support for native
            scripts and acoustic variations.
          </p>
        </div>

        {loading && (
          <div aria-busy="true" className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <span className="sr-only" role="status">
              Loading languages...
            </span>
            {[0, 1].map((slot) => (
              <div
                className="bg-surface-container-lowest rounded-2xl border border-card-border p-8 shadow-sm flex flex-col gap-4"
                key={slot}
              >
                <div className="h-9 w-32 rounded-md bg-surface-container animate-pulse" />
                <div className="h-5 w-3/5 rounded-md bg-surface-container animate-pulse" />
                <div className="h-4 w-full rounded-md bg-surface-container animate-pulse" />
                <div className="h-4 w-full rounded-md bg-surface-container animate-pulse" />
                <div className="h-11 w-full rounded-full bg-surface-container animate-pulse mt-4" />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div
            className="bg-error-container/35 border border-error/35 rounded-2xl p-8 shadow-sm text-center max-w-xl mx-auto"
            role="alert"
          >
            <div className="text-error inline-flex">
              <Icon name="cancel" size={28} />
            </div>
            <h3 className="text-[20px] font-semibold text-on-surface mt-3 mb-1.5">
              Supported Languages
            </h3>
            <p className="text-[15px] font-semibold text-error m-0">{error}</p>
            <p className="text-[13px] text-on-surface-variant mt-2 mb-5">
              Start the Sindhi Voice backend server to load live supported regional language profiles.
            </p>
            <button
              className="min-h-10 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface-container hover:bg-surface-container-high border border-card-border text-[12px] font-semibold text-on-surface cursor-pointer active:scale-95 transition-all"
              onClick={() => void onRetry()}
              type="button"
            >
              <Icon name="refresh" size={16} />
              <span>Retry Connection</span>
            </button>
          </div>
        )}

        {!loading && !error && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {languages.map((language) => {
              const meta = getLanguageMetadata(language);
              const isPrimary = meta.accentVariant === "primary";
              const isPlaying = playingCode === language.code;

              return (
                <article
                  className="bg-surface-container-lowest rounded-2xl border border-card-border p-8 shadow-sm hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/5 transition-all duration-200 flex flex-col justify-between"
                  key={language.code}
                >
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-4">
                      <span
                        className={`font-serif text-[clamp(1.875rem,1.5rem+1.2vw,2.25rem)] font-semibold leading-[1.25] ${
                          isPrimary ? "text-primary" : "text-secondary"
                        }`}
                        lang={meta.langTag}
                      >
                        {meta.nativeScript}
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full bg-surface-container font-mono text-xs font-semibold ${
                          isPrimary ? "text-primary" : "text-secondary"
                        }`}
                      >
                        {meta.localeCode}
                      </span>
                    </div>

                    <h3 className="text-[20px] font-semibold text-on-surface m-0 leading-[1.35]">
                      {meta.displayLabel}
                    </h3>
                    <p className="text-[15px] text-on-surface-variant mt-2 mb-0 leading-[1.65]">
                      {meta.description}
                    </p>

                    <div className="mt-6">
                      <div className="flex items-center justify-between gap-4 text-[13px] py-2 border-b border-surface-container">
                        <span className="text-on-surface-variant">Supported Scripts:</span>
                        <span className="text-on-surface font-semibold text-right">
                          {meta.supportedScripts}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4 text-[13px] py-2 border-b border-surface-container">
                        <span className="text-on-surface-variant">Dialect Models:</span>
                        <span className="text-on-surface font-semibold text-right">
                          {meta.dialectModels}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4 text-[13px] py-2">
                        <span className="text-on-surface-variant">Vocal Resonators:</span>
                        <span className="text-on-surface font-semibold text-right">
                          {meta.vocalResonators}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    className={`mt-8 w-full min-h-11.5 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-full bg-surface-container dark:bg-[#003031]/80 hover:bg-surface-container-high dark:hover:bg-[#003031] border border-card-border text-[12px] font-semibold cursor-pointer active:scale-[0.985] transition-all ${
                      isPrimary ? "text-primary" : "text-secondary"
                    }`}
                    onClick={() =>
                      handleSampleVoice(language.code, meta.samplePhrase, meta.localeCode)
                    }
                    type="button"
                  >
                    <Icon name="volume_up" size={18} />
                    <span>
                      {isPlaying
                        ? `Playing ${language.name} Sample...`
                        : `Sample Acoustic Voice (${language.name})`}
                    </span>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
