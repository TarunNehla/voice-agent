import { relations } from "drizzle-orm";
import { jsonb, real, text, timestamp, pgTable } from "drizzle-orm/pg-core";
import type {
  AnalysisResult,
  ComputedMetrics,
  ExtractionResult,
  ImprovementResult,
} from "../analysis/types";
import { user } from "./auth-schema";

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  roomName: text("room_name").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  audioDuration: real("audio_duration"),
  audioS3Key: text("audio_s3_key"),
  status: text("status").notNull().default("recorded"),
});

export const analysisJobs = pgTable("analysis_jobs", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessions.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("pending"),
  currentStep: text("current_step"),
  error: text("error"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const analysisResults = pgTable("analysis_results", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .unique()
    .references(() => sessions.id, { onDelete: "cascade" }),
  extraction: jsonb("extraction").notNull().$type<ExtractionResult>(),
  metrics: jsonb("metrics").notNull().$type<ComputedMetrics>(),
  analysis: jsonb("analysis").notNull().$type<AnalysisResult>(),
  improvement: jsonb("improvement").notNull().$type<ImprovementResult>(),
  pipelineVersion: text("pipeline_version").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const sessionsRelations = relations(sessions, ({ many, one }) => ({
  user: one(user, {
    fields: [sessions.userId],
    references: [user.id],
  }),
  jobs: many(analysisJobs),
  result: one(analysisResults),
}));

export const analysisJobsRelations = relations(analysisJobs, ({ one }) => ({
  session: one(sessions, {
    fields: [analysisJobs.sessionId],
    references: [sessions.id],
  }),
}));

export const analysisResultsRelations = relations(analysisResults, ({ one }) => ({
  session: one(sessions, {
    fields: [analysisResults.sessionId],
    references: [sessions.id],
  }),
}));
