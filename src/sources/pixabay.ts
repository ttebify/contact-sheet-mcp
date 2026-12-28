import { z } from "zod";
import type { Cache } from "../cache.ts";
import { isAllowedUrl, type Net } from "../fetch.ts";
import { PIXABAY } from "../licences.ts";
import { cleanLink, cleanText } from "../text.ts";
import { type Photo, type SearchRequest, type Source, UserError } from "../types.ts";
import { badStatus, keyRefused, parseList, size, tryAgain, valid } from "./shared.ts";

const SHAPE = { portrait: "vertical", landscape: "horizontal", square: "all" } as const;

const Item = z.object({
  id: z.number().int().positive(),
  pageURL: z.unknown(),
  webformatURL: z.string().refine(isAllowedUrl),
  largeImageURL: z.string().refine(isAllowedUrl),
  imageWidth: size,
  imageHeight: size,
  user: z.unknown(),
  user_id: z.number().int().positive().optional().catch(undefined),
});

/** The large copy Pixabay gives everyone is at most 1280 px on its longest side. */
function largeSize(width?: number, height?: number) {
  if (!width || !height) return {};
  const scale = Math.min(1, 1280 / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export function pixabay(net: Net, cache: Cache, key: string): Source {
  return {
    id: "pixabay",
    async search({ query, orientation }: SearchRequest) {
      const params = new URLSearchParams({
        q: query,
        image_type: "photo",
        orientation: SHAPE[orientation],
        safesearch: "true",
        per_page: "50",
      });
      const { body } = await cache.get(["pixabay", params.toString()], async () => {
        const reply = await net.json(`https://pixabay.com/api/?${new URLSearchParams({ key })}&${params}`);
        const text = reply.status === 200 ? "" : reply.body.toString("utf8", 0, 500);
        if (reply.status === 429) throw new UserError(`Pixabay's limit is reached. ${tryAgain(reply, "in a minute")}`);
        if (reply.status === 401 || reply.status === 403 || /api key/i.test(text)) {
          throw keyRefused("Pixabay", "PIXABAY_API_KEY", "https://pixabay.com/api/docs/ (after logging in)");
        }
        if (reply.status !== 200) throw badStatus("Pixabay", reply.status);
        return parseList(reply, "Pixabay", "hits");
      });
      let items = valid(body, "hits", Item);
      if (orientation === "square") {
        // Pixabay can't search for square photos, so use the ones closest to square.
        const distance = (i: (typeof items)[number]) => Math.abs(Math.log((i.imageWidth ?? 3) / (i.imageHeight ?? 2)));
        items = items.filter((i) => distance(i) < 0.45);
      }
      return items.flatMap((item): Photo[] => {
        const pageUrl = cleanLink(item.pageURL);
        const fileUrl = cleanLink(item.largeImageURL);
        if (!pageUrl || !fileUrl) return [];
        const creator = cleanText(item.user, "Unknown creator");
        return [
          {
            key: `pixabay:${item.id}`,
            source: "Pixabay",
            creator,
            creatorUrl: item.user_id ? `https://pixabay.com/users/${item.user_id}/` : undefined,
            pageUrl,
            fileUrl,
            ...largeSize(item.imageWidth, item.imageHeight),
            tileUrl: item.webformatURL.replace(/_640(\.\w+)$/, "_340$1"),
            previewUrl: item.largeImageURL,
            licence: PIXABAY,
            credit: `Photo by ${creator} on Pixabay, ${pageUrl}`,
            sourceRule:
              "Pixabay doesn't allow linking to its image files permanently, and this link expires. Use a downloaded copy.",
          },
        ];
      });
    },
  };
}
