const transcriptSegment = {
  type: "object",
  additionalProperties: false,
  properties: {
    speaker: { type: "string", enum: ["user", "agent"] },
    start: { type: "number" },
    end: { type: "number" },
    text: { type: "string" },
  },
  required: ["speaker", "start", "end", "text"],
};

const criticalMoment = {
  type: "object",
  additionalProperties: false,
  properties: {
    id: { type: "string" },
    timestamp_start: { type: "number" },
    timestamp_end: { type: "number" },
    original_text: { type: "string" },
    layer: { type: "string", enum: ["clarity", "signal_to_noise", "delivery"] },
    problem: { type: "string" },
    action: { type: "string" },
  },
  required: ["id", "timestamp_start", "timestamp_end", "original_text", "layer", "problem", "action"],
};

const rewrite = {
  type: "object",
  additionalProperties: false,
  properties: {
    critical_moment_id: { type: "string" },
    original_text: { type: "string" },
    improved_text: { type: "string" },
    explanation: { type: "string" },
    layer: { type: "string", enum: ["clarity", "signal_to_noise", "delivery"] },
  },
  required: ["critical_moment_id", "original_text", "improved_text", "explanation", "layer"],
};

export const extractionResponseSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    session_id: { type: "string" },
    audio_duration: { type: "number" },
    segments: { type: "array", items: transcriptSegment },
  },
  required: ["session_id", "audio_duration", "segments"],
};

export const analysisResponseSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    session_id: { type: "string" },
    actionable_items: {
      type: "array",
      minItems: 0,
      maxItems: 5,
      items: criticalMoment,
    },
    summary: { type: "string" },
  },
  required: ["session_id", "actionable_items", "summary"],
};

export const rewriteResponseSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    rewrites: { type: "array", items: rewrite },
  },
  required: ["rewrites"],
};
