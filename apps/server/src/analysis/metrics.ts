import type {
  ComputedMetrics,
  ExtractionResult,
  FillerInstance,
  Pause,
  Speaker,
  Turn,
} from "./types";

const FILLER_PHRASES = ["you know", "i mean", "sort of", "kind of"];
const FILLER_WORDS = new Set(["um", "uh", "like", "basically", "actually", "literally", "right", "so"]);
const CONTEXT_DEPENDENT = new Set(["like", "right", "so"]);
const PAUSE_THRESHOLD = 0.5;

function round(value: number, precision = 1) {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

function tokenize(text: string) {
  return text.toLowerCase().match(/[a-z']+/g) ?? [];
}

function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function detectFillers(text: string, start: number, speaker: Speaker) {
  const fillers: FillerInstance[] = [];
  const lower = text.toLowerCase();

  for (const phrase of FILLER_PHRASES) {
    const pattern = new RegExp(`(?:^|[,.!?]\\s*)${escapeRegex(phrase)}(?:\\s*[,.!?]|$)`, "g");
    for (const match of lower.matchAll(pattern)) {
      fillers.push({ word: phrase, timestamp: start, speaker });
    }
  }

  const words = tokenize(text);
  words.forEach((word, index) => {
    if (!FILLER_WORDS.has(word)) {
      return;
    }

    if (CONTEXT_DEPENDENT.has(word)) {
      const previous = words[index - 1];
      const afterStarter = previous && ["yeah", "okay", "ok", "well", "and", "but"].includes(previous);

      if (index !== 0 && !afterStarter) {
        return;
      }
    }

    fillers.push({ word, timestamp: start, speaker });
  });

  return fillers;
}

export function computeMetrics(extraction: ExtractionResult): ComputedMetrics {
  const turns: Turn[] = [];
  const allFillers: FillerInstance[] = [];

  for (const segment of extraction.segments) {
    const duration = segment.end - segment.start;
    if (duration <= 0) {
      continue;
    }

    const words = tokenize(segment.text);
    const fillerInstances = detectFillers(segment.text, segment.start, segment.speaker);
    allFillers.push(...fillerInstances);

    turns.push({
      speaker: segment.speaker,
      start: segment.start,
      end: segment.end,
      duration: round(duration),
      transcript: segment.text,
      word_count: words.length,
      wpm: round((words.length / duration) * 60),
      filler_count: fillerInstances.length,
      filler_words: fillerInstances.map((filler) => filler.word),
    });
  }

  const pauses: Pause[] = [];
  for (let index = 1; index < extraction.segments.length; index += 1) {
    const previous = extraction.segments[index - 1];
    const current = extraction.segments[index];
    const gap = current.start - previous.end;

    if (gap >= PAUSE_THRESHOLD) {
      pauses.push({
        start: round(previous.end),
        end: round(current.start),
        duration: round(gap),
        context: current.speaker === previous.speaker ? "within_turn" : "between_turns",
        speaker_before: previous.speaker,
        speaker_after: current.speaker,
      });
    }
  }

  const userTurns = turns.filter((turn) => turn.speaker === "user");
  const agentTurns = turns.filter((turn) => turn.speaker === "agent");
  const userSpeakingTime = userTurns.reduce((total, turn) => total + turn.duration, 0);
  const agentSpeakingTime = agentTurns.reduce((total, turn) => total + turn.duration, 0);
  const userWordCount = userTurns.reduce((total, turn) => total + turn.word_count, 0);
  const agentWordCount = agentTurns.reduce((total, turn) => total + turn.word_count, 0);
  const userFillers = allFillers.filter((filler) => filler.speaker === "user");

  return {
    turns,
    fillers: allFillers,
    pauses,
    user_total_speaking_time: round(userSpeakingTime),
    agent_total_speaking_time: round(agentSpeakingTime),
    user_word_count: userWordCount,
    agent_word_count: agentWordCount,
    user_avg_wpm: round(userSpeakingTime > 0 ? (userWordCount / userSpeakingTime) * 60 : 0),
    agent_avg_wpm: round(agentSpeakingTime > 0 ? (agentWordCount / agentSpeakingTime) * 60 : 0),
    user_filler_count: userFillers.length,
    user_filler_rate_per_min: round(userSpeakingTime > 0 ? (userFillers.length / userSpeakingTime) * 60 : 0),
  };
}
