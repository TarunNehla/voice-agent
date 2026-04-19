export const scenarios = [
  { key: "job-interview", label: "Job Interview" },
  { key: "sales-pitch", label: "Sales Pitch" },
  { key: "difficult-conversation", label: "Difficult Conversation" },
  { key: "cold-outreach", label: "Cold Outreach" },
  { key: "presentation", label: "Presentation" },
  { key: "small-talk", label: "Small Talk" },
] as const;

export type Scenario = (typeof scenarios)[number];
export type ScenarioKey = Scenario["key"];

export const DEFAULT_SCENARIO_KEY: ScenarioKey = "job-interview";

const scenariosByKey = new Map<string, Scenario>(
  scenarios.map((scenario) => [scenario.key, scenario]),
);

export function isScenarioKey(value: unknown): value is ScenarioKey {
  return typeof value === "string" && scenariosByKey.has(value);
}

export function getScenarioByKey(key: ScenarioKey) {
  return scenariosByKey.get(key) ?? scenariosByKey.get(DEFAULT_SCENARIO_KEY)!;
}
