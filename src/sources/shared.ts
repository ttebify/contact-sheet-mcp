import { z } from "zod";
import type { Reply } from "../fetch.ts";
import { UserError } from "../types.ts";

export const size = z.number().int().positive().max(200_000).optional().catch(undefined);

export function valid<T extends z.ZodType>(body: unknown, field: string, item: T): z.output<T>[] {
  const list = (body as Record<string, unknown> | undefined)?.[field];
  if (!Array.isArray(list)) throw new UserError("The photo source sent a reply that couldn't be read.");
  return list.slice(0, 50).flatMap((entry) => {
    const result = item.safeParse(entry);
    return result.success ? [result.data] : [];
  });
}

/** Checks for the list before the reply is cached, so a bad reply isn't kept for a day. */
export function parseList(reply: Reply, name: string, field: string): unknown {
  const body = parseJson(reply, name);
  if (!Array.isArray((body as Record<string, unknown> | null)?.[field]))
    throw new UserError(`${name} sent a reply that couldn't be read.`);
  return body;
}

export function parseJson(reply: Reply, name: string): unknown {
  try {
    return JSON.parse(reply.body.toString("utf8"));
  } catch {
    throw new UserError(`${name} sent a reply that couldn't be read.`);
  }
}

/** Keys are read once, when the server starts, so a corrected key does nothing until then. */
export const FIX_KEY =
  "The user needs to correct this in the server's MCP settings, then restart the agent. Until then, searching again won't help.";

export const keyRefused = (name: string, setting: string, where: string) =>
  new UserError(`${name} didn't accept the key in ${setting}. The right key is at ${where}. ${FIX_KEY}`);

/** For any status without a more exact explanation. */
export const badStatus = (name: string, status: number) =>
  new UserError(
    status >= 500
      ? `${name} is having problems (error ${status}). The user's setup isn't the cause. Try again later.`
      : `${name} answered with an error (${status}).`,
  );

/** When a limit lifts, if the site says. Only a number of seconds is used, not a date. */
export function tryAgain(reply: Reply, otherwise: string): string {
  const value = reply.headers.get("retry-after") ?? reply.headers.get("x-ratelimit-reset");
  if (!value || !/^\d{1,6}$/.test(value)) return `Try again ${otherwise}.`;
  const minutes = Math.max(1, Math.ceil(Number(value) / 60));
  if (minutes === 1) return "Try again in a minute.";
  return minutes < 90 ? `Try again in ${minutes} minutes.` : `Try again in about ${Math.round(minutes / 60)} hours.`;
}
