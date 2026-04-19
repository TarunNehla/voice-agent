export const scenarios = [
  { key: "communication-friend", label: "Communication Friend" },
] as const;

export type Scenario = (typeof scenarios)[number];
export type ScenarioKey = Scenario["key"];

export const DEFAULT_SCENARIO_KEY: ScenarioKey = "communication-friend";

const scenariosByKey = new Map<string, Scenario>(
  scenarios.map((scenario) => [scenario.key, scenario]),
);

export function isScenarioKey(value: unknown): value is ScenarioKey {
  return typeof value === "string" && scenariosByKey.has(value);
}

export function getScenarioByKey(key: ScenarioKey) {
  return scenariosByKey.get(key) ?? scenariosByKey.get(DEFAULT_SCENARIO_KEY)!;
}
