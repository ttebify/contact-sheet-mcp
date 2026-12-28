import type { CallToolResult } from "@modelcontextprotocol/server";
import { type Photo, UserError } from "./types.ts";

const dimensions = (photo: Photo) => (photo.width && photo.height ? `${photo.width}×${photo.height}` : "size unknown");

export const summary = (photo: Photo) =>
  [photo.creator, photo.source, dimensions(photo), `${photo.licence.name}: ${photo.licence.short}`].join(" | ");

export function describe(label: string, photo: Photo): string {
  const { licence } = photo;
  return [
    `${label}  ${photo.source}, ${dimensions(photo)}`,
    `Link: ${photo.fileUrl}`,
    `Page: ${photo.pageUrl}`,
    `Creator: ${photo.creator}${photo.creatorUrl ? ` (${photo.creatorUrl})` : ""}`,
    `Credit: ${photo.credit}`,
    `Licence: ${licence.name}, ${licence.url}`,
    `You can: ${licence.can}`,
    `You must: ${licence.must}`,
    `You can't: ${licence.cannot}`,
    ...(photo.sourceRule ? [`Note: ${photo.sourceRule}`] : []),
  ].join("\n");
}

export const text = (body: string, isError = false): CallToolResult => ({
  content: [{ type: "text", text: body }],
  ...(isError ? { isError } : {}),
});

export const withPictures = (pictures: Buffer[], body: string): CallToolResult => ({
  content: [
    ...pictures.map((data) => ({ type: "image" as const, data: data.toString("base64"), mimeType: "image/jpeg" })),
    { type: "text", text: body },
  ],
});

/** Unexpected errors may contain private details, so only our own messages are shown. */
export const message = (error: unknown) =>
  error instanceof UserError ? error.message : "Something went wrong while searching. Try again.";

export async function answer(work: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await work();
  } catch (error) {
    return text(message(error), true);
  }
}
