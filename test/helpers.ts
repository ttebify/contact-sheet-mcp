import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import sharp from "sharp";
import type { Fetch } from "../src/fetch.ts";
import { createApp } from "../src/server.ts";

export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const tempDir = () => mkdtemp(join(tmpdir(), "contact-sheet-test-"));

export const photo = (width = 400, height = 600, color = "#c84") =>
  sharp({ create: { width, height, channels: 3, background: color } }).jpeg().toBuffer();

export const json = (body: unknown, init?: ResponseInit) => new Response(JSON.stringify(body), init);

export const openverseItem = (n: number, extra: object = {}) => ({
  id: uuid(n),
  title: `Photo ${n}`,
  creator: `Creator ${n}`,
  creator_url: `https://www.flickr.com/photos/${n}`,
  foreign_landing_url: `https://www.flickr.com/photos/x/${n}`,
  url: `https://live.staticflickr.com/${n}.jpg`,
  license: "by",
  license_version: "2.0",
  source: "flickr",
  width: 800,
  height: 1200,
  mature: false,
  ...extra,
});

export interface Call {
  url: URL;
  headers: Headers;
  method: string;
}

/** A pretend internet. Anything the handler doesn't answer is a network failure. */
export function fakeFetch(handler: (url: URL, call: Call) => Response | undefined | Promise<Response | undefined>) {
  const calls: Call[] = [];
  const fetch = (async (input: URL, init: RequestInit = {}) => {
    const call = { url: new URL(input), headers: new Headers(init.headers), method: init.method ?? "GET" };
    calls.push(call);
    const response = await handler(call.url, call);
    if (!response) throw new TypeError(`fetch failed: ${call.url}`);
    return response;
  }) as unknown as Fetch;
  return { fetch, calls };
}

/** Openverse with the given results for every search, and a real picture for each. */
export async function openverseSite(items: object[] = Array.from({ length: 20 }, (_, i) => openverseItem(i + 1))) {
  const image = await photo();
  return (url: URL) => {
    if (url.hostname !== "api.openverse.org") return undefined;
    return url.pathname.endsWith("/thumb/") ? new Response(new Uint8Array(image)) : json({ results: items });
  };
}

export async function connect(options: { fetch: Fetch; env?: Record<string, string>; cacheDir?: string; timeoutMs?: number }) {
  const server = createApp({ ...options, env: options.env ?? {}, cacheDir: options.cacheDir ?? (await tempDir()) })();
  const client = new Client({ name: "test", version: "1" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  return {
    client,
    async call(name: string, args: Record<string, unknown>) {
      const result = await client.callTool({ name, arguments: args });
      const content = result.content as { type: string; text?: string; data?: string }[];
      return {
        isError: result.isError === true,
        text: content.filter((c) => c.type === "text").map((c) => c.text).join("\n"),
        image: content.filter((c) => c.type === "image").map((c) => Buffer.from(c.data!, "base64"))[0],
        images: content.filter((c) => c.type === "image").length,
      };
    },
  };
}
