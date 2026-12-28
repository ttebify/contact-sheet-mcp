import { z } from "zod";
import type { Cache } from "../cache.ts";
import type { Net } from "../fetch.ts";
import { allows, creativeCommons } from "../licences.ts";
import { cleanLink, cleanText } from "../text.ts";
import { type Photo, type SearchRequest, type Source, UserError } from "../types.ts";
import { parseJson, parseList, size, valid } from "./shared.ts";

const API = "https://api.openverse.org/v1";
const SHAPE = { portrait: "tall", landscape: "wide", square: "square" } as const;
const LICENCE_TYPE = { any: "", commercial: "commercial", commercial_and_edit: "commercial,modification" } as const;

const Item = z.object({
  id: z.uuid(),
  title: z.unknown(),
  creator: z.unknown(),
  creator_url: z.unknown(),
  foreign_landing_url: z.unknown(),
  url: z.unknown(),
  license: z.unknown(),
  license_version: z.unknown(),
  source: z
    .string()
    .regex(/^[\w-]{1,30}$/)
    .catch("unknown"),
  width: size,
  height: size,
  mature: z.unknown(),
});

export function openverse(net: Net, cache: Cache, account?: { id: string; secret: string }): Source {
  let searchesLeft: number | undefined;
  let token: { value: string; until: number } | undefined;

  async function authorization(): Promise<Record<string, string>> {
    if (!account) return {};
    if (!token || token.until < Date.now()) {
      const reply = await net.json(`${API}/auth_tokens/token/`, {
        method: "POST",
        keepSecrets: true,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: account.id,
          client_secret: account.secret,
        }).toString(),
      });
      const parsed = z
        .object({ access_token: z.string(), expires_in: z.number() })
        .safeParse(reply.status === 200 ? parseJson(reply, "Openverse") : undefined);
      if (!parsed.success) {
        throw new UserError(
          "Openverse didn't accept OPENVERSE_CLIENT_ID and OPENVERSE_CLIENT_SECRET. Correct them, or remove both to search without an account.",
        );
      }
      net.hide(parsed.data.access_token);
      token = { value: parsed.data.access_token, until: Date.now() + (parsed.data.expires_in - 60) * 1000 };
    }
    return { Authorization: `Bearer ${token.value}` };
  }

  return {
    id: "openverse",
    async search({ query, orientation, usage }: SearchRequest) {
      const params = new URLSearchParams({
        q: query,
        page_size: "20",
        aspect_ratio: SHAPE[orientation],
        mature: "false",
      });
      if (LICENCE_TYPE[usage]) params.set("license_type", LICENCE_TYPE[usage]);
      const { body } = await cache.get(["openverse", params.toString()], async () => {
        const reply = await net.json(`${API}/images/?${params}`, { headers: await authorization() });
        if (reply.status === 429) {
          throw new UserError(
            account
              ? "Openverse's search limit is reached. Try again later."
              : "Openverse's limit of 10 searches a day without an account is reached. A free Openverse account raises it, or add a Pixabay or Unsplash key.",
          );
        }
        if (reply.status !== 200) throw new UserError(`Openverse answered with an error (${reply.status}).`);
        const left = reply.headers.get("x-ratelimit-available-anon_search");
        if (left && /^\d{1,4}$/.test(left)) searchesLeft = Math.min(searchesLeft ?? Infinity, Number(left));
        return parseList(reply, "Openverse", "results");
      });
      return valid(body, "results", Item).flatMap((item): Photo[] => {
        const licence = creativeCommons(item.license, item.license_version);
        const pageUrl = cleanLink(item.foreign_landing_url);
        const fileUrl = cleanLink(item.url);
        if (!pageUrl || !fileUrl || item.mature === true || !allows(licence, usage)) return [];
        const creator = cleanText(item.creator, "Unknown creator");
        const title = cleanText(item.title, "Untitled", 80);
        const thumbnail = `${API}/images/${item.id}/thumb/`;
        return [
          {
            key: `openverse:${item.id}`,
            source: `Openverse/${item.source}`,
            creator,
            creatorUrl: cleanLink(item.creator_url),
            pageUrl,
            fileUrl,
            width: item.width,
            height: item.height,
            tileUrl: thumbnail,
            previewUrl: `${thumbnail}?full_size=true`,
            licence,
            credit: `"${title}" by ${creator}, ${licence.name} (${licence.url}), ${pageUrl}`,
            sourceRule: "Openverse doesn't verify licences. Confirm it on the photo's page.",
          },
        ];
      });
    },
    note() {
      const left = searchesLeft;
      searchesLeft = undefined;
      return left === undefined ? undefined : `Openverse: ${left} searches left today without an account.`;
    },
  };
}
