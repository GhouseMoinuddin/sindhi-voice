export type LanguageDirection = "te-to-hi" | "hi-to-te";

export type PlaybackState = "idle" | "synthesizing" | "playing";

export type ResolvedColorScheme = "light" | "dark";

export type IconName =
  | "mic"
  | "arrow_downward"
  | "sync_alt"
  | "volume_up"
  | "pause"
  | "swap_horiz"
  | "speed"
  | "play_arrow"
  | "autorenew"
  | "record_voice_over"
  | "graphic_eq"
  | "psychology"
  | "spatial_audio"
  | "storefront"
  | "commute"
  | "medical_services"
  | "badge"
  | "check_circle"
  | "verified"
  | "cancel"
  | "east"
  | "dark_mode"
  | "light_mode"
  | "person"
  | "menu"
  | "close"
  | "refresh"
  | "location_on"
  | "edit"
  | "arrow_back"
  | "content_paste"
  | "login"
  | "add"
  | "logout"
  | "wifi"
  | "person_add"
  | "devices"
  | "phone_android"
  | "check"
  | "language"
  | "content_copy"
  | "tune"
  | "home";

export interface NavItem {
  label: string;
  href: string;
  id: string;
}

export interface HeroSpeaker {
  code: string;
  langTag: string;
  languageLabel: string;
  roleLabel: string;
  badgeText: string;
  utterance: string;
  phonetic: string;
}

export interface PipelineStage {
  step: number;
  title: string;
  description: string;
}

export interface DemoPhrase {
  id: string;
  label: string;
  context: string;
  te: string;
  tePhonetic: string;
  hi: string;
  hiPhonetic: string;
}

export interface WorkflowStep {
  number: string;
  title: string;
  description: string;
  footerTag: string;
  icon: IconName;
}

export interface ScenarioDialogueLine {
  speakerCode: string;
  langTag: string;
  tone: "primary" | "secondary";
  text: string;
}

export interface ScenarioCardItem {
  kicker: string;
  title: string;
  description: string;
  icon: IconName;
  dialogues: ScenarioDialogueLine[];
  footerNote: string;
}

export interface ComparisonFeature {
  title: string;
  description: string;
}

export interface ComparisonMetric {
  label: string;
  value: string;
}

export interface LanguageMetadata {
  nativeScript: string;
  displayLabel: string;
  localeCode: string;
  langTag: string;
  accentVariant: "primary" | "secondary";
  description: string;
  supportedScripts: string;
  dialectModels: string;
  vocalResonators: string;
  samplePhrase: string;
}

export interface FooterLink {
  label: string;
  href: string;
}

export interface FooterColumn {
  heading: string;
  links: FooterLink[];
}
