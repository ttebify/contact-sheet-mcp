import { z } from "zod";
import type { Cache } from "../cache.ts";
import type { Net } from "../fetch.ts";
import { allows, creativeCommons } from "../licences.ts";
import { cleanLink, cleanText } from "../text.ts";
import { type Photo, type SearchRequest, type Source, UserError } from "../types.ts";
import { badStatus, FIX_KEY, parseJson, parseList, size, tryAgain, valid } from "./shared.ts";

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
      if (reply.status === 400 || reply.status === 401 || reply.status === 403) {
        throw new UserError(
          `Openverse didn't accept OPENVERSE_CLIENT_ID and OPENVERSE_CLIENT_SECRET. Removing both also works, and searches without an account. ${FIX_KEY}`,
        );
      }
      if (reply.status === 429) throw new UserError(`Openverse's limit is reached. ${tryAgain(reply, "later")}`);
      if (reply.status !== 200) throw badStatus("Openverse", reply.status);
      const parsed = z
        .object({ access_token: z.string(), expires_in: z.number() })
        .safeParse(parseJson(reply, "Openverse"));
      if (!parsed.success) throw new UserError("Openverse sent a reply that couldn't be read.");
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
              ? `Openverse's search limit is reached. ${tryAgain(reply, "later")} If the account is new, the user must click the link Openverse emailed them, or it keeps the lower limit.`
              : `Openverse's limit of 10 searches a day without an account is reached. ${tryAgain(reply, "tomorrow")} To search sooner, the user can add a free Pixabay or Unsplash key, or an Openverse account: https://ttebify.github.io/contact-sheet-mcp/sources#get-your-keys`,
          );
        }
        if (reply.status === 401 && account) {
          token = undefined;
          throw new UserError("Openverse ended this login. Search again to log in with a new one.");
        }
        if (reply.status !== 200) throw badStatus("Openverse", reply.status);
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
