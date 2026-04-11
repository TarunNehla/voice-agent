import {
  BarVisualizer,
  LiveKitRoom,
  RoomAudioRenderer,
  useConnectionState,
  useRoomContext,
  useTranscriptions,
  useVoiceAssistant,
} from "@livekit/components-react";
import { useMemo, useState } from "react";
import { fetchConnectionDetails, type ConnectionDetails } from "./lib/token";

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

  return entries.sort((a, b) => a.receivedAt - b.receivedAt);
}

function CallPanel({ roomName }: { roomName: string }) {
  const room = useRoomContext();
  const connectionState = useConnectionState();
  const { state, audioTrack, agentTranscriptions } = useVoiceAssistant();
  const transcriptions = useTranscriptions();
  const agentIdentity = audioTrack?.participant.identity;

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

  return (
    <section className="call-shell" aria-label="Active voice call">
      <div className="call-header">
        <div>
          <p className="eyebrow">Live room</p>
          <h1>Voice Agent</h1>
          <p className="room-name">{roomName}</p>
        </div>
        <div className="status-group">
          <span className="state-pill">{state}</span>
          <span className="connection-pill">{connectionState}</span>
        </div>
      </div>

      <div className="visualizer-panel" aria-label={`Agent is ${state}`}>
        <BarVisualizer state={state} trackRef={audioTrack} />
      </div>

      <div className="call-actions">
        <button type="button" className="secondary-button" onClick={() => void room.disconnect()}>
          End Call
        </button>
      </div>

      <RoomAudioRenderer />

      <section className="transcript" aria-label="Transcript">
        <div className="transcript-heading">
          <h2>Transcript</h2>
          <span>{transcript.length === 0 ? "Waiting" : `${transcript.length} turns`}</span>
        </div>

        {transcript.length === 0 ? (
          <p className="empty-transcript">Start speaking when the agent is listening.</p>
        ) : (
          <ol>
            {transcript.map((entry) => (
              <li key={entry.id} className="transcript-entry">
                <span>{entry.role}</span>
                <p>{entry.text}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </section>
  );
}

export default function App() {
  const [connectionDetails, setConnectionDetails] = useState<ConnectionDetails | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startCall() {
    setIsStarting(true);
    setError(null);

    try {
      setConnectionDetails(await fetchConnectionDetails());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the call.");
    } finally {
      setIsStarting(false);
    }
  }

  if (connectionDetails) {
    return (
      <LiveKitRoom
        token={connectionDetails.token}
        serverUrl={connectionDetails.url}
        connect
        audio
        onDisconnected={() => setConnectionDetails(null)}
        onError={(err) => setError(err.message)}
      >
        <CallPanel roomName={connectionDetails.roomName} />
      </LiveKitRoom>
    );
  }

  return (
    <main className="start-screen">
      <section className="intro-panel" aria-label="Start a voice call">
        <p className="eyebrow">Local dev</p>
        <h1>Voice Agent</h1>
        <p className="lede">Start a new LiveKit room and speak with the Python agent.</p>
        <button type="button" className="primary-button" onClick={() => void startCall()} disabled={isStarting}>
          {isStarting ? "Starting..." : "Start Call"}
        </button>
        {error ? <p className="error-message">{error}</p> : null}
      </section>
    </main>
  );
}
