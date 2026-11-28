import { useCallback, useEffect, useState } from "react";
import { useLanguages } from "./hooks/useLanguages";
import { useTheme } from "./hooks/useTheme";
import { ConversationWorkspace } from "./pages/ConversationWorkspace";
import { LandingPage } from "./pages/LandingPage";

const WORKSPACE_HASH = "#conversation-workspace";

function getActiveScreen() {
  return window.location.hash === WORKSPACE_HASH ? "workspace" : "landing";
}

function App() {
  const { languages, loading, error, refetch } = useLanguages();
  const { resolvedScheme, toggleTheme } = useTheme();
  const [activeScreen, setActiveScreen] = useState(getActiveScreen);

  useEffect(() => {
    const syncScreen = () => setActiveScreen(getActiveScreen());
    window.addEventListener("hashchange", syncScreen);
    return () => window.removeEventListener("hashchange", syncScreen);
  }, []);

  const openWorkspace = useCallback(() => {
    if (window.location.hash === WORKSPACE_HASH) {
      setActiveScreen("workspace");
      return;
    }
    window.location.hash = WORKSPACE_HASH;
  }, []);

  const returnToLanding = useCallback(() => {
    if (window.location.hash) {
      window.location.hash = "";
      return;
    }
    setActiveScreen("landing");
  }, []);

  if (activeScreen === "workspace") {
    return (
      <ConversationWorkspace
        onExitWorkspace={returnToLanding}
        onToggleTheme={toggleTheme}
        resolvedScheme={resolvedScheme}
      />
    );
  }

  return (
    <LandingPage
      error={error}
      languages={languages}
      loading={loading}
      onOpenWorkspace={openWorkspace}
      onRetryLanguages={refetch}
      onToggleTheme={toggleTheme}
      resolvedScheme={resolvedScheme}
    />
  );
}

export default App;
