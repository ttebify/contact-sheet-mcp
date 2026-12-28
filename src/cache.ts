import { createHash, randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { mkdir, open, readdir, rename, stat, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const MAX_FILE = 6_000_000;
const OURS = /^[0-9a-f]{64}\.json(\.[0-9a-f-]{36}\.tmp)?$/;

export function defaultCacheDir(env: NodeJS.ProcessEnv = process.env): string {
  const base =
    process.platform === "darwin"
      ? join(homedir(), "Library", "Caches")
      : process.platform === "win32"
        ? (env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"))
        : env.XDG_CACHE_HOME && isAbsolute(env.XDG_CACHE_HOME)
          ? env.XDG_CACHE_HOME
          : join(homedir(), ".cache");
  return join(base, "contact-sheet-mcp");
}

/**
 * Keeps search replies for 24 hours. Pixabay requires this, and it saves the
 * daily limits of the others. If the disk can't be used, memory still works.
 */
export class Cache {
  #dir: string;
  #now: () => number;
  #memory = new Map<string, { savedAt: number; body: unknown }>();
  #running = new Map<string, Promise<{ body: unknown; fresh: boolean }>>();

  constructor(dir: string, now: () => number = Date.now) {
    this.#dir = dir;
    this.#now = now;
  }

  /** Identical searches made at the same time share one request. */
  get(parts: string[], load: () => Promise<unknown>): Promise<{ body: unknown; fresh: boolean }> {
    const name = createHash("sha256").update(JSON.stringify(parts)).digest("hex");
    const running = this.#running.get(name);
    if (running) return running;
    const work = this.#lookup(name, load).finally(() => this.#running.delete(name));
    this.#running.set(name, work);
    return work;
  }

  async #lookup(name: string, load: () => Promise<unknown>) {
    const remembered = this.#memory.get(name);
    if (remembered && this.#isCurrent(remembered.savedAt)) return { body: remembered.body, fresh: false };
    // Another copy of the server may have saved this search since.
    const saved = await this.#read(name);
    if (saved && this.#isCurrent(saved.savedAt)) return { body: saved.body, fresh: false };
    const entry = { savedAt: this.#now(), body: await load() };
    this.#memory.set(name, entry);
    if (this.#memory.size > 30) this.#memory.delete(this.#memory.keys().next().value!);
    await this.#write(name, entry);
    return { body: entry.body, fresh: true };
  }

  #isCurrent(savedAt: number): boolean {
    const age = this.#now() - savedAt;
    return age >= 0 && age < DAY;
  }

  async #read(name: string): Promise<{ savedAt: number; body: unknown } | undefined> {
    try {
      const file = await open(join(this.#dir, `${name}.json`), constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
      try {
        const info = await file.stat();
        if (!info.isFile() || info.size > MAX_FILE) return undefined;
        const entry = JSON.parse(await file.readFile("utf8"));
        return entry && typeof entry.savedAt === "number" && "body" in entry ? entry : undefined;
      } finally {
        await file.close();
      }
    } catch {
      return undefined;
    }
  }

  async #write(name: string, entry: { savedAt: number; body: unknown }): Promise<void> {
    const target = join(this.#dir, `${name}.json`);
    const temporary = `${target}.${randomUUID()}.tmp`;
    try {
      await mkdir(this.#dir, { recursive: true, mode: 0o700 });
      const file = await open(temporary, "wx", 0o600);
      try {
        await file.writeFile(JSON.stringify(entry));
      } finally {
        await file.close();
      }
      await rename(temporary, target);
    } catch {
      await unlink(temporary).catch(() => {});
    }
  }

  /** Prunes at once, then every hour. The timer never keeps the process running. */
  keepPruned(): void {
    void this.prune();
    setInterval(() => void this.prune(), HOUR).unref();
  }

  /** Deletes our own files once they are a day old, and touches nothing else. */
  async prune(): Promise<void> {
    try {
      for (const name of await readdir(this.#dir)) {
        if (!OURS.test(name)) continue;
        const path = join(this.#dir, name);
        const info = await stat(path).catch(() => undefined);
        if (info && this.#now() - info.mtimeMs > DAY) await unlink(path).catch(() => {});
      }
    } catch {
      // No cache folder yet.
    }
  }
}
