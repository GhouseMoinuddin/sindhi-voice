import { useState, useCallback } from "react";
import { Icon } from "../components/ui/Icons";
import { findScheduledLanguage, SCHEDULED_LANGUAGES } from "../data/scheduledLanguages";
import type { ResolvedColorScheme } from "../types/landing";
import type { RoomInfo } from "../types/workspace";

interface RemoteCreateJoinProps {
  onCreateRoom: (roomInfo: RoomInfo) => void;
  onJoinRoom: (roomInfo: RoomInfo) => void;
  onBack: () => void;
  onToggleTheme: () => void;
  resolvedScheme: ResolvedColorScheme;
}

export function RemoteCreateJoin({
  onCreateRoom,
  onJoinRoom,
  onBack,
  onToggleTheme,
  resolvedScheme,
}: RemoteCreateJoinProps) {
  const [activeTab, setActiveTab] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [languageCode, setLanguageCode] = useState("te");
  const [dialect, setDialect] = useState("");
  const [speakingStyle, setSpeakingStyle] = useState<"casual" | "neutral" | "formal">("neutral");
  const [regionalSlang, setRegionalSlang] = useState(true);
  const [joinCode, setJoinCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [joinLanguageCode, setJoinLanguageCode] = useState("hi");
  const [joinDialect, setJoinDialect] = useState("");
  const [joinSpeakingStyle, setJoinSpeakingStyle] = useState<"casual" | "neutral" | "formal">("neutral");
  const [joinRegionalSlang, setJoinRegionalSlang] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [nameError, setNameError] = useState("");
  const [joinCodeError, setJoinCodeError] = useState("");
  const [joinNameError, setJoinNameError] = useState("");

  const selectedLanguage = findScheduledLanguage(languageCode);
  const joinLanguage = findScheduledLanguage(joinLanguageCode);

  const dialectOptions = selectedLanguage.code === "te" 
    ? ["Telangana Telugu", "Rayalaseema Telugu", "Coastal Andhra Telugu", "Standard Telugu"]
    : selectedLanguage.code === "hi"
    ? ["Hyderabadi Dakhni", "Delhi NCR Hindi", "Standard Hindi"]
    : ["Standard"];

  const joinDialectOptions = joinLanguage.code === "te"
    ? ["Telangana Telugu", "Rayalaseema Telugu", "Coastal Andhra Telugu", "Standard Telugu"]
    : joinLanguage.code === "hi"
    ? ["Hyderabadi Dakhni", "Delhi NCR Hindi", "Standard Hindi"]
    : ["Standard"];

  const validateCreateForm = () => {
    let valid = true;
    if (!name.trim()) {
      setNameError("Please enter your name");
      valid = false;
    } else {
      setNameError("");
    }
    return valid;
  };

  const validateJoinForm = () => {
    let valid = true;
    if (!joinCode.trim()) {
      setJoinCodeError("Please enter a room code");
      valid = false;
    } else {
      setJoinCodeError("");
    }
    if (!joinName.trim()) {
      setJoinNameError("Please enter your name");
      valid = false;
    } else {
      setJoinNameError("");
    }
    return valid;
  };

  const handleCreateRoom = useCallback(async () => {
    if (!validateCreateForm()) return;

    setError("");
    setLoading(true);

    try {
      const response = await fetch(`/api/v1/rooms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          language_code: languageCode,
          dialect,
          speaking_style: speakingStyle,
          regional_slang: regionalSlang,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || "Failed to create room");
      }

      const roomInfo = await response.json();
      onCreateRoom(roomInfo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create room");
    } finally {
      setLoading(false);
    }
  }, [name, languageCode, dialect, speakingStyle, regionalSlang, onCreateRoom]);

  const handleJoinRoom = useCallback(async () => {
    if (!validateJoinForm()) return;

    setError("");
    setLoading(true);

    try {
      const response = await fetch(`/api/v1/rooms/${joinCode.trim().toUpperCase()}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: joinName.trim(),
          language_code: joinLanguageCode,
          dialect: joinDialect,
          speaking_style: joinSpeakingStyle,
          regional_slang: joinRegionalSlang,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || "Failed to join room");
      }

      const roomInfo = await response.json();
      onJoinRoom(roomInfo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to join room");
    } finally {
      setLoading(false);
    }
  }, [joinCode, joinName, joinLanguageCode, joinDialect, joinSpeakingStyle, joinRegionalSlang, onJoinRoom]);

  const handlePasteCode = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      setJoinCode(text.trim().toUpperCase());
    } catch {
      // Ignore clipboard errors
    }
  }, []);

  const speakingStyles = [
    { value: "casual" as const, label: "Casual", icon: "check_circle" },
    { value: "neutral" as const, label: "Neutral", icon: "cancel" },
    { value: "formal" as const, label: "Formal", icon: "badge" },
  ] as const;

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
              <small className="hidden text-[8px] font-extrabold uppercase tracking-[0.1em] text-primary sm:block">Remote Conversation</small>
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

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6 sm:py-12" id="main-content">
        <div className="mb-8 text-center">
          <p className="m-0 text-[10px] font-extrabold uppercase tracking-[0.115em] text-primary">Remote Conversation</p>
          <h1 className="m-0 mt-2 font-serif text-[clamp(1.8rem,1.3rem+1.5vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.04em] text-on-surface">
            {activeTab === "create" ? "Create a room" : "Join a room"}
          </h1>
          <p className="m-0 mt-3 text-[14px] font-medium leading-[1.65] text-on-surface-variant">
            {activeTab === "create"
              ? "Set up your profile and create a room for someone to join"
              : "Enter the room code shared with you to join the conversation"}
          </p>
        </div>

        <div className="mb-6 rounded-xl border border-card-border bg-surface-container-lowest overflow-hidden">
          <div className="flex border-b border-card-border" role="tablist" aria-label="Room actions">
            <button
              role="tab"
              aria-selected={activeTab === "create"}
              aria-controls="create-panel"
              id="create-tab"
              className={`flex-1 min-h-12 px-4 py-3 text-center text-sm font-extrabold transition-colors relative ${
                activeTab === "create"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
              }`}
              onClick={() => { setActiveTab("create"); setError(""); setNameError(""); }}
            >
              Create room
              {activeTab === "create" && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-0.5 bg-on-primary rounded-full" />
              )}
            </button>
            <button
              role="tab"
              aria-selected={activeTab === "join"}
              aria-controls="join-panel"
              id="join-tab"
              className={`flex-1 min-h-12 px-4 py-3 text-center text-sm font-extrabold transition-colors relative ${
                activeTab === "join"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
              }`}
              onClick={() => { setActiveTab("join"); setError(""); setJoinCodeError(""); setJoinNameError(""); }}
            >
              Join room
              {activeTab === "join" && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-0.5 bg-on-primary rounded-full" />
              )}
            </button>
          </div>

          <div className="p-6">
            {activeTab === "create" ? (
              <div role="tabpanel" id="create-panel" aria-labelledby="create-tab" className="space-y-5 animate-fade-in">
                {/* Profile Section */}
                <fieldset className="space-y-5 border border-card-border rounded-xl p-5 bg-surface-container-lowest/50">
                  <legend className="text-[10px] font-extrabold uppercase tracking-[0.085em] text-primary px-2">Your Profile</legend>
                  
                  <div>
                    <label htmlFor="create-name" className="block text-[9px] font-extrabold uppercase tracking-[0.085em] text-on-surface-variant mb-2">
                      Your name
                    </label>
                    <div className="relative">
                      <input
                        id="create-name"
                        type="text"
                        value={name}
                        onChange={(e) => { setName(e.target.value); setNameError(""); }}
                        placeholder="Enter your name"
                        className={`w-full appearance-none bg-surface-container-lowest border rounded-lg px-3 py-2.5 text-sm font-bold text-on-surface outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors ${
                          nameError ? "border-error focus:ring-error focus:border-error" : "border-card-border"
                        }`}
                        autoFocus
                        aria-invalid={nameError ? "true" : "false"}
                        aria-describedby={nameError ? "create-name-error" : undefined}
                      />
                      {nameError && (
                        <p id="create-name-error" className="mt-1.5 text-[10px] font-medium text-error flex items-center gap-1" role="alert">
                          <Icon name="cancel" size={12} />
                          {nameError}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[9px] font-extrabold uppercase tracking-[0.085em] text-on-surface-variant mb-2">
                      Your language
                    </label>
                    <select
                      value={languageCode}
                      onChange={(e) => {
                        setLanguageCode(e.target.value);
                        setDialect("");
                      }}
                      className="w-full appearance-none bg-surface-container-lowest border border-card-border rounded-lg px-3 py-2.5 text-sm font-bold text-on-surface outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                    >
                      {SCHEDULED_LANGUAGES.map((lang) => (
                        <option key={lang.code} value={lang.code}>{lang.name} — {lang.nativeName}</option>
                      ))}
                    </select>
                  </div>
                </fieldset>

                {/* Speech Preferences Section */}
                <fieldset className="space-y-5 border border-card-border rounded-xl p-5 bg-surface-container-lowest/50">
                  <legend className="text-[10px] font-extrabold uppercase tracking-[0.085em] text-primary px-2">Speech Preferences</legend>
                  
                  <div>
                    <label className="block text-[9px] font-extrabold uppercase tracking-[0.085em] text-on-surface-variant mb-2">
                      Dialect (optional)
                    </label>
                    <select
                      value={dialect}
                      onChange={(e) => setDialect(e.target.value)}
                      className="w-full appearance-none bg-surface-container-lowest border border-card-border rounded-lg px-3 py-2.5 text-sm font-bold text-on-surface outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                    >
                      <option value="">Auto-detect from speech</option>
                      {dialectOptions.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[9px] font-extrabold uppercase tracking-[0.085em] text-on-surface-variant mb-2">
                      Speaking style
                    </label>
                    <div className="flex gap-2 flex-wrap" role="radiogroup" aria-label="Speaking style">
                      {speakingStyles.map((style) => (
                        <button
                          key={style.value}
                          type="button"
                          role="radio"
                          aria-checked={speakingStyle === style.value}
                          onClick={() => setSpeakingStyle(style.value)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[11px] font-extrabold transition-all min-w-[80px] ${
                            speakingStyle === style.value
                              ? "bg-primary text-on-primary shadow-[0_0_0_2px_rgba(8,127,112,0.3)] scale-[1.02]"
                              : "bg-surface-container-high text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                          }`}
                        >
                          <Icon name={style.icon} size={14} />
                          {style.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-2 border-t border-card-border">
                    <input
                      type="checkbox"
                      id="create-slang"
                      checked={regionalSlang}
                      onChange={(e) => setRegionalSlang(e.target.checked)}
                      className="sr-only peer"
                    />
                    <label htmlFor="create-slang" className="inline-flex items-center gap-2.5 cursor-pointer p-2 rounded-lg hover:bg-surface-container transition-colors">
                      <span className={`inline-flex items-center justify-center size-5.5 rounded border-2 transition-all ${regionalSlang ? "border-primary bg-primary" : "border-card-border hover:border-primary/50"}`}>
                        {regionalSlang && <Icon name="check" size={13} className="text-on-primary" />}
                      </span>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-on-surface">Regional expressions</span>
                        <span className="text-[10px] font-medium text-on-surface-variant">Include local idioms and colloquialisms</span>
                      </div>
                    </label>
                  </div>
                </fieldset>

                {error && (
                  <p className="rounded-lg bg-error-container/25 border border-error/20 px-3 py-2.5 text-[11px] font-semibold text-on-error-container flex items-center gap-2" role="alert">
                    <Icon name="cancel" size={14} />
                    {error}
                  </p>
                )}

                <button
                  className="w-full min-h-12 items-center justify-center gap-2 rounded-full border-0 bg-primary px-6 text-sm font-extrabold text-on-primary transition-all hover:-translate-y-0.5 hover:bg-primary-container hover:shadow-lg hover:shadow-primary/20 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none"
                  onClick={handleCreateRoom}
                  disabled={loading}
                  type="button"
                >
                  {loading ? (
                    <>
                      <Icon name="refresh" size={18} className="animate-spin" />
                      <span>Creating room…</span>
                    </>
                  ) : (
                    <>
                      <Icon name="add" size={18} />
                      <span>Create room</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div role="tabpanel" id="join-panel" aria-labelledby="join-tab" className="space-y-5 animate-fade-in">
                <fieldset className="space-y-5 border border-card-border rounded-xl p-5 bg-surface-container-lowest/50">
                  <legend className="text-[10px] font-extrabold uppercase tracking-[0.085em] text-primary px-2">Room Details</legend>
                  
                  <div>
                    <label htmlFor="join-code" className="block text-[9px] font-extrabold uppercase tracking-[0.085em] text-on-surface-variant mb-2">
                      Room code
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="join-code"
                        type="text"
                        value={joinCode}
                        onChange={(e) => { setJoinCode(e.target.value.toUpperCase()); setJoinCodeError(""); }}
                        placeholder="ABCD1234"
                        className={`flex-1 appearance-none bg-surface-container-lowest border rounded-lg px-3 py-2.5 text-sm font-bold text-on-surface outline-none focus:ring-2 focus:ring-primary focus:border-primary text-center tracking-widest uppercase transition-colors ${
                          joinCodeError ? "border-error focus:ring-error focus:border-error" : "border-card-border"
                        }`}
                        autoFocus
                        maxLength={8}
                        aria-invalid={joinCodeError ? "true" : "false"}
                        aria-describedby={joinCodeError ? "join-code-error" : undefined}
                      />
                      <button
                        type="button"
                        onClick={handlePasteCode}
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-card-border bg-transparent px-4 text-sm font-extrabold text-on-surface-variant transition-all hover:bg-surface-container hover:text-on-surface"
                        aria-label="Paste room code from clipboard"
                      >
                        <Icon name="content_paste" size={18} />
                      </button>
                    </div>
                    {joinCodeError && (
                      <p id="join-code-error" className="mt-1.5 text-[10px] font-medium text-error flex items-center gap-1" role="alert">
                        <Icon name="cancel" size={12} />
                        {joinCodeError}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="join-name" className="block text-[9px] font-extrabold uppercase tracking-[0.085em] text-on-surface-variant mb-2">
                      Your name
                    </label>
                    <div className="relative">
                      <input
                        id="join-name"
                        type="text"
                        value={joinName}
                        onChange={(e) => { setJoinName(e.target.value); setJoinNameError(""); }}
                        placeholder="Enter your name"
                        className={`w-full appearance-none bg-surface-container-lowest border rounded-lg px-3 py-2.5 text-sm font-bold text-on-surface outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors ${
                          joinNameError ? "border-error focus:ring-error focus:border-error" : "border-card-border"
                        }`}
                        aria-invalid={joinNameError ? "true" : "false"}
                        aria-describedby={joinNameError ? "join-name-error" : undefined}
                      />
                      {joinNameError && (
                        <p id="join-name-error" className="mt-1.5 text-[10px] font-medium text-error flex items-center gap-1" role="alert">
                          <Icon name="cancel" size={12} />
                          {joinNameError}
                        </p>
                      )}
                    </div>
                  </div>
                </fieldset>

                <fieldset className="space-y-5 border border-card-border rounded-xl p-5 bg-surface-container-lowest/50">
                  <legend className="text-[10px] font-extrabold uppercase tracking-[0.085em] text-primary px-2">Your Preferences</legend>
                  
                  <div>
                    <label className="block text-[9px] font-extrabold uppercase tracking-[0.085em] text-on-surface-variant mb-2">
                      Your language
                    </label>
                    <select
                      value={joinLanguageCode}
                      onChange={(e) => {
                        setJoinLanguageCode(e.target.value);
                        setJoinDialect("");
                      }}
                      className="w-full appearance-none bg-surface-container-lowest border border-card-border rounded-lg px-3 py-2.5 text-sm font-bold text-on-surface outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                    >
                      {SCHEDULED_LANGUAGES.map((lang) => (
                        <option key={lang.code} value={lang.code}>{lang.name} — {lang.nativeName}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[9px] font-extrabold uppercase tracking-[0.085em] text-on-surface-variant mb-2">
                      Dialect (optional)
                    </label>
                    <select
                      value={joinDialect}
                      onChange={(e) => setJoinDialect(e.target.value)}
                      className="w-full appearance-none bg-surface-container-lowest border border-card-border rounded-lg px-3 py-2.5 text-sm font-bold text-on-surface outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                    >
                      <option value="">Auto-detect from speech</option>
                      {joinDialectOptions.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[9px] font-extrabold uppercase tracking-[0.085em] text-on-surface-variant mb-2">
                      Speaking style
                    </label>
                    <div className="flex gap-2 flex-wrap" role="radiogroup" aria-label="Speaking style">
                      {speakingStyles.map((style) => (
                        <button
                          key={style.value}
                          type="button"
                          role="radio"
                          aria-checked={joinSpeakingStyle === style.value}
                          onClick={() => setJoinSpeakingStyle(style.value)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[11px] font-extrabold transition-all min-w-[80px] ${
                            joinSpeakingStyle === style.value
                              ? "bg-primary text-on-primary shadow-[0_0_0_2px_rgba(8,127,112,0.3)] scale-[1.02]"
                              : "bg-surface-container-high text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                          }`}
                        >
                          <Icon name={style.icon} size={14} />
                          {style.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-2 border-t border-card-border">
                    <input
                      type="checkbox"
                      id="join-slang"
                      checked={joinRegionalSlang}
                      onChange={(e) => setJoinRegionalSlang(e.target.checked)}
                      className="sr-only peer"
                    />
                    <label htmlFor="join-slang" className="inline-flex items-center gap-2.5 cursor-pointer p-2 rounded-lg hover:bg-surface-container transition-colors">
                      <span className={`inline-flex items-center justify-center size-5.5 rounded border-2 transition-all ${joinRegionalSlang ? "border-primary bg-primary" : "border-card-border hover:border-primary/50"}`}>
                        {joinRegionalSlang && <Icon name="check" size={13} className="text-on-primary" />}
                      </span>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-on-surface">Regional expressions</span>
                        <span className="text-[10px] font-medium text-on-surface-variant">Include local idioms and colloquialisms</span>
                      </div>
                    </label>
                  </div>
                </fieldset>

                {error && (
                  <p className="rounded-lg bg-error-container/25 border border-error/20 px-3 py-2.5 text-[11px] font-semibold text-on-error-container flex items-center gap-2" role="alert">
                    <Icon name="cancel" size={14} />
                    {error}
                  </p>
                )}

                <button
                  className="w-full min-h-12 items-center justify-center gap-2 rounded-full border-0 bg-primary px-6 text-sm font-extrabold text-on-primary transition-all hover:-translate-y-0.5 hover:bg-primary-container hover:shadow-lg hover:shadow-primary/20 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none"
                  onClick={handleJoinRoom}
                  disabled={loading}
                  type="button"
                >
                  {loading ? (
                    <>
                      <Icon name="refresh" size={18} className="animate-spin" />
                      <span>Joining room…</span>
                    </>
                  ) : (
                    <>
                      <Icon name="login" size={18} />
                      <span>Join room</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        <p className="mx-auto mt-6 max-w-xl text-center text-[11px] font-semibold leading-5 text-on-surface-variant">
          Telugu ↔ Hindi translation available. Create a room and share the link, or join with a room code.
        </p>
      </main>
    </div>
  );
}