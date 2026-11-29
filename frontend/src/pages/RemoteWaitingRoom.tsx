import { useEffect, useRef, useState, useCallback } from "react";
import { Icon } from "../components/ui/Icons";
import { findScheduledLanguage } from "../data/scheduledLanguages";
import type { ResolvedColorScheme } from "../types/landing";
import type { RoomInfo, RoomParticipant } from "../types/workspace";

interface RemoteWaitingRoomProps {
  roomInfo: RoomInfo;
  onStartConversation: () => void;
  onLeaveRoom: () => void;
  onToggleTheme: () => void;
  resolvedScheme: ResolvedColorScheme;
}

export function RemoteWaitingRoom({
  roomInfo,
  onStartConversation,
  onLeaveRoom,
  onToggleTheme,
  resolvedScheme,
}: RemoteWaitingRoomProps) {
  const [room, setRoom] = useState<RoomInfo>(roomInfo);
  const [copySuccess, setCopySuccess] = useState(false);
  const pollRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    const pollRoom = async () => {
      try {
        const response = await fetch(`/api/v1/rooms/${room.room_id}`);
        if (response.ok) {
          const data = await response.json();
          if (isMountedRef.current) {
            // Transform GET /rooms/{room_id} response to RoomInfo structure
            const participants: RoomParticipant[] = data.participants || [];
            const currentParticipant = participants.find(
              (p: RoomParticipant) => p.participant_id === room.participant?.participant_id
            );
            const otherParticipant = participants.find(
              (p: RoomParticipant) => p.participant_id !== room.participant?.participant_id
            );
            setRoom((prev) => ({
              ...prev,
              ...data,
              participant: currentParticipant
                ? {
                    participant_id: currentParticipant.participant_id,
                    name: currentParticipant.name,
                    language_code: currentParticipant.language_code,
                    dialect: currentParticipant.dialect,
                    speaking_style: currentParticipant.speaking_style,
                    regional_slang: currentParticipant.regional_slang,
                    connected: currentParticipant.connected,
                  }
                : prev.participant,
              other_participant: otherParticipant
                ? {
                    participant_id: otherParticipant.participant_id,
                    name: otherParticipant.name,
                    language_code: otherParticipant.language_code,
                    dialect: otherParticipant.dialect,
                    speaking_style: otherParticipant.speaking_style,
                    regional_slang: otherParticipant.regional_slang,
                    connected: otherParticipant.connected,
                  }
                : undefined,
            }));
          }
        }
      } catch {
        // Ignore polling errors
      }
    };

    pollRoom();
    pollRef.current = window.setInterval(pollRoom, 2000);

    return () => {
      isMountedRef.current = false;
      if (pollRef.current) {
        window.clearInterval(pollRef.current);
      }
    };
  }, [room.room_id, room.participant?.participant_id]);

  const handleCopyLink = useCallback(async () => {
    const link = `${window.location.origin}/join/${room.room_code}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch {
      // Fallback
      prompt("Copy this link:", link);
    }
  }, [room.room_code]);

  const participantA = room.participant;
  const participantB = room.other_participant;

  const langA = findScheduledLanguage(participantA.language_code);
  const langB = participantB ? findScheduledLanguage(participantB.language_code) : null;

  const bothConnected = Boolean(participantB);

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
            aria-label="Leave room"
            className="inline-flex min-w-0 items-center gap-2.5 border-0 bg-transparent p-0 text-left text-inherit transition-opacity hover:opacity-80"
            onClick={onLeaveRoom}
            type="button"
          >
            <Icon name="arrow_back" size={24} />
            <span className="grid min-w-0 gap-0.5">
              <strong className="truncate text-sm font-extrabold tracking-tight">Sindhi Voice</strong>
              <small className="hidden text-[8px] font-extrabold uppercase tracking-[0.1em] text-primary sm:block">Waiting Room</small>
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
          <p className="m-0 text-[10px] font-extrabold uppercase tracking-[0.115em] text-primary">Room {room.room_code}</p>
          <h1 className="m-0 mt-2 font-serif text-[clamp(1.8rem,1.3rem+1.5vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.04em] text-on-surface">
            {bothConnected ? "Both participants ready" : "Waiting for participant"}
          </h1>
          <p className="m-0 mt-3 text-[14px] font-medium leading-[1.65] text-on-surface-variant">
            {bothConnected
              ? "Your partner has joined. Start the conversation to begin translating."
              : "Share the invitation link or room code with your conversation partner."}
          </p>
        </div>

        <div className="mb-6 rounded-xl border border-card-border bg-surface-container-lowest p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <span className="text-[9px] font-extrabold uppercase tracking-[0.085em] text-primary">Invitation link</span>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-full border border-card-border bg-transparent px-3 py-1.5 text-[9px] font-extrabold text-on-surface-variant transition-all hover:bg-surface-container hover:text-on-surface"
              aria-label={copySuccess ? "Copied!" : "Copy invitation link"}
            >
              <Icon name={copySuccess ? "check" : "content_copy"} size={14} />
              <span>{copySuccess ? "Copied!" : "Copy"}</span>
            </button>
          </div>
          <div className="rounded-lg bg-surface-container-highest/50 px-3 py-2.5 font-mono text-[11px] font-medium text-on-surface break-all select-all">
            {window.location.origin}/join/{room.room_code}
          </div>
          <p className="m-0 mt-2 text-[10px] font-medium text-on-surface-variant">Or share the room code: <strong className="font-extrabold tracking-widest">{room.room_code}</strong></p>
        </div>

        <div className="space-y-4" role="region" aria-label="Participants">
          <article className="rounded-2xl border border-card-border bg-surface-container-lowest p-5 relative">
            <div className="absolute top-3 right-3 inline-flex items-center justify-center size-6 rounded-full bg-primary/10 text-primary">
              <Icon name="person" size={16} />
            </div>
            <div className="flex items-center gap-3 mb-3">
              <span className="inline-flex items-center justify-center size-10 shrink-0 rounded-full bg-primary/10 text-primary">
                <Icon name="person" size={20} />
              </span>
              <div>
                <strong className="block text-lg font-semibold text-on-surface">{participantA.name}</strong>
                <span className="text-sm font-medium text-on-surface-variant">You (Host)</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-surface-container-highest/50 p-3">
                <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">Language</span>
                <p className="m-0 mt-1 font-semibold text-on-surface">{langA.name}</p>
              </div>
              <div className="rounded-xl bg-surface-container-highest/50 p-3">
                <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">Dialect</span>
                <p className="m-0 mt-1 font-semibold text-on-surface">{participantA.dialect || "Auto-detect"}</p>
              </div>
              <div className="rounded-xl bg-surface-container-highest/50 p-3">
                <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">Speaking style</span>
                <p className="m-0 mt-1 font-semibold text-on-surface capitalize">{participantA.speaking_style}</p>
              </div>
              <div className="rounded-xl bg-surface-container-highest/50 p-3">
                <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">Regional expressions</span>
                <p className="m-0 mt-1 font-semibold text-on-surface">{participantA.regional_slang ? "Enabled" : "Disabled"}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className={`inline-flex items-center justify-center size-2.5 rounded-full ${participantA.connected ? "bg-primary" : "bg-on-surface-variant/30"}`} />
              <span className="text-sm font-medium text-on-surface-variant">Connected</span>
            </div>
          </article>

          {participantB ? (
            <article className="rounded-2xl border border-card-border bg-surface-container-lowest p-5 relative">
              <div className="absolute top-3 right-3 inline-flex items-center justify-center size-6 rounded-full bg-primary-container/10 text-on-primary-container">
                <Icon name="person" size={16} />
              </div>
              <div className="flex items-center gap-3 mb-3">
                <span className="inline-flex items-center justify-center size-10 shrink-0 rounded-full bg-primary-container/10 text-on-primary-container">
                  <Icon name="person" size={20} />
                </span>
                <div>
                  <strong className="block text-lg font-semibold text-on-surface">{participantB.name}</strong>
                  <span className="text-sm font-medium text-on-surface-variant">Participant</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-surface-container-highest/50 p-3">
                  <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">Language</span>
                  <p className="m-0 mt-1 font-semibold text-on-surface">{langB?.name || "—"}</p>
                </div>
                <div className="rounded-xl bg-surface-container-highest/50 p-3">
                  <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">Dialect</span>
                  <p className="m-0 mt-1 font-semibold text-on-surface">{participantB.dialect || "Auto-detect"}</p>
                </div>
                <div className="rounded-xl bg-surface-container-highest/50 p-3">
                  <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">Speaking style</span>
                  <p className="m-0 mt-1 font-semibold text-on-surface capitalize">{participantB.speaking_style}</p>
                </div>
                <div className="rounded-xl bg-surface-container-highest/50 p-3">
                  <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">Regional expressions</span>
                  <p className="m-0 mt-1 font-semibold text-on-surface">{participantB.regional_slang ? "Enabled" : "Disabled"}</p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <span className="inline-flex items-center justify-center size-2.5 rounded-full bg-primary" />
                <span className="text-sm font-medium text-on-surface-variant">Connected</span>
              </div>
            </article>
          ) : (
            <article className="rounded-2xl border border-dashed border-primary/20 bg-surface-container-lowest/50 p-5 text-center">
              <div className="mx-auto mb-3 inline-flex items-center justify-center size-14 rounded-full bg-primary/10 text-primary">
                <Icon name="person_add" size={28} />
              </div>
              <strong className="block text-lg font-semibold text-on-surface mb-1">Waiting for participant</strong>
              <p className="m-0 text-sm font-medium text-on-surface-variant">Share the link above to invite someone to join</p>
            </article>
          )}
        </div>

        <div className="mt-8 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="w-full max-w-md min-h-10 items-center justify-center gap-2 rounded-full border border-card-border bg-transparent px-4 text-sm font-extrabold text-on-surface-variant transition-all hover:bg-surface-container hover:text-on-surface"
          >
            <Icon name="logout" size={18} />
            <span>Leave room</span>
          </button>

          {bothConnected && (
            <button
              type="button"
              onClick={onStartConversation}
              className="w-full max-w-md min-h-12 items-center justify-center gap-2 rounded-full border-0 bg-primary px-6 text-sm font-extrabold text-on-primary transition-all hover:-translate-y-0.5 hover:bg-primary-container"
            >
              <Icon name="record_voice_over" size={20} />
              <span>Start conversation</span>
            </button>
          )}
        </div>

        <p className="mx-auto mt-6 max-w-xl text-center text-[11px] font-semibold leading-5 text-on-surface-variant">
          Both participants must be connected to start the conversation. The room expires after 2 hours of inactivity.
        </p>
      </main>
    </div>
  );
}