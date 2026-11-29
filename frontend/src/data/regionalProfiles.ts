import { findScheduledLanguage } from "./scheduledLanguages";

export type SpeakerId = "a" | "b";
export type SpeakingStyle = "casual" | "neutral" | "formal";
export type LocationPermissionStatus = "unknown" | "granted" | "denied";

export interface RegionalProfile {
  speakerId: SpeakerId;
  languageCode: string;
  currentRegion: string;
  state: string;
  suggestedDialect: string;
  selectedDialect: string;
  dialectManuallySet: boolean;
  speakingStyle: SpeakingStyle;
  regionalSlang: boolean;
  locationPermission: LocationPermissionStatus;
}

export type ProfileMap = Record<SpeakerId, RegionalProfile>;

const PROFILES_STORAGE_KEY = "sindhi-voice-regional-profiles";

export const SPEAKING_STYLES: SpeakingStyle[] = ["casual", "neutral", "formal"];

export const DIALECT_OPTIONS: Record<string, string[]> = {
  te: ["Telangana Telugu", "Rayalaseema Telugu", "Coastal Andhra Telugu", "Standard Telugu"],
  hi: ["Hyderabadi Dakhni", "Delhi NCR Hindi", "Standard Hindi"],
  en: ["Indian English"],
};

const RAYALASEEMA_CITIES = new Set([
  "kurnool",
  "kadapa",
  "anantapur",
  "tirupati",
  "anantapuram",
  "chittoor",
  "nellore",
]);

const TELANGANA_CITIES = new Set([
  "hyderabad",
  "warangal",
  "karimnagar",
  "nizamabad",
  "khammam",
  "ramagundam",
]);

const COASTAL_ANDHRA_CITIES = new Set([
  "vijayawada",
  "visakhapatnam",
  "guntur",
  "rajahmundry",
  "kakinada",
  "machilipatnam",
  "ongole",
]);

export function standardDialectFor(languageCode: string): string {
  const options = DIALECT_OPTIONS[languageCode];
  if (options && options.length > 0) {
    return options[options.length - 1];
  }
  return `Standard ${findScheduledLanguage(languageCode).name}`;
}

export function dialectOptionsFor(languageCode: string): string[] {
  return DIALECT_OPTIONS[languageCode] ?? [standardDialectFor(languageCode)];
}

export function suggestDialect(languageCode: string, city: string, state: string): string {
  const normalizedCity = city.trim().toLowerCase();
  const normalizedState = state.trim().toLowerCase();

  if (languageCode === "te") {
    if (TELANGANA_CITIES.has(normalizedCity) || normalizedState.includes("telangana")) {
      return "Telangana Telugu";
    }
    if (RAYALASEEMA_CITIES.has(normalizedCity)) {
      return "Rayalaseema Telugu";
    }
    if (COASTAL_ANDHRA_CITIES.has(normalizedCity) || normalizedState.includes("andhra")) {
      return "Coastal Andhra Telugu";
    }
    return "Standard Telugu";
  }

  if (languageCode === "hi") {
    if (normalizedCity === "hyderabad") {
      return "Hyderabadi Dakhni";
    }
    if (normalizedCity === "delhi" || normalizedCity === "new delhi" || normalizedState.includes("delhi")) {
      return "Delhi NCR Hindi";
    }
    return "Standard Hindi";
  }

  return standardDialectFor(languageCode);
}

export function createDefaultProfile(speakerId: SpeakerId, languageCode: string): RegionalProfile {
  const suggested = standardDialectFor(languageCode);
  return {
    speakerId,
    languageCode,
    currentRegion: "",
    state: "",
    suggestedDialect: suggested,
    selectedDialect: suggested,
    dialectManuallySet: false,
    speakingStyle: "neutral",
    regionalSlang: true,
    locationPermission: "unknown",
  };
}

export function createDefaultProfiles(): ProfileMap {
  return {
    a: createDefaultProfile("a", "te"),
    b: createDefaultProfile("b", "hi"),
  };
}

export function changeProfileLanguage(profile: RegionalProfile, languageCode: string): RegionalProfile {
  const suggested = suggestDialect(languageCode, "", profile.state);
  return {
    ...profile,
    languageCode,
    suggestedDialect: suggested,
    selectedDialect: suggested,
    dialectManuallySet: false,
  };
}

export function selectProfileDialect(profile: RegionalProfile, dialect: string): RegionalProfile {
  return {
    ...profile,
    selectedDialect: dialect,
    dialectManuallySet: true,
  };
}

function sanitizeProfile(raw: unknown, fallback: RegionalProfile): RegionalProfile {
  if (!raw || typeof raw !== "object") return fallback;
  const value = raw as Partial<RegionalProfile>;
  const languageCode = typeof value.languageCode === "string" ? value.languageCode : fallback.languageCode;
  const selectedDialect =
    typeof value.selectedDialect === "string" && value.selectedDialect
      ? value.selectedDialect
      : fallback.selectedDialect;
  return {
    speakerId: fallback.speakerId,
    languageCode,
    currentRegion: typeof value.currentRegion === "string" ? value.currentRegion : "",
    state: typeof value.state === "string" ? value.state : "",
    suggestedDialect:
      typeof value.suggestedDialect === "string" && value.suggestedDialect
        ? value.suggestedDialect
        : suggestDialect(languageCode, "", ""),
    selectedDialect,
    dialectManuallySet: Boolean(value.dialectManuallySet),
    speakingStyle: SPEAKING_STYLES.includes(value.speakingStyle as SpeakingStyle)
      ? (value.speakingStyle as SpeakingStyle)
      : "neutral",
    regionalSlang: typeof value.regionalSlang === "boolean" ? value.regionalSlang : true,
    locationPermission: value.locationPermission === "granted" || value.locationPermission === "denied"
      ? value.locationPermission
      : "unknown",
  };
}

export function loadProfiles(): ProfileMap {
  const defaults = createDefaultProfiles();
  try {
    const stored = localStorage.getItem(PROFILES_STORAGE_KEY);
    if (!stored) return defaults;
    const parsed = JSON.parse(stored) as Partial<Record<SpeakerId, unknown>>;
    return {
      a: sanitizeProfile(parsed.a, defaults.a),
      b: sanitizeProfile(parsed.b, defaults.b),
    };
  } catch {
    return defaults;
  }
}

export function saveProfiles(profiles: ProfileMap): void {
  try {
    const serializable: ProfileMap = {
      a: { ...profiles.a },
      b: { ...profiles.b },
    };
    localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    /* Ignore storage failures under strict privacy settings. */
  }
}

export function buildDialectContext(profile: RegionalProfile): {
  sourceDialect: string;
  speakingStyle: SpeakingStyle;
  regionalSlang: boolean;
} {
  return {
    sourceDialect: profile.selectedDialect,
    speakingStyle: profile.speakingStyle,
    regionalSlang: profile.regionalSlang,
  };
}