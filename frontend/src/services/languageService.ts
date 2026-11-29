import api from "./api";

export interface Language {
  code: string;
  name: string;
}

interface LanguagesResponse {
  languages: Language[];
}

export const getLanguages = async (): Promise<Language[]> => {
  const response = await api.get<LanguagesResponse>(
    "/api/v1/languages/"
  );

  return response.data.languages;
};