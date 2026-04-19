export const scenarios = [
  {
    key: "communication-friend",
    label: "Communication Friend",
    description: "A friend who gets the conversation going",
    difficulty: "Casual",
    iconBackground: "#eeedfe",
    iconColor: "#3c3489",
    accentColor: "#534ab7",
    partnerName: "Sam",
    partnerInitial: "S",
  },
] as const;

export type Scenario = (typeof scenarios)[number];
export type ScenarioKey = Scenario["key"];

export const DEFAULT_SCENARIO_KEY: ScenarioKey = "communication-friend";

const scenariosByKey = new Map<string, Scenario>(
  scenarios.map((scenario) => [scenario.key, scenario]),
);

export function getScenarioByKey(key: string | null | undefined): Scenario {
  return scenariosByKey.get(key ?? "") ?? scenariosByKey.get(DEFAULT_SCENARIO_KEY)!;
}

export function getScenarioFromRoomName(roomName: string | null | undefined) {
  if (!roomName) {
    return null;
  }

  return scenarios.find((scenario) => roomName.startsWith(`${scenario.key}-`)) ?? null;
}

export function formatScenarioTitleFromRoomName(roomName: string | null | undefined) {
  const scenario = getScenarioFromRoomName(roomName);

  if (scenario) {
    return scenario.label;
  }

  if (!roomName || roomName.startsWith("room-")) {
    return "Practice session";
  }

  return roomName
    .split("-")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}
