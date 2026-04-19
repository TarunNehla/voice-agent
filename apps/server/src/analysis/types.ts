export type Speaker = "user" | "agent";
export type CommunicationLayer = "clarity" | "signal_to_noise" | "delivery";
export type SessionStatus = "recorded" | "analyzing" | "completed" | "failed";
export type JobStatus =
  | "pending"
  | "extracting"
  | "computing_metrics"
  | "analyzing"
  | "improving"
  | "completed"
  | "failed";

export type TranscriptSegment = {
  speaker: Speaker;
  start: number;
  end: number;
  text: string;
};

export type ExtractionResult = {
  session_id: string;
  audio_duration: number;
  segments: TranscriptSegment[];
};

export type FillerInstance = {
  word: string;
  timestamp: number;
  speaker: Speaker;
};

export type Turn = {
  speaker: Speaker;
  start: number;
  end: number;
  duration: number;
  transcript: string;
  word_count: number;
  wpm: number;
  filler_count: number;
  filler_words: string[];
};

export type Pause = {
  start: number;
  end: number;
  duration: number;
  context: "within_turn" | "between_turns";
  speaker_before: Speaker;
  speaker_after: Speaker;
};

export type ComputedMetrics = {
  turns: Turn[];
  fillers: FillerInstance[];
  pauses: Pause[];
  user_total_speaking_time: number;
  agent_total_speaking_time: number;
  user_word_count: number;
  agent_word_count: number;
  user_avg_wpm: number;
  agent_avg_wpm: number;
  user_filler_count: number;
  user_filler_rate_per_min: number;
};

export type CriticalMoment = {
  id: string;
  timestamp_start: number;
  timestamp_end: number;
  original_text: string;
  layer: CommunicationLayer;
  problem: string;
  action: string;
};

export type AnalysisResult = {
  session_id: string;
  actionable_items: CriticalMoment[];
  summary: string;
};

export type Improvement = {
  critical_moment_id: string;
  original_text: string;
  improved_text: string;
  explanation: string;
  layer: CommunicationLayer;
  audio_filename: string;
  audio_s3_key?: string;
  audio_url?: string;
};

export type ImprovementResult = {
  session_id: string;
  improvements: Improvement[];
};

export type PipelineResult = {
  session_id: string;
  audio_file: string;
  audio_s3_key: string;
  pipeline_version: string;
  ran_at: string;
  extraction: ExtractionResult;
  metrics: ComputedMetrics;
  analysis: AnalysisResult;
  improvement: ImprovementResult;
};
