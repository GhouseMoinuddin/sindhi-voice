import { useCallback, useEffect, useState, useRef } from "react";
import { useLanguages } from "./hooks/useLanguages";
import { useTheme } from "./hooks/useTheme";
import { ConversationWorkspace } from "./pages/ConversationWorkspace";
import { LandingPage } from "./pages/LandingPage";
import { ModeSelection } from "./pages/ModeSelection";
import { RemoteCreateJoin } from "./pages/RemoteCreateJoin";
import { RemoteWaitingRoom } from "./pages/RemoteWaitingRoom";
import { RemoteConversationWorkspace } from "./pages/RemoteConversationWorkspace";
import { InPersonOptions } from "./pages/InPersonOptions";
import { InPersonOneDevice } from "./pages/InPersonOneDevice";
import { NotFound } from "./pages/NotFound";
import { Navbar } from "./components/layout/Navbar";
import type { RoomInfo } from "./types/workspace";

const SECTION_IDS = ["platform", "how-it-works", "use-cases", "languages"] as const;
type SectionId = (typeof SECTION_IDS)[number];

type Screen = "landing" | "mode-selection" | "remote-create-join" | "remote-waiting" | "remote-conversation" | "in-person-options" | "in-person-one-device" | "workspace" | "not-found";

interface RouteState {
  screen: Screen;
  section: SectionId | null;
}

function normalizePath(pathname: string): string {
  if (!pathname) return "/";
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}

function resolveRoute(pathname: string): RouteState {
  const path = normalizePath(pathname);
  if (path === "/") return { screen: "landing", section: null };
  const segment = path.slice(1);
  if ((SECTION_IDS as readonly string[]).includes(segment)) {
    return { screen: "landing", section: segment as SectionId };
  }
  return { screen: "not-found", section: null };
}

function App() {
  const { languages, loading, error, refetch } = useLanguages();
  const { resolvedScheme, toggleTheme } = useTheme();
  const initialRoute = resolveRoute(window.location.pathname);
  const [activeScreen, setActiveScreen] = useState<Screen>(initialRoute.screen);
  const [roomInfo, setRoomInfo] = useState<RoomInfo | null>(null);
  const [activeSection, setActiveSection] = useState<string>(initialRoute.section ?? "platform");
  const pendingScrollRef = useRef<string | null>(initialRoute.section);
  const [navSeq, setNavSeq] = useState(0);

  useEffect(() => {
    const handlePopState = () => {
      const route = resolveRoute(window.location.pathname);
      setActiveScreen(route.screen);
      setActiveSection(route.section ?? "platform");
      pendingScrollRef.current = route.section;
      setNavSeq((seq) => seq + 1);
      if (!route.section) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (activeScreen !== "landing") return;
    const targetId = pendingScrollRef.current;
    pendingScrollRef.current = null;
    if (!targetId) return;
    const handle = window.requestAnimationFrame(() => {
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
    return () => window.cancelAnimationFrame(handle);
  }, [activeScreen, activeSection, navSeq]);

  const navigate = useCallback((path: string, section: SectionId | null) => {
    if (normalizePath(window.location.pathname) !== normalizePath(path)) {
      window.history.pushState({}, "", path);
    }
    setActiveScreen("landing");
    setActiveSection(section ?? "platform");
    pendingScrollRef.current = section;
    setNavSeq((seq) => seq + 1);
    if (!section) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const openModeSelection = useCallback(() => {
    setActiveScreen("mode-selection");
  }, []);

  const returnToLanding = useCallback(() => {
    navigate("/", null);
  }, [navigate]);

  const handleNavSelect = useCallback((sectionId: string) => {
    navigate(`/${sectionId}`, sectionId as SectionId);
  }, [navigate]);

  const handleSectionInView = useCallback((sectionId: string) => {
    setActiveSection(sectionId);
  }, []);

  const handleLogoClick = useCallback(() => {
    navigate("/", null);
  }, [navigate]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const anchor = (event.target as HTMLElement | null)?.closest?.('a[href^="#"]');
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href.length < 2) return;
      const id = href.slice(1);
      if (id === "mode-selection") {
        event.preventDefault();
        openModeSelection();
        return;
      }
      if (id === "conversation-workspace") {
        event.preventDefault();
        setActiveScreen("workspace");
        return;
      }
      if ((SECTION_IDS as readonly string[]).includes(id)) {
        event.preventDefault();
        navigate(`/${id}`, id as SectionId);
      }
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [navigate, openModeSelection]);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.slice(1);
      switch (hash) {
        case "mode-selection":
          setActiveScreen("mode-selection");
          break;
        case "remote-create-join":
          setActiveScreen("remote-create-join");
          break;
        case "remote-waiting":
          setActiveScreen("remote-waiting");
          break;
        case "remote-conversation":
          setActiveScreen("remote-conversation");
          break;
        case "in-person-options":
          setActiveScreen("in-person-options");
          break;
        case "in-person-one-device":
          setActiveScreen("in-person-one-device");
          break;
        case "conversation-workspace":
          setActiveScreen("workspace");
          break;
        default:
          if (hash === "" || (SECTION_IDS as readonly string[]).includes(hash as SectionId)) {
            const route = resolveRoute(window.location.pathname);
            setActiveScreen(route.screen);
            setActiveSection(route.section ?? "platform");
          }
          break;
      }
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const openRemoteCreateJoin = useCallback(() => {
    setActiveScreen("remote-create-join");
  }, []);

  const openInPersonOptions = useCallback(() => {
    setActiveScreen("in-person-options");
  }, []);

  const handleCreateRoom = useCallback((info: RoomInfo) => {
    setRoomInfo(info);
    setActiveScreen("remote-waiting");
  }, []);

  const handleJoinRoom = useCallback((info: RoomInfo) => {
    setRoomInfo(info);
    setActiveScreen("remote-waiting");
  }, []);

  const handleStartRemoteConversation = useCallback(() => {
    setActiveScreen("remote-conversation");
  }, []);

  const handleLeaveRoom = useCallback(() => {
    setRoomInfo(null);
    setActiveScreen("mode-selection");
  }, []);

  const handleSelectOneDevice = useCallback(() => {
    setActiveScreen("in-person-one-device");
  }, []);

  const handleSelectTwoDevices = useCallback(() => {
    setActiveScreen("remote-create-join");
  }, []);

  const handleExitInPersonOneDevice = useCallback(() => {
    setActiveScreen("in-person-options");
  }, []);

  return (
    <>
      <Navbar
        activeSection={activeSection}
        onSelectSection={handleNavSelect}
        onLogoClick={handleLogoClick}
        resolvedScheme={resolvedScheme}
        onToggleTheme={toggleTheme}
        onOpenWorkspace={openModeSelection}
        isLandingPage={activeScreen === "landing"}
      />
      {activeScreen === "workspace" && (
        <ConversationWorkspace
          onExitWorkspace={returnToLanding}
          onToggleTheme={toggleTheme}
          resolvedScheme={resolvedScheme}
        />
      )}
      {activeScreen === "not-found" && (
        <NotFound
          onBackToHome={returnToLanding}
          onToggleTheme={toggleTheme}
          resolvedScheme={resolvedScheme}
        />
      )}
      {activeScreen === "mode-selection" && (
        <ModeSelection
          onOpenRemote={openRemoteCreateJoin}
          onOpenInPerson={openInPersonOptions}
          onBackToLanding={returnToLanding}
          onToggleTheme={toggleTheme}
          resolvedScheme={resolvedScheme}
        />
      )}
      {activeScreen === "remote-create-join" && (
        <RemoteCreateJoin
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onBack={openModeSelection}
          onToggleTheme={toggleTheme}
          resolvedScheme={resolvedScheme}
        />
      )}
      {activeScreen === "remote-waiting" && (
        <>
          {!roomInfo ? (
            <RemoteCreateJoin
              onCreateRoom={handleCreateRoom}
              onJoinRoom={handleJoinRoom}
              onBack={openModeSelection}
              onToggleTheme={toggleTheme}
              resolvedScheme={resolvedScheme}
            />
          ) : (
            <RemoteWaitingRoom
              roomInfo={roomInfo}
              onStartConversation={handleStartRemoteConversation}
              onLeaveRoom={handleLeaveRoom}
              onToggleTheme={toggleTheme}
              resolvedScheme={resolvedScheme}
            />
          )}
        </>
      )}
      {activeScreen === "remote-conversation" && (
        <>
          {!roomInfo ? (
            <RemoteCreateJoin
              onCreateRoom={handleCreateRoom}
              onJoinRoom={handleJoinRoom}
              onBack={openModeSelection}
              onToggleTheme={toggleTheme}
              resolvedScheme={resolvedScheme}
            />
          ) : (
            <RemoteConversationWorkspace
              roomInfo={roomInfo}
              onLeaveRoom={handleLeaveRoom}
              onToggleTheme={toggleTheme}
              resolvedScheme={resolvedScheme}
            />
          )}
        </>
      )}
      {activeScreen === "in-person-options" && (
        <InPersonOptions
          onSelectOneDevice={handleSelectOneDevice}
          onSelectTwoDevices={handleSelectTwoDevices}
          onBack={openModeSelection}
          onToggleTheme={toggleTheme}
          resolvedScheme={resolvedScheme}
        />
      )}
      {activeScreen === "in-person-one-device" && (
        <InPersonOneDevice
          onExit={handleExitInPersonOneDevice}
          onToggleTheme={toggleTheme}
          resolvedScheme={resolvedScheme}
        />
      )}
      {activeScreen === "landing" && (
        <LandingPage
          error={error}
          languages={languages}
          loading={loading}
          onRetryLanguages={refetch}
          onSelectSection={handleSectionInView}
        />
      )}
    </>
  );
}

export default App;