import type { CallToolResult } from "@modelcontextprotocol/server";
import type { Net } from "./fetch.ts";
import { describe, message, summary, text, withPictures } from "./results.ts";
import { buildPreview, buildSheet, GRIDS, type Labelled, makeTile } from "./sheet.ts";
import { type Orientation, type Photo, type Source, type SourceId, type Usage, UserError } from "./types.ts";

/** No I or O, which look like 1 and 0. */
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const SHEETS_KEPT = 50;
/** Showing only 6 per theme hid photos that people would have picked. */
const PHOTOS_PER_THEME = 12;

interface Search {
  orientation: Orientation;
  themes: Theme[];
  seen: Set<string>;
  /** Photos that failed while others loaded. They get one more try. */
  retried: Set<string>;
}

interface Theme {
  query: string;
  waiting: Photo[];
  /** Why there may be no photos at all. */
  outcome: "found" | "nothing" | "failed";
  /** Photos given up on, because they never loaded. */
  lost: number;
}

interface Loaded {
  photo: Photo;
  tile: Buffer;
}

interface Group {
  loaded: Loaded[];
  failed: number;
}

export interface FindInput {
  queries: string[];
  orientation: Orientation;
  usage: Usage;
  sheets?: number | undefined;
  sources?: SourceId[] | undefined;
}

export interface MoreInput {
  sheet: string;
  queries?: string[] | undefined;
  sheets: number;
}

/** Remembers which photo is behind each number. `usual` are the sources searched when none are named. */
export function createSession(sources: Source[], usual: SourceId[], net: Net, setup = new Map<SourceId, string>()) {
  const ids = sources.map((source) => source.id);
  const sheets = new Map<string, { photos: Photo[]; search: Search }>();
  const reported = new Set<string>();
  const unmentioned = new Set(setup.keys());
  let sheetCount = 0;

  function nextLetter(): string {
    const index = sheetCount++;
    const first = Math.floor(index / LETTERS.length) % (LETTERS.length + 1);
    return (first ? LETTERS[first - 1]! : "") + LETTERS[index % LETTERS.length]!;
  }

  async function findPhotos(input: FindInput): Promise<CallToolResult> {
    const queries = [...new Map(input.queries.map((q) => [q.toLowerCase(), q])).values()];
    const wanted = sources.filter((source) => (input.sources ?? usual).includes(source.id));
    const notes = new Set<string>();
    const problems = new Set<string>();
    // Each setup problem is mentioned once, and again only if that source is asked for.
    for (const [id, problem] of setup) if (unmentioned.delete(id) || input.sources?.includes(id)) problems.add(problem);
    for (const id of input.sources ?? [])
      if (!ids.includes(id) && !setup.has(id)) notes.add(`${id} was skipped because it has no key.`);
    if (!wanted.length)
      throw new UserError(
        [`None of those sources are set up. Ready now: ${ids.join(", ")}.`, ...toTell(problems)].join("\n"),
      );

    const themes = await Promise.all(
      queries.map(async (query): Promise<Theme> => {
        let failures = 0;
        const lists = await Promise.all(
          wanted.map(async (source) => {
            try {
              return await source.search({ query, orientation: input.orientation, usage: input.usage });
            } catch (error) {
              failures++;
              problems.add(message(error));
              return [];
            }
          }),
        );
        const waiting = interleave(lists);
        const outcome = waiting.length ? "found" : failures === wanted.length ? "failed" : "nothing";
        return { query, waiting, outcome, lost: 0 };
      }),
    );

    for (const source of wanted) {
      const note = source.note?.();
      if (note) notes.add(note);
    }

    const { columns, rows } = GRIDS[input.orientation];
    const search: Search = {
      orientation: input.orientation,
      themes,
      seen: new Set(),
      retried: new Set(),
    };
    const foundAny = themes.some(({ outcome }) => outcome === "found");
    const wantedSheets = input.sheets ?? Math.ceil((queries.length * PHOTOS_PER_THEME) / (columns * rows));
    const unloaded = new Set<string>();
    const result = await showNext(search, search.themes, wantedSheets, toTell(problems), [...notes], unloaded);
    if (result) return result;
    const allFailed = themes.every(({ outcome }) => outcome === "failed");
    if (!foundAny && !wanted.some((source) => source.id === "openverse"))
      notes.add('Openverse wasn\'t searched. To include it, set sources to ["openverse"].');
    const reason = foundAny ? noneLoaded(unloaded) : "No photos found. Try fewer or simpler words.";
    return text([...toTell(problems), ...(allFailed ? [] : [reason]), ...notes].join("\n"), allFailed || foundAny);
  }

  async function morePhotos(input: MoreInput): Promise<CallToolResult> {
    const search = sheets.get(input.sheet.toUpperCase())?.search;
    if (!search)
      throw new UserError(
        `There's no sheet ${input.sheet.toUpperCase()} in this session. Search again with find_photos.`,
      );
    const names = input.queries?.map((query) => query.toLowerCase());
    const themes = search.themes.filter(({ query }) => !names || names.includes(query.toLowerCase()));
    if (!themes.length)
      throw new UserError(
        `Search phrases on that sheet: ${search.themes.map(({ query }) => `"${query}"`).join(", ")}.`,
      );
    const unloaded = new Set<string>();
    const result = await showNext(search, themes, input.sheets, [], [], unloaded);
    if (result) return result;
    if (themes.some(({ waiting }) => waiting.length)) return text(noneLoaded(unloaded), true);
    const lost = themes.reduce((sum, theme) => sum + theme.lost, 0);
    const except = lost ? `, apart from ${lost} ${lost === 1 ? "photo" : "photos"} that couldn't be loaded` : "";
    return text(`That's everything these searches found${except}. Try different words with find_photos.`);
  }

  async function showNext(
    search: Search,
    themes: Search["themes"],
    count: number,
    first: string[],
    notes: string[],
    unloaded: Set<string>,
  ): Promise<CallToolResult | undefined> {
    const { orientation } = search;
    const perSheet = GRIDS[orientation].columns * GRIDS[orientation].rows;
    const groups = await takeNext(themes, perSheet * count, search, net, unloaded);
    const all = groups.flatMap(({ loaded }) => loaded);
    if (!all.length) return undefined;

    const labels = new Map<Loaded, string>();
    const pictures: Buffer[] = [];
    for (let start = 0; start < all.length; start += perSheet) {
      const page = all.slice(start, start + perSheet);
      const letter = nextLetter();
      sheets.set(letter, { photos: page.map(({ photo }) => photo), search });
      if (sheets.size > SHEETS_KEPT) sheets.delete(sheets.keys().next().value!);
      const tiles = page.map((item, i) => ({ label: `${letter}${i + 1}`, image: item.tile }));
      page.forEach((item, i) => {
        labels.set(item, tiles[i]!.label);
      });
      pictures.push((await buildSheet(tiles, orientation)).data);
    }

    const lines = groups.flatMap(({ loaded, failed }, i) => {
      const theme = themes[i]!;
      const { query, waiting } = theme;
      const left = waiting.filter((photo) => !search.seen.has(photo.key)).length;
      return [
        `"${query}"${loaded.length ? "" : `: ${whyEmpty(theme, failed)}`}${left ? ` (${left} more waiting)` : ""}`,
        ...loaded.map((item) => `${labels.get(item)}  ${summary(item.photo)}`),
      ];
    });
    return withPictures(
      pictures,
      [...first, ...(first.length ? [""] : []), ...lines, ...(notes.length ? ["", ...notes] : [])].join("\n"),
    );
  }

  function lookUp(numbers: string[]) {
    const labels = [...new Set(numbers.map((n) => n.toUpperCase()))];
    const chosen: { label: string; photo: Photo }[] = [];
    const unknown: string[] = [];
    for (const label of labels) {
      const [, letter, number] = /^([A-Z]+)(\d+)$/.exec(label)!;
      const photo = sheets.get(letter!)?.photos[Number(number) - 1];
      if (photo) chosen.push({ label, photo });
      else unknown.push(label);
    }
    const missing = unknown.length
      ? `Not on any sheet from this session: ${unknown.join(", ")}. Numbers are forgotten when the server restarts, so search again if needed.`
      : "";
    if (!chosen.length) throw new UserError(missing);
    return { labels, chosen, missing };
  }

  async function getPhotos(numbers: string[]): Promise<CallToolResult> {
    const { labels, chosen, missing } = lookUp(numbers);
    const notes = missing ? [missing] : [];
    const images: Labelled[] = [];
    await Promise.all(
      chosen.map(async ({ label, photo }) => {
        const image = await loadPreview(photo, net);
        if (image) images.push({ label, image });
        else notes.push(`${label} couldn't be shown larger. Its details are still below.`);
      }),
    );
    images.sort((a, b) => labels.indexOf(a.label) - labels.indexOf(b.label));
    const details = chosen.map(({ label, photo }) => describe(label, photo));
    const body = [
      ...details,
      "Licences cover the photo itself. People, brands and artwork shown in it may need separate permission.",
      ...notes,
    ].join("\n\n");
    return images.length ? withPictures([(await buildPreview(images)).data], body) : text(body);
  }

  /** Only Unsplash asks for this. Looking at a photo doesn't count, so the agent has to say when it's used. */
  async function photosUsed(numbers: string[]): Promise<CallToolResult> {
    const { chosen, missing } = lookUp(numbers);
    let failed = false;
    const lines = await Promise.all(
      chosen.map(async ({ label, photo }) => {
        const source = sources.find((s) => photo.key.startsWith(`${s.id}:`));
        if (!source?.reportUse) return `${label} doesn't need reporting. Only Unsplash asks for it.`;
        if (reported.has(photo.key)) return `Unsplash already knows that ${label} was used.`;
        reported.add(photo.key);
        try {
          await source.reportUse(photo);
          return `Unsplash was told that ${label} was used.`;
        } catch (error) {
          reported.delete(photo.key);
          failed = true;
          return `Unsplash couldn't be told that ${label} was used. ${message(error)}`;
        }
      }),
    );
    return text([...lines, ...(missing ? [missing] : [])].join("\n"), failed);
  }

  return { findPhotos, morePhotos, getPhotos, photosUsed };
}

async function takeNext(
  themes: Search["themes"],
  places: number,
  { seen, retried, orientation }: Search,
  net: Net,
  unloaded: Set<string>,
): Promise<Group[]> {
  const groups: Loaded[][] = themes.map(() => []);
  const failed: { photo: Photo; group: number }[] = [];
  // One round for the first choices, and two more to fill gaps.
  for (let round = 0; round < 3; round++) {
    const picks: { photo: Photo; group: number }[] = [];
    const counts = groups.map((group) => group.length);
    let free = places - groups.flat().length;
    while (free > 0 && themes.some(({ waiting }) => waiting.length)) {
      const sizes = themes.map(({ waiting }, i) => (waiting.length ? counts[i]! : Infinity));
      const group = sizes.indexOf(Math.min(...sizes));
      const photo = themes[group]!.waiting.shift()!;
      if (seen.has(photo.key)) continue;
      seen.add(photo.key);
      picks.push({ photo, group });
      counts[group]!++;
      free--;
    }
    if (!picks.length) break;
    const loaded = await Promise.all(
      picks.map(async ({ photo, group }) => {
        const tile = await net
          .image(photo.tileUrl)
          .then((data) => makeTile(data, orientation))
          .catch((error) => {
            unloaded.add(message(error));
            return undefined;
          });
        return tile && { photo, tile, group };
      }),
    );
    loaded.forEach((item, i) => {
      if (item) groups[item.group]!.push(item);
      else failed.push(picks[i]!);
    });
    // The site is probably blocked. More rounds of timeouts could outlast the agent's own time limit.
    if (!groups.flat().length) break;
  }
  // Keep them for another try. If nothing loaded, the site or connection is down, so that try doesn't count.
  const anyLoaded = groups.some((group) => group.length);
  for (const { photo, group } of failed) {
    const theme = themes[group]!;
    if (retried.has(photo.key)) {
      theme.lost++;
      continue;
    }
    if (anyLoaded) retried.add(photo.key);
    seen.delete(photo.key);
    theme.waiting.push(photo);
  }
  return groups.map((loaded, i) => ({ loaded, failed: failed.filter(({ group }) => group === i).length }));
}

/** Goes above the photos: agents left problems out of their answer when these came after a long list. */
const toTell = (problems: Set<string>) =>
  problems.size ? ["Tell the user:", ...[...problems].map((problem) => `- ${problem}`)] : [];

function whyEmpty({ outcome }: Theme, failed: number): string {
  if (outcome === "failed") return "couldn't be searched";
  if (outcome === "nothing") return "nothing found";
  return failed ? "photos were found, but couldn't be loaded" : "all its photos have been shown";
}

const noneLoaded = (reasons: Set<string>) =>
  ["Photos were found, but none could be loaded. Try again.", ...[...reasons].slice(0, 3)].join("\n");

async function loadPreview(photo: Photo, net: Net): Promise<Buffer | undefined> {
  for (const address of [photo.previewUrl, photo.tileUrl]) {
    try {
      const image = await net.image(address);
      await buildPreview([{ label: "", image }]);
      return image;
    } catch {
      // Try the smaller copy.
    }
  }
  return undefined;
}

function interleave<T>(lists: T[][]): T[] {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  return Array.from({ length: longest }, (_, i) => lists.flatMap((list) => (i < list.length ? [list[i]!] : []))).flat();
}
