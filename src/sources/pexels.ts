import { z } from "zod";
import type { Cache } from "../cache.ts";
import { isAllowedUrl, type Net } from "../fetch.ts";
import { PEXELS } from "../licences.ts";
import { cleanLink, cleanText } from "../text.ts";
import { type Photo, type SearchRequest, type Source, UserError } from "../types.ts";
import { badStatus, keyRefused, parseList, size, valid } from "./shared.ts";

const image = z.string().refine((u) => isAllowedUrl(u) && new URL(u).hostname === "images.pexels.com");

const Item = z.object({
  id: z.number().int().positive(),
  width: size,
  height: size,
  url: z.unknown(),
  photographer: z.unknown(),
  photographer_url: z.unknown(),
  src: z.object({ original: image, large2x: image, medium: image }),
});

export function pexels(net: Net, cache: Cache, key: string): Source {
  return {
    id: "pexels",
    async search({ query, orientation }: SearchRequest) {
      const params = new URLSearchParams({ query, orientation, per_page: "40" });
      const { body } = await cache.get(["pexels", params.toString()], async () => {
        const reply = await net.json(`https://api.pexels.com/v1/search?${params}`, { headers: { Authorization: key } });
        if (reply.status === 429)
          throw new UserError(
            "Pexels' limit is reached (usually 200 requests an hour and 20,000 a month). Try again in an hour. If it still fails, the monthly limit is the likely cause.",
          );
        if (reply.status === 401 || reply.status === 403)
          throw keyRefused("Pexels", "PEXELS_API_KEY", "https://www.pexels.com/api/ (after logging in)");
        if (reply.status !== 200) throw badStatus("Pexels", reply.status);
        return parseList(reply, "Pexels", "photos");
      });
      return valid(body, "photos", Item).flatMap((item): Photo[] => {
        const pageUrl = cleanLink(item.url);
        const fileUrl = cleanLink(item.src.original);
        if (!pageUrl || !fileUrl) return [];
        const creator = cleanText(item.photographer, "Unknown creator");
        return [
          {
            key: `pexels:${item.id}`,
            source: "Pexels",
            creator,
            creatorUrl: cleanLink(item.photographer_url),
            pageUrl,
            fileUrl,
            width: item.width,
            height: item.height,
            tileUrl: item.src.medium,
            previewUrl: item.src.large2x,
            licence: PEXELS,
            credit: `Photo by ${creator} on Pexels, ${pageUrl}`,
          },
        ];
      });
    },
  };
}
