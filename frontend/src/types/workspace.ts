export type ConversationMode = "remote" | "in-person";

export type RemoteScreen = "create-join" | "waiting" | "conversation";

export type InPersonOption = "one-device" | "two-devices";

export interface RoomParticipant {
  participant_id: string;
  name: string;
  language_code: string;
  dialect: string;
  speaking_style: "casual" | "neutral" | "formal";
  regional_slang: boolean;
  connected?: boolean;
}

export interface RoomInfo {
  room_id: string;
  room_code: string;
  participant_id: string;
  invitation_link?: string;
  participant: RoomParticipant;
  other_participant?: RoomParticipant;
  waiting_for_partner?: boolean;
}

export interface ConversationTurn {
  id: string;
  timestamp: string;
  from_participant_id: string;
  from_name: string;
  source_lang: string;
  target_lang: string;
  transcript: string;
  translated_text: string;
  audio_base64: string;
  voice: string;
  latency: {
    asr_ms: number;
    translation_ms: number;
    tts_ms: number;
    total_ms: number;
  };
  simulated: boolean;
  is_outgoing: boolean;
  audio_playback_state: "idle" | "playing" | "paused";
  audio_duration: number;
  audio_progress: number;
}