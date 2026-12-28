import type { Licence } from "./licences.ts";

export type Orientation = "portrait" | "landscape" | "square";
export type Usage = "any" | "commercial" | "commercial_and_edit";

export interface Photo {
  /** Stable across searches, used to avoid showing the same photo twice. */
  key: string;
  /** Shown to the agent, e.g. "Pixabay" or "Openverse/flickr". */
  source: string;
  creator: string;
  creatorUrl?: string | undefined;
  /** The photo's page on the site it came from. */
  pageUrl: string;
  /** The link handed to the agent, and its size when known. */
  fileUrl: string;
  width?: number | undefined;
  height?: number | undefined;
  /** Small and medium copies, always on a host we fetch from ourselves. */
  tileUrl: string;
  previewUrl: string;
  licence: Licence;
  /** Ready-to-paste credit line. */
  credit: string;
  /** What the source itself asks for, on top of the licence. */
  sourceRule?: string | undefined;
  /** Unsplash asks to be told when a photo is used. */
  reportUseUrl?: string | undefined;
}

export interface SearchRequest {
  query: string;
  orientation: Orientation;
  usage: Usage;
}

export interface Source {
  id: "openverse" | "pexels" | "pixabay" | "unsplash";
  search(request: SearchRequest): Promise<Photo[]>;
  /** Something the agent should know after a search, such as searches left today. */
  note?(): string | undefined;
  reportUse?(photo: Photo): Promise<void>;
}

/** An error whose message is safe and useful to show to the agent. */
export class UserError extends Error {}
