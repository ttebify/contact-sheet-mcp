import { UserError } from "./types.ts";

export type Fetch = typeof globalThis.fetch;

const ALLOWED_HOSTS = new Set([
  "api.openverse.org",
  "pixabay.com",
  "cdn.pixabay.com",
  "api.unsplash.com",
  "images.unsplash.com",
  "api.pexels.com",
  "images.pexels.com",
]);

const MAX_REDIRECTS = 3;
const USER_AGENT = "contact-sheet-mcp (+https://github.com/ttebify/contact-sheet-mcp)";

export function isAllowedUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2000) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.port && !url.username && !url.password && ALLOWED_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

export interface Reply {
  status: number;
  headers: Headers;
  body: Buffer;
}

export interface NetOptions {
  headers?: Record<string, string>;
  method?: "GET" | "POST";
  body?: string;
  maxBytes: number;
  timeoutMs: number;
  /** Only for the reply that hands us an access token. */
  keepSecrets?: boolean;
}

/** Limits how many requests run at once, across every tool call. */
class Gate {
  #free: number;
  #waiting: (() => void)[] = [];
  constructor(size: number) {
    this.#free = size;
  }
  async run<T>(work: () => Promise<T>): Promise<T> {
    if (this.#free > 0) this.#free--;
    else await new Promise<void>((resolve) => this.#waiting.push(resolve));
    try {
      return await work();
    } finally {
      const next = this.#waiting.shift();
      if (next) next();
      else this.#free++;
    }
  }
}

export class Net {
  #fetch: Fetch;
  #gate = new Gate(24);
  #timeoutMs: number;
  #secrets = new Set<string>();

  constructor(fetchImpl: Fetch = globalThis.fetch, timeoutMs = 10_000) {
    this.#fetch = fetchImpl;
    this.#timeoutMs = timeoutMs;
  }

  /** Removes a key from every later reply, in case a site repeats it back to us. */
  hide(secret: string): void {
    if (secret.length < 8) return;
    this.#secrets.add(secret).add(encodeURIComponent(secret));
  }

  /**
   * Error messages name the site, never the address, because Pixabay's key is
   * part of the address.
   */
  async request(address: string, options: NetOptions): Promise<Reply> {
    if (!isAllowedUrl(address)) throw new UserError("Refused to connect to a site that isn't a known photo source.");
    return this.#gate.run(async () => {
      const signal = AbortSignal.timeout(options.timeoutMs);
      const first = new URL(address);
      let url = first;
      try {
        for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
          const response = await this.#fetch(url, {
            method: options.method ?? "GET",
            // Keys go to the site they belong to, and nowhere else.
            headers: { "User-Agent": USER_AGENT, ...(url.origin === first.origin ? options.headers : {}) },
            ...(options.body === undefined ? {} : { body: options.body }),
            redirect: "manual",
            signal,
          });
          if (response.status >= 300 && response.status < 400) {
            await response.body?.cancel();
            const next = response.headers.get("location");
            const target = next ? new URL(next, url) : undefined;
            if (!target || options.method === "POST" || !isAllowedUrl(target.href)) {
              throw new UserError(`${first.hostname} redirected to a site that isn't a known photo source.`);
            }
            url = target;
            continue;
          }
          return {
            status: response.status,
            headers: response.headers,
            body: await readCapped(response, options.maxBytes, first.hostname),
          };
        }
        throw new UserError(`${first.hostname} redirected too many times.`);
      } catch (error) {
        if (error instanceof UserError) throw error;
        if (signal.aborted) throw new UserError(`${first.hostname} took too long to answer. Try again.`);
        throw new UserError(
          `Couldn't reach ${first.hostname}. The internet connection may be down, or a firewall or sandbox may be blocking it.`,
        );
      }
    });
  }

  async json(address: string, options: Partial<NetOptions> = {}): Promise<Reply> {
    const reply = await this.request(address, { maxBytes: 3_000_000, timeoutMs: this.#timeoutMs, ...options });
    if (options.keepSecrets) return reply;
    let body = reply.body.toString("utf8");
    for (const secret of this.#secrets) body = body.replaceAll(secret, "[key]");
    return { ...reply, body: Buffer.from(body) };
  }

  async image(address: string): Promise<Buffer> {
    const reply = await this.request(address, { maxBytes: 12_000_000, timeoutMs: this.#timeoutMs });
    if (reply.status !== 200) throw new UserError(`${new URL(address).hostname} answered ${reply.status}.`);
    return reply.body;
  }
}

async function readCapped(response: Response, max: number, host: string): Promise<Buffer> {
  if (!response.body) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  // Counted while reading, because the declared size can be wrong or missing.
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > max) throw new UserError(`${host} sent more data than expected.`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
