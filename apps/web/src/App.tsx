import {
  BarVisualizer,
  LiveKitRoom,
  RoomAudioRenderer,
  useConnectionState,
  useRoomContext,
  useTranscriptions,
  useVoiceAssistant,
} from "@livekit/components-react";
import { useEffect, useMemo, useState } from "react";
import { NavBar } from "./components/NavBar";
import { SessionDetail } from "./components/SessionDetail";
import { SessionList } from "./components/SessionList";
import { SignIn } from "./components/SignIn";
import { SignUp } from "./components/SignUp";
import { useSessionList } from "./hooks/useSessionList";
import { useSession } from "./lib/auth-client";
import {
  formatAudioDuration,
  formatSessionDate,
  formatSessionStatus,
  formatSessionTitle,
  getSessionStatusColor,
} from "./lib/session-format";
import { getScenarioByKey, scenarios, type Scenario, type ScenarioKey } from "./lib/scenarios";
import { fetchConnectionDetails, type ConnectionDetails } from "./lib/token";
import type { SessionSummary } from "./lib/types";

type TranscriptEntry = {
  id: string;
  role: "Agent" | "You";
  text: string;
  final?: boolean;
  receivedAt: number;
};

type TranscriptLike = {
  id?: string;
  text?: string;
  final?: boolean;
  participantIdentity?: string;
  participantInfo?: {
    identity?: string;
  };
  firstReceivedTime?: number;
  lastReceivedTime?: number;
  timestamp?: number;
};

type View =
  | { screen: "start" }
  | { screen: "call"; connectionDetails: ConnectionDetails; scenarioKey: ScenarioKey }
  | { screen: "sessions" }
  | { screen: "session-detail"; sessionId: string };

function normalizeTranscripts(
  rawTranscriptions: unknown[],
  agentIdentity: string | undefined,
): TranscriptEntry[] {
  const entries: TranscriptEntry[] = [];

  rawTranscriptions.forEach((item, index) => {
    const transcript = item as TranscriptLike;
    const text = transcript.text?.trim();

    if (!text) {
      return;
    }

    const participantIdentity =
      transcript.participantIdentity ?? transcript.participantInfo?.identity;
    const role = participantIdentity && participantIdentity === agentIdentity ? "Agent" : "You";
    const entry: TranscriptEntry = {
      id: transcript.id ?? `${participantIdentity ?? "unknown"}-${index}-${text}`,
      role,
      text,
      receivedAt:
        transcript.firstReceivedTime ??
        transcript.lastReceivedTime ??
        transcript.timestamp ??
        index,
    };

    if (typeof transcript.final === "boolean") {
      entry.final = transcript.final;
    }

    entries.push(entry);
  });

  return entries.sort((a, b) => b.receivedAt - a.receivedAt);
}

function RecentSessionRow({
  session,
  onOpen,
}: {
  session: SessionSummary;
  onOpen: (sessionId: string) => void;
}) {
  const duration = formatAudioDuration(session.audioDuration);

  return (
    <button
      type="button"
      className="history-row history-row-button"
      onClick={() => onOpen(session.id)}
    >
      <div className="h-dot" style={{ backgroundColor: getSessionStatusColor(session.status) }} />
      <div className="h-info">
        <div className="h-title">{formatSessionTitle(session)}</div>
        <div className="h-date">
          {formatSessionDate(session.createdAt)}
          {duration ? ` - ${duration}` : ""}
        </div>
      </div>
      <div className="h-badge">{formatSessionStatus(session.status)}</div>
      <span className="history-review">Review</span>
    </button>
  );
}

function CallPanel({ scenario }: { scenario: Scenario }) {
  const room = useRoomContext();
  const connectionState = useConnectionState();
  const { state, audioTrack, agentTranscriptions } = useVoiceAssistant();
  const transcriptions = useTranscriptions();
  const agentIdentity = audioTrack?.participant.identity;
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const intv = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(intv);
  }, []);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const transcript = useMemo(() => {
    const entries = normalizeTranscripts(transcriptions as unknown[], agentIdentity);

    if (entries.length > 0) {
      return entries;
    }

    return normalizeTranscripts(agentTranscriptions as unknown[], agentIdentity).map((entry) => ({
      ...entry,
      role: "Agent",
    }));
  }, [agentIdentity, agentTranscriptions, transcriptions]);

  const isAgentSpeaking = state === "speaking";
  const ringClass = isAgentSpeaking ? "speaking" : "listening";
  const agentStatusText =
    state === "disconnected"
      ? "Disconnected"
      : isAgentSpeaking
        ? "speaking..."
        : connectionState === "connected"
          ? "listening..."
          : "connecting...";

  return (
    <div className="main-content call-content animate-appear">
      <div className="call-nav">
        <div className="timer-pill">
          <div className="r-dot" />
          <span className="timer-val">{formatTime(seconds)}</span>
        </div>
        <button className="btn-end" onClick={() => void room.disconnect()}>
          End session
        </button>
      </div>

      <div className="call-layout">
        <section className="call-stage" aria-label={`${scenario.label} conversation`}>
          <div className="scenario-label-wrap">
            <span className="scenario-label">
              {scenario.label} - {scenario.difficulty}
            </span>
          </div>

          <div className="agent-status-section">
            <div
              className={`agent-ring ${ringClass}`}
              style={{
                backgroundColor: scenario.iconBackground,
                borderColor: isAgentSpeaking ? undefined : scenario.accentColor,
              }}
            >
              <span style={{ color: scenario.iconColor }}>{scenario.partnerInitial}</span>
            </div>
            <div className="agent-name">{scenario.partnerName}</div>
            <div className="agent-status">{agentStatusText}</div>
          </div>

          <div className="waveform">
            <BarVisualizer state={state} trackRef={audioTrack} />
          </div>

          <div className="mic-section">
            <button className="btn-mic" aria-label="Microphone is live">
              <svg width="24" height="24" viewBox="0 0 20 20" fill="none">
                <rect x="6" y="1" width="8" height="11" rx="4" style={{ fill: "currentColor" }} />
                <path
                  d="M3 10a7 7 0 0014 0"
                  style={{ stroke: "currentColor" }}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <line
                  x1="10"
                  y1="19"
                  x2="10"
                  y2="16"
                  style={{ stroke: "currentColor" }}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <div className="mic-hint">Mic is live</div>
          </div>
        </section>

        <section className="transcript-section" aria-label="Transcript">
          <div className="t-label">Transcript</div>
          <div className="transcript-list">
            {transcript.length === 0 ? (
              <p className="state-message">Waiting for conversation to begin...</p>
            ) : (
              transcript.map((entry) => (
                <div
                  key={entry.id}
                  className={`msg-item ${entry.role === "Agent" ? "msg-agent" : "msg-user"}`}
                >
                  <p>{entry.role === "Agent" ? scenario.partnerName : "You"}</p>
                  <div className="msg-bubble">
                    <p>{entry.text}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
      <RoomAudioRenderer />
    </div>
  );
}

function StartScreen({
  onStartCall,
  onOpenSession,
  onViewSessions,
  isStarting,
  error,
}: {
  onStartCall: (scenarioKey: ScenarioKey) => void;
  onOpenSession: (sessionId: string) => void;
  onViewSessions: () => void;
  isStarting: boolean;
  error: string | null;
}) {
  const { sessions: recentSessions, isLoading, error: sessionsError } = useSessionList();
  const visibleSessions = recentSessions.slice(0, 3);

  return (
    <div className="main-content home-content animate-appear">
      <h1 className="screen-title">Ready to talk?</h1>
      <p className="screen-subtitle">Start a conversation with your communication friend.</p>

      {error ? <div className="form-error">{error}</div> : null}

      <div className="scenario-grid">
        {scenarios.map((scenario) => (
          <button
            key={scenario.key}
            type="button"
            className="scard"
            onClick={() => onStartCall(scenario.key)}
            disabled={isStarting}
          >
            <div
              className="scard-icon"
              style={{ background: scenario.iconBackground, color: scenario.iconColor }}
            >
              {scenario.partnerInitial}
            </div>
            <div className="scard-title">{scenario.label}</div>
            <div className="scard-desc">{scenario.description}</div>
            <div className="scard-badge">{isStarting ? "Starting..." : scenario.difficulty}</div>
          </button>
        ))}
        <button
          type="button"
          className="scard scard-soon"
          disabled
          aria-disabled="true"
          title="Custom agents coming soon"
        >
          <div
            className="scard-icon"
            style={{ background: "#f1efe8", color: "#6b7280" }}
          >
            +
          </div>
          <div className="scard-title">Add custom agent</div>
          <div className="scard-desc">Bring your own partner and prompt</div>
          <div className="scard-badge">Coming soon</div>
        </button>
      </div>

      <div className="recent-header">
        <div className="recent-title">Recent sessions</div>
        <button className="btn-link" onClick={onViewSessions}>
          View all
        </button>
      </div>

      {isLoading ? <p className="state-message">Loading recent sessions...</p> : null}
      {sessionsError ? (
        <p className="form-error">Could not load recent sessions: {sessionsError}</p>
      ) : null}

      {!isLoading && !sessionsError && visibleSessions.length === 0 ? (
        <div className="empty-state empty-state-compact">
          <h2>No sessions yet</h2>
          <p>Completed calls will appear here when analysis is ready.</p>
        </div>
      ) : null}

      {!isLoading && !sessionsError && visibleSessions.length > 0 ? (
        <div className="history-list">
          {visibleSessions.map((session) => (
            <RecentSessionRow key={session.id} session={session} onOpen={onOpenSession} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  const { data: authSession, isPending } = useSession();
  const [authScreen, setAuthScreen] = useState<"sign-in" | "sign-up">("sign-in");
  const [view, setView] = useState<View>({ screen: "start" });
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startCall(scenarioKey: ScenarioKey) {
    const scenario = getScenarioByKey(scenarioKey);
    setIsStarting(true);
    setError(null);

    try {
      const connectionDetails = await fetchConnectionDetails(scenario.key);
      setView({ screen: "call", connectionDetails, scenarioKey: scenario.key });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the call.");
    } finally {
      setIsStarting(false);
    }
  }

  if (isPending) {
    return (
      <main className="auth-shell">
        <div className="main-content loading-content">
          <p className="state-message">Checking session...</p>
        </div>
      </main>
    );
  }

  if (!authSession) {
    return authScreen === "sign-in" ? (
      <SignIn onSwitchToSignUp={() => setAuthScreen("sign-up")} />
    ) : (
      <SignUp onSwitchToSignIn={() => setAuthScreen("sign-in")} />
    );
  }

  const user = authSession.user;
  const active = view.screen === "session-detail" ? "detail" : view.screen;

  return (
    <div className="app-shell">
      <header className="app-header">
        <NavBar
          userName={user.name}
          userEmail={user.email}
          active={active}
          onStart={() => setView({ screen: "start" })}
          onSessions={() => setView({ screen: "sessions" })}
        />
      </header>

      <main className="app-main">
        {view.screen === "call" ? (
          <LiveKitRoom
            key={view.connectionDetails.roomName}
            token={view.connectionDetails.token}
            serverUrl={view.connectionDetails.url}
            connect
            audio
            onDisconnected={() => setView({ screen: "start" })}
            onError={(err) => setError(err.message)}
          >
            <CallPanel scenario={getScenarioByKey(view.scenarioKey)} />
          </LiveKitRoom>
        ) : null}

        {view.screen === "start" ? (
          <StartScreen
            onStartCall={(scenarioKey) => void startCall(scenarioKey)}
            onOpenSession={(sessionId) => setView({ screen: "session-detail", sessionId })}
            onViewSessions={() => setView({ screen: "sessions" })}
            isStarting={isStarting}
            error={error}
          />
        ) : null}

        {view.screen === "sessions" ? (
          <SessionList onOpenSession={(sessionId) => setView({ screen: "session-detail", sessionId })} />
        ) : null}

        {view.screen === "session-detail" ? (
          <SessionDetail sessionId={view.sessionId} onBack={() => setView({ screen: "start" })} />
        ) : null}
      </main>
    </div>
  );
}
