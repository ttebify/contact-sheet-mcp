import { z } from "zod";
import type { Cache } from "../cache.ts";
import { isAllowedUrl, type Net } from "../fetch.ts";
import { UNSPLASH } from "../licences.ts";
import { cleanLink, cleanText } from "../text.ts";
import { type Photo, type SearchRequest, type Source, UserError } from "../types.ts";
import { badStatus, keyRefused, parseList, size, tryAgain, valid } from "./shared.ts";

const SHAPE = { portrait: "portrait", landscape: "landscape", square: "squarish" } as const;
const REFERRAL = "utm_source=contact_sheet_mcp&utm_medium=referral";

const Item = z.object({
  id: z.string().regex(/^[\w-]{1,40}$/),
  width: size,
  height: size,
  // Paid Unsplash+ photos are served from another site, so this leaves them out.
  urls: z.object({ raw: z.string().refine((u) => isAllowedUrl(u) && new URL(u).hostname === "images.unsplash.com") }),
  links: z.object({ html: z.unknown() }),
  user: z.object({ name: z.unknown(), username: z.string().regex(/^[\w-]{1,60}$/) }),
});

/** Unsplash asks that every other part of its link, such as ixid, stays as it is. */
function sized(raw: string, width: number): string {
  const url = new URL(raw);
  for (const [name, value] of Object.entries({ w: String(width), fit: "max", fm: "jpg", q: "80" }))
    url.searchParams.set(name, value);
  return url.href;
}

export function unsplash(net: Net, cache: Cache, key: string): Source {
  const headers = { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" };
  return {
    id: "unsplash",
    async search({ query, orientation }: SearchRequest) {
      const params = new URLSearchParams({
        query,
        orientation: SHAPE[orientation],
        content_filter: "high",
        per_page: "30",
      });
      const { body } = await cache.get(["unsplash", params.toString()], async () => {
        const reply = await net.json(`https://api.unsplash.com/search/photos?${params}`, { headers });
        if (reply.status === 429 || (reply.status === 403 && reply.headers.get("x-ratelimit-remaining") === "0")) {
          throw new UserError(
            `Unsplash's hourly limit is reached (50 requests an hour for new keys). ${tryAgain(reply, "within the hour")}`,
          );
        }
        if (reply.status === 401 || reply.status === 403)
          throw keyRefused(
            "Unsplash",
            "UNSPLASH_ACCESS_KEY",
            "https://unsplash.com/oauth/applications (the Access Key, not the Secret Key)",
          );
        if (reply.status !== 200) throw badStatus("Unsplash", reply.status);
        return parseList(reply, "Unsplash", "results");
      });
      return valid(body, "results", Item).flatMap((item): Photo[] => {
        const page = cleanLink(item.links.html);
        const fileUrl = cleanLink(sized(item.urls.raw, 1600));
        if (!page || !fileUrl) return [];
        const creator = cleanText(item.user.name, item.user.username);
        const creatorUrl = `https://unsplash.com/@${item.user.username}?${REFERRAL}`;
        const scale = item.width && item.height ? Math.min(1, 1600 / item.width) : undefined;
        return [
          {
            key: `unsplash:${item.id}`,
            source: "Unsplash",
            creator,
            creatorUrl,
            pageUrl: `${page}${page.includes("?") ? "&" : "?"}${REFERRAL}`,
            fileUrl,
            width: scale && Math.round(item.width! * scale),
            height: scale && Math.round(item.height! * scale),
            tileUrl: sized(item.urls.raw, 400),
            previewUrl: sized(item.urls.raw, 1080),
            licence: UNSPLASH,
            credit: `Photo by ${creator} (${creatorUrl}) on Unsplash (https://unsplash.com/?${REFERRAL})`,
            sourceRule:
              "Unsplash asks API users to show the photo from this link. Change w= for another width, and keep the rest of the link.",
            reportUseUrl: `https://api.unsplash.com/photos/${item.id}/download`,
          },
        ];
      });
    },
    async reportUse(photo) {
      if (!photo.reportUseUrl) return;
      const reply = await net.json(photo.reportUseUrl, { headers });
      if (reply.status !== 200) throw new UserError(`Unsplash answered ${reply.status}.`);
    },
  };
}
