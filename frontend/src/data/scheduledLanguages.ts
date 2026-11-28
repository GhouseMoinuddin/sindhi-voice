export interface ScheduledLanguage {
  code: string;
  name: string;
  nativeName: string;
  shortName: string;
  locale: string;
  contextLocation: string;
  regionalProfile: string;
}

/**
 * The 22 languages listed in the Eighth Schedule of the Constitution of
 * India. This is UI-only reference data; it does not imply speech-model or
 * translation availability.
 */
export const SCHEDULED_LANGUAGES: ScheduledLanguage[] = [
  { code: "as", name: "Assamese", nativeName: "অসমীয়া", shortName: "অ", locale: "as-IN", contextLocation: "Guwahati, Assam", regionalProfile: "Brahmaputra valley register" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা", shortName: "বা", locale: "bn-IN", contextLocation: "Kolkata, West Bengal", regionalProfile: "Bengal urban register" },
  { code: "brx", name: "Bodo", nativeName: "बड़ो", shortName: "ब", locale: "brx-IN", contextLocation: "Kokrajhar, Assam", regionalProfile: "Bodoland context profile" },
  { code: "doi", name: "Dogri", nativeName: "डोगरी", shortName: "ड", locale: "doi-IN", contextLocation: "Jammu, Jammu & Kashmir", regionalProfile: "Duggar regional register" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી", shortName: "ગુ", locale: "gu-IN", contextLocation: "Ahmedabad, Gujarat", regionalProfile: "Gujarati commerce register" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", shortName: "हि", locale: "hi-IN", contextLocation: "New Delhi, NCR", regionalProfile: "Khari Boli urban register" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ", shortName: "ಕ", locale: "kn-IN", contextLocation: "Bengaluru, Karnataka", regionalProfile: "Kannada urban register" },
  { code: "ks", name: "Kashmiri", nativeName: "کٲشُر", shortName: "ک", locale: "ks-IN", contextLocation: "Srinagar, Jammu & Kashmir", regionalProfile: "Kashmir valley register" },
  { code: "kok", name: "Konkani", nativeName: "कोंकणी", shortName: "कों", locale: "kok-IN", contextLocation: "Panaji, Goa", regionalProfile: "Konkan coastal register" },
  { code: "mai", name: "Maithili", nativeName: "मैथिली", shortName: "मै", locale: "mai-IN", contextLocation: "Darbhanga, Bihar", regionalProfile: "Mithila regional register" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം", shortName: "മ", locale: "ml-IN", contextLocation: "Kochi, Kerala", regionalProfile: "Malayalam coastal register" },
  { code: "mni", name: "Meitei (Manipuri)", nativeName: "ꯃꯤꯇꯩꯂꯣꯟ", shortName: "ꯃ", locale: "mni-IN", contextLocation: "Imphal, Manipur", regionalProfile: "Meitei valley register" },
  { code: "mr", name: "Marathi", nativeName: "मराठी", shortName: "म", locale: "mr-IN", contextLocation: "Pune, Maharashtra", regionalProfile: "Marathi urban register" },
  { code: "ne", name: "Nepali", nativeName: "नेपाली", shortName: "ने", locale: "ne-IN", contextLocation: "Gangtok, Sikkim", regionalProfile: "Himalayan regional register" },
  { code: "or", name: "Odia", nativeName: "ଓଡ଼ିଆ", shortName: "ଓ", locale: "or-IN", contextLocation: "Bhubaneswar, Odisha", regionalProfile: "Odia coastal register" },
  { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ", shortName: "ਪ", locale: "pa-IN", contextLocation: "Amritsar, Punjab", regionalProfile: "Punjabi regional register" },
  { code: "sa", name: "Sanskrit", nativeName: "संस्कृतम्", shortName: "सं", locale: "sa-IN", contextLocation: "Varanasi, Uttar Pradesh", regionalProfile: "Formal Sanskrit register" },
  { code: "sat", name: "Santali", nativeName: "ᱥᱟᱱᱛᱟᱲᱤ", shortName: "ᱥ", locale: "sat-IN", contextLocation: "Dumka, Jharkhand", regionalProfile: "Santhal regional register" },
  { code: "sd", name: "Sindhi", nativeName: "سنڌي", shortName: "س", locale: "sd-IN", contextLocation: "Mumbai, Maharashtra", regionalProfile: "Sindhi community register" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்", shortName: "த", locale: "ta-IN", contextLocation: "Chennai, Tamil Nadu", regionalProfile: "Tamil urban register" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు", shortName: "తె", locale: "te-IN", contextLocation: "Hyderabad, Telangana", regionalProfile: "Deccan Telugu register" },
  { code: "ur", name: "Urdu", nativeName: "اردو", shortName: "ار", locale: "ur-IN", contextLocation: "Hyderabad, Telangana", regionalProfile: "Dakhni-Urdu register" },
];

export function findScheduledLanguage(code: string): ScheduledLanguage {
  return SCHEDULED_LANGUAGES.find((language) => language.code === code) ?? SCHEDULED_LANGUAGES[0];
}
