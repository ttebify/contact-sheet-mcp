import type { Cache } from "../cache.ts";
import type { Net } from "../fetch.ts";
import { SOURCE_IDS, type Source, type SourceId } from "../types.ts";
import { openverse } from "./openverse.ts";
import { pexels } from "./pexels.ts";
import { pixabay } from "./pixabay.ts";
import { unsplash } from "./unsplash.ts";

const TO_FIX = "To fix it, correct the server's MCP settings, then restart the agent.";
const NAMES: Record<SourceId, string> = {
  pixabay: "Pixabay",
  unsplash: "Unsplash",
  pexels: "Pexels",
  openverse: "Openverse",
};
const PLACEHOLDER = /^(\$\{.*\}|<.*>)$/;
const SETTINGS: Record<SourceId, string[]> = {
  pixabay: ["PIXABAY_API_KEY"],
  unsplash: ["UNSPLASH_ACCESS_KEY"],
  pexels: ["PEXELS_API_KEY"],
  openverse: ["OPENVERSE_CLIENT_ID", "OPENVERSE_CLIENT_SECRET"],
};

/** Unfilled placeholders such as "${PIXABAY_API_KEY}" count as no key. */
function setting(env: NodeJS.ProcessEnv, name: string): string | undefined {
  const value = env[name]?.trim();
  return value && !PLACEHOLDER.test(value) ? value : undefined;
}

/** Keys the user seems to have meant to set. Without this, they'd be ignored without a word. */
export function setupProblems(env: NodeJS.ProcessEnv): Map<SourceId, string> {
  const problems = new Map<SourceId, string>();
  for (const id of SOURCE_IDS) {
    const names = SETTINGS[id];
    const unfilled = names.filter((name) => PLACEHOLDER.test(env[name]?.trim() ?? ""));
    const missing = names.filter((name) => !setting(env, name));
    const effect =
      id === "openverse" ? "Openverse is being used without the account" : `${NAMES[id]} isn't being searched`;
    if (unfilled.length)
      problems.set(
        id,
        `${effect}, because ${unfilled.join(" and ")} still holds a placeholder instead of a real value. ${TO_FIX}`,
      );
    else if (missing.length && missing.length < names.length)
      problems.set(id, `${effect}, because ${missing.join(" and ")} is missing. ${TO_FIX}`);
  }
  return problems;
}

export function readySources(env: NodeJS.ProcessEnv, net: Net, cache: Cache): Source[] {
  const pixabayKey = setting(env, "PIXABAY_API_KEY");
  const unsplashKey = setting(env, "UNSPLASH_ACCESS_KEY");
  const pexelsKey = setting(env, "PEXELS_API_KEY");
  const id = setting(env, "OPENVERSE_CLIENT_ID");
  const secret = setting(env, "OPENVERSE_CLIENT_SECRET");
  for (const key of [pixabayKey, unsplashKey, pexelsKey, secret]) if (key) net.hide(key);
  return [
    ...(pixabayKey ? [pixabay(net, cache, pixabayKey)] : []),
    ...(unsplashKey ? [unsplash(net, cache, unsplashKey)] : []),
    ...(pexelsKey ? [pexels(net, cache, pexelsKey)] : []),
    openverse(net, cache, id && secret ? { id, secret } : undefined),
  ];
}
