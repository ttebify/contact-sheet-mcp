import { isIP } from "node:net";

/**
 * Names and titles are written by strangers. Keep them short, on one line, and
 * free of invisible characters, so they can only ever read as a name.
 */
export function cleanText(value: unknown, fallback: string, max = 60): string {
  if (typeof value !== "string") return fallback;
  const flat = value
    .slice(0, 2000)
    .normalize("NFKC")
    .replace(/[\p{C}\p{Z}\s]+/gu, " ")
    .replace(/(\p{M}{3})\p{M}+/gu, "$1")
    .replace(/[<>[\]{}`"\\|]/g, "")
    .trim();
  if (!flat) return fallback;
  const chars = [...flat];
  return chars.length > max
    ? `${chars
        .slice(0, max - 1)
        .join("")
        .trim()}…`
    : flat;
}

/** Characters that are legal in a URL but dangerous when an agent pastes it into a shell. */
const SHELL_CHARS = /[$'()*;!`|\\]/g;

/**
 * Returns a link that is safe to hand to an agent, or undefined. We never fetch
 * these ourselves, but the agent might, so they must point to the public web.
 */
export function cleanLink(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 1000) return undefined;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
  if (url.username || url.password || url.port) return undefined;
  const host = url.hostname.replace(/\.$/, "");
  if (isIP(host.replace(/^\[|\]$/g, "")) || !host.includes(".")) return undefined;
  if (/\.(local|internal|localhost|lan|home|corp|arpa|test|invalid|onion)$/i.test(host)) return undefined;
  return url.href.replace(SHELL_CHARS, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`);
}
