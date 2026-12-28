import type { Cache } from "../cache.ts";
import type { Net } from "../fetch.ts";
import type { Source } from "../types.ts";
import { openverse } from "./openverse.ts";
import { pexels } from "./pexels.ts";
import { pixabay } from "./pixabay.ts";
import { unsplash } from "./unsplash.ts";

export const SOURCE_IDS = ["openverse", "pexels", "pixabay", "unsplash"] as const;

/** Unfilled placeholders such as "${PIXABAY_API_KEY}" count as no key. */
function setting(env: NodeJS.ProcessEnv, name: string): string | undefined {
  const value = env[name]?.trim();
  return value && !/^(\$\{.*\}|<.*>)$/.test(value) ? value : undefined;
}

/** Sources that are ready to use. Adding one means one new file and one line here. */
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
