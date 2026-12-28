import { z } from "zod";
import type { Reply } from "../fetch.ts";
import { UserError } from "../types.ts";

export const size = z.number().int().positive().max(200_000).optional().catch(undefined);

/** Reads the list of photos in a reply, skipping any that aren't as documented. */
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
  if (!Array.isArray((body as Record<string, unknown> | null)?.[field])) throw new UserError(`${name} sent a reply that couldn't be read.`);
  return body;
}

export function parseJson(reply: Reply, name: string): unknown {
  try {
    return JSON.parse(reply.body.toString("utf8"));
  } catch {
    throw new UserError(`${name} sent a reply that couldn't be read.`);
  }
}
