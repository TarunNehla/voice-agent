import { join } from "node:path";

const PROMPTS_DIR = join(import.meta.dir, "prompts");

export async function loadPrompt(filename: string, vars: Record<string, string> = {}) {
  const template = await Bun.file(join(PROMPTS_DIR, filename)).text();

  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    if (!(key in vars)) {
      return match;
    }

    return vars[key];
  });
}
