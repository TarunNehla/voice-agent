export const scenarios = [
  {
    key: "job-interview",
    label: "Job Interview",
    description: "Tell your story well",
    difficulty: "Intermediate",
    iconBackground: "#eeedfe",
    iconColor: "#3c3489",
    accentColor: "#534ab7",
    partnerName: "Alex",
    partnerInitial: "A",
  },
  {
    key: "sales-pitch",
    label: "Sales Pitch",
    description: "Lead with value",
    difficulty: "Advanced",
    iconBackground: "#e1f5ee",
    iconColor: "#085041",
    accentColor: "#1d9e75",
    partnerName: "Morgan",
    partnerInitial: "M",
  },
  {
    key: "difficult-conversation",
    label: "Difficult Conversation",
    description: "Stay clear under pressure",
    difficulty: "Advanced",
    iconBackground: "#faeeda",
    iconColor: "#633806",
    accentColor: "#ba7517",
    partnerName: "Riley",
    partnerInitial: "R",
  },
  {
    key: "cold-outreach",
    label: "Cold Outreach",
    description: "Sharp opener",
    difficulty: "Intermediate",
    iconBackground: "#e6f1fb",
    iconColor: "#0c447c",
    accentColor: "#2563eb",
    partnerName: "Jordan",
    partnerInitial: "J",
  },
  {
    key: "presentation",
    label: "Presentation",
    description: "Structure and presence",
    difficulty: "Intermediate",
    iconBackground: "#faece7",
    iconColor: "#712b13",
    accentColor: "#dc6d3d",
    partnerName: "Casey",
    partnerInitial: "C",
  },
  {
    key: "small-talk",
    label: "Small Talk",
    description: "Natural and warm",
    difficulty: "Beginner",
    iconBackground: "#f1efe8",
    iconColor: "#444441",
    accentColor: "#6b7280",
    partnerName: "Taylor",
    partnerInitial: "T",
  },
] as const;

export type Scenario = (typeof scenarios)[number];
export type ScenarioKey = Scenario["key"];

export const DEFAULT_SCENARIO_KEY: ScenarioKey = "job-interview";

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
