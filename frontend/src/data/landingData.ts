import type { Language } from "../services/languageService";
import type {
  ComparisonFeature,
  ComparisonMetric,
  DemoPhrase,
  FooterColumn,
  HeroSpeaker,
  LanguageMetadata,
  NavItem,
  PipelineStage,
  ScenarioCardItem,
  WorkflowStep,
} from "../types/landing";

export const NAV_ITEMS: NavItem[] = [
  { id: "platform", label: "Platform", href: "#platform" },
  { id: "how-it-works", label: "How It Works", href: "#how-it-works" },
  { id: "use-cases", label: "Use Cases", href: "#use-cases" },
  { id: "languages", label: "Languages", href: "#languages" },
  { id: "workspace", label: "Workspace", href: "#conversation-workspace" },
];

export const HERO_SOURCE_SPEAKER: HeroSpeaker = {
  code: "TE",
  langTag: "te",
  languageLabel: "Telugu (తెలుగు)",
  roleLabel: "Vegetable Vendor • Hyderabad",
  badgeText: "Input",
  utterance: "“కొంచెం తక్కువ చేయండి.”",
  phonetic: "(Konchem thakkuva cheyandi — Please lower it slightly)",
};

export const HERO_TARGET_SPEAKER: HeroSpeaker = {
  code: "HI",
  langTag: "hi",
  languageLabel: "Hindi (हिन्दी)",
  roleLabel: "Customer • Respectful Register",
  badgeText: "Synthesized",
  utterance: "“थोड़ा कम कर दीजिए।”",
  phonetic: "(Thoda kam kar dijiye — Respectful request preserved)",
};

export const HERO_PIPELINE: PipelineStage[] = [
  {
    step: 1,
    title: "Acoustic Ingestion",
    description: "Noise-suppressed phonemes",
  },
  {
    step: 2,
    title: "Nuance & Intent Parsing",
    description: "Honorific register alignment",
  },
  {
    step: 3,
    title: "Vocal Synthesis",
    description: "Native prosody reconstruction",
  },
];

export const DEMO_PHRASES: DemoPhrase[] = [
  {
    id: "bus-route",
    label: "Bus Route Inquiry",
    context: "Public Transit Query • Auto-adapts route colloquialism",
    te: "ఈ బస్సు సికింద్రాబాద్ వెళ్తుందా?",
    tePhonetic: "Ee bus Secunderabad velthundha?",
    hi: "क्या यह बस सिकंदराबाद जाएगी?",
    hiPhonetic: "Kya yeh bus Secunderabad jaayegi?",
  },
  {
    id: "clinic-symptom",
    label: "Clinic & Symptom",
    context: "Medical Emergency • Urgent clinical register elevation",
    te: "మా తాతగారికి ఛాతీలో నొప్పిగా ఉంది.",
    tePhonetic: "Maa thaathagaariki chaatheelo noppigaa undhi.",
    hi: "मेरे दादाजी के सीने में दर्द हो रहा है।",
    hiPhonetic: "Mere dadaji ke seene mein dard ho raha hai.",
  },
  {
    id: "market-trade",
    label: "Local Market Trade",
    context: "Market Commerce • Polite honorific 'andi' converted to 'ji'",
    te: "కిలో టమాటాలు ఎంతండి?",
    tePhonetic: "Kilo tamaataalu enthandi?",
    hi: "एक किलो टमाटर का भाव क्या है जी?",
    hiPhonetic: "Ek kilo tamatar ka bhaav kya hai ji?",
  },
];

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    number: "01",
    title: "Speak Naturally",
    description:
      "No robotic pause commands or mechanical enunciation needed. Speak with your hometown cadence, rapid contractions, and conversational colloquialisms.",
    footerTag: "Input: Ambient Ingestion",
    icon: "graphic_eq",
  },
  {
    number: "02",
    title: "AI Understands",
    description:
      "Our neural models parse honorific prefixes, sentiment markers, and cultural intent across diverse Indian linguistic families instead of mechanical dictionary mapping.",
    footerTag: "Neural: Intent Calibration",
    icon: "psychology",
  },
  {
    number: "03",
    title: "Connect Naturally",
    description:
      "High-definition neural vocoders synthesize a warm, resonant voice with native prosody and natural pauses, delivering seamless human-to-human connection.",
    footerTag: "Output: Native Prosody",
    icon: "spatial_audio",
  },
];

export const SCENARIO_CARDS: ScenarioCardItem[] = [
  {
    kicker: "Scenario 01",
    title: "Local Markets & Bargaining",
    description:
      "Negotiation requires warmth and gentle deference. A Telugu vegetable seller and a Hindi-speaking shopper reach agreement without transaction stiffness.",
    icon: "storefront",
    dialogues: [
      {
        speakerCode: "TE:",
        langTag: "te",
        tone: "primary",
        text: "“అన్నా, మంచి రకం ఇవ్వండి, రేటు కాస్త తగ్గించండి.”",
      },
      {
        speakerCode: "HI:",
        langTag: "hi",
        tone: "secondary",
        text: "“भैया, अच्छी क्वालिटी देना और थोड़ा दाम मुनासिब लगाइए।”",
      },
    ],
    footerNote: "Preserves honorific kinship markers ('Anna' → 'Bhaiya')",
  },
  {
    kicker: "Scenario 02",
    title: "Travel & Transportation",
    description:
      "Asking for directions and auto-rickshaw fares under noisy street traffic. Fast phoneme recognition isolates speaker voice from ambient traffic rumblings.",
    icon: "commute",
    dialogues: [
      {
        speakerCode: "HI:",
        langTag: "hi",
        tone: "primary",
        text: "“चारमीनार के पास छोड़ देना, मीटर से चलेंगे?”",
      },
      {
        speakerCode: "TE:",
        langTag: "te",
        tone: "secondary",
        text: "“చార్మినార్ దగ్గర దించండి, మీటర్ ప్రకారమే వస్తారా?”",
      },
    ],
    footerNote: "Ambient roadside noise isolation",
  },
  {
    kicker: "Scenario 03",
    title: "Clinics & Healthcare",
    description:
      "Patients articulate discomfort using metaphors and idiomatic physical expressions. Sindhi Voice translates symptoms without medical distortion.",
    icon: "medical_services",
    dialogues: [
      {
        speakerCode: "TE:",
        langTag: "te",
        tone: "primary",
        text: "“కడుపులో మంటగా ఉంది, నిన్న రాత్రి నుంచి నీరసం.”",
      },
      {
        speakerCode: "HI:",
        langTag: "hi",
        tone: "secondary",
        text: "“पेट में जलन हो रही है और कल रात से कमजोरी महसूस हो रही है।”",
      },
    ],
    footerNote: "Clinical intent mapping without loss of severity",
  },
  {
    kicker: "Scenario 04",
    title: "Everyday Workplace Collaboration",
    description:
      "On construction sites, logistics hubs, and retail stores, colleagues share instructions clearly across languages to maintain workflow speed.",
    icon: "badge",
    dialogues: [
      {
        speakerCode: "HI:",
        langTag: "hi",
        tone: "primary",
        text: "“सामान लोड हो चुका है, रसीद काउंटर पर दे आइए।”",
      },
      {
        speakerCode: "TE:",
        langTag: "te",
        tone: "secondary",
        text: "“సామాను లోడ్ అయిపోయింది, రసీదు కౌంటర్ దగ్గర ఇచ్చి రండి.”",
      },
    ],
    footerNote: "Maintains operational clarity and task urgency",
  },
];

export const COMPARISON_FEATURES: ComparisonFeature[] = [
  {
    title: "Honorific Register Alignment",
    description:
      "Preserves respectful grammatical suffixes such as '-andi' in Telugu and '-ji/aap' in Hindi automatically.",
  },
  {
    title: "Idiom Semantics",
    description:
      "Translates localized expressions into their cultural equivalents rather than laughable literal translations.",
  },
  {
    title: "Intonation Mirroring",
    description:
      "Synthesizes pitch variations so questioning, urgency, or reassurance is clearly conveyed in the output audio.",
  },
];

export const COMPARISON_METRICS: ComparisonMetric[] = [
  { label: "Intent Consistency:", value: "99.4%" },
  { label: "Honorific Retention:", value: "100%" },
  { label: "Acoustic Naturalness:", value: "4.82 MOS" },
];

const LANGUAGE_METADATA_MAP: Record<string, LanguageMetadata> = {
  te: {
    nativeScript: "తెలుగు",
    displayLabel: "Telugu (తెలుగు)",
    localeCode: "te-IN",
    langTag: "te",
    accentVariant: "primary",
    description:
      "Full coverage for coastal Andhra, Telangana colloquialisms, and Rayalaseema intonation patterns with natural rhythm.",
    supportedScripts: "Telugu Script",
    dialectModels: "Hyderabad, Vijayawada, Vizag",
    vocalResonators: "4 Native Neural Timbres",
    samplePhrase: "నమస్కారం, సింధీ వాయిస్‌కి స్వాగతం.",
  },
  hi: {
    nativeScript: "हिन्दी",
    displayLabel: "Hindi (हिन्दी)",
    localeCode: "hi-IN",
    langTag: "hi",
    accentVariant: "secondary",
    description:
      "Comprehensive support spanning standard Khari Boli, Awadhi nuances, and urban mixed registers with natural honorific pacing.",
    supportedScripts: "Devanagari",
    dialectModels: "Delhi NCR, Lucknow, Mumbai Colloquial",
    vocalResonators: "6 Native Neural Timbres",
    samplePhrase: "नमस्ते, सिंधी वॉइस में आपका स्वागत है।",
  },
};

export function getLanguageMetadata(language: Language): LanguageMetadata {
  const codeKey = language.code.toLowerCase();
  const known = LANGUAGE_METADATA_MAP[codeKey];
  if (known) {
    return known;
  }

  return {
    nativeScript: language.name,
    displayLabel: `${language.name} (${language.code.toUpperCase()})`,
    localeCode: `${codeKey}-IN`,
    langTag: codeKey,
    accentVariant: "primary",
    description: `Real-time acoustic capture, contextual nuance calibration, and natural vocal synthesis for ${language.name}.`,
    supportedScripts: `${language.name} Standard Script`,
    dialectModels: "Regional Core Acoustic Model",
    vocalResonators: "Native Neural Timbres",
    samplePhrase: language.name,
  };
}

export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    heading: "Platform",
    links: [
      { label: "Speech Synthesis", href: "#platform" },
      { label: "Real-Time Transcription", href: "#workspace" },
      { label: "Interactive Studio", href: "#workspace" },
    ],
  },
  {
    heading: "Supported Languages",
    links: [
      { label: "Sindhi (Arabic & Devanagari)", href: "#languages" },
      { label: "Hindi & Urdu", href: "#languages" },
      { label: "Gujarati & Punjabi", href: "#languages" },
    ],
  },
  {
    heading: "Resources",
    links: [
      { label: "Acoustic Models", href: "#how-it-works" },
      { label: "Case Studies", href: "#use-cases" },
      { label: "API Documentation", href: "#workspace" },
    ],
  },
];
