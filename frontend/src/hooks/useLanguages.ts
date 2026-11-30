import { useCallback, useEffect, useState } from "react";
import { getLanguages, type Language } from "../services/languageService";

interface UseLanguagesResult {
  languages: Language[];
  loading: boolean;
  error: string;
  refetch: () => Promise<void>;
}

/**
 * Fetches supported languages from the existing languageService without altering API behavior.
 */
export function useLanguages(): UseLanguagesResult {
  const [languages, setLanguages] = useState<Language[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;

    const fetchLanguages = async () => {
      try {
        const data = await getLanguages();
        if (!ignore) {
          setLanguages(data);
        }
      } catch (err) {
        console.error("Failed to fetch languages:", err);
        if (!ignore) {
          setError("Unable to load languages");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    void fetchLanguages();

    return () => {
      ignore = true;
    };
  }, []);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getLanguages();
      setLanguages(data);
    } catch (err) {
      console.error("Failed to fetch languages:", err);
      setError("Unable to load languages");
    } finally {
      setLoading(false);
    }
  }, []);

  return { languages, loading, error, refetch };
}
