import { useLanguages } from "./hooks/useLanguages";
import { useTheme } from "./hooks/useTheme";
import { LandingPage } from "./pages/LandingPage";

function App() {
  const { languages, loading, error, refetch } = useLanguages();
  const { resolvedScheme, toggleTheme } = useTheme();

  return (
    <LandingPage
      error={error}
      languages={languages}
      loading={loading}
      onRetryLanguages={refetch}
      onToggleTheme={toggleTheme}
      resolvedScheme={resolvedScheme}
    />
  );
}

export default App;
