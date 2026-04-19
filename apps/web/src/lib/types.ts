export type SessionSummary = {
  id: string;
  roomName: string;
  createdAt: string;
  status: string;
  audioDuration: number | null;
};

export type JobStatusResponse = {
  jobId: string;
  status: string;
  currentStep: string | null;
  error: string | null;
};

export type TranscriptSegment = {
  speaker: "user" | "agent";
  start: number;
  end: number;
  text: string;
};

export type ExtractionResult = {
  session_id: string;
  audio_duration: number;
  segments: TranscriptSegment[];
};

export type ComputedMetrics = {
  user_total_speaking_time: number;
  agent_total_speaking_time: number;
  user_word_count: number;
  agent_word_count: number;
  user_avg_wpm: number;
  agent_avg_wpm: number;
  user_filler_count: number;
  user_filler_rate_per_min: number;
};

export type ActionableItem = {
  id: string;
  timestamp_start: number;
  timestamp_end: number;
  original_text: string;
  layer: "clarity" | "signal_to_noise" | "delivery";
  problem: string;
  action: string;
};

export type Improvement = {
  critical_moment_id: string;
  original_text: string;
  improved_text: string;
  explanation: string;
  layer: "clarity" | "signal_to_noise" | "delivery";
  audio_filename: string;
  audio_url: string;
};

export type SessionDetailResponse = {
  session_id: string;
  room_name: string;
  audio_url: string | null;
  pipeline_version: string;
  created_at: string;
  extraction: ExtractionResult;
  metrics: ComputedMetrics;
  analysis: {
    session_id: string;
    actionable_items: ActionableItem[];
    summary: string;
  };
  improvement: {
    session_id: string;
    improvements: Improvement[];
  };
};
