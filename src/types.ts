import type { Licence } from "./licences.ts";

export const SOURCE_IDS = ["openverse", "pexels", "pixabay", "unsplash"] as const;
export type SourceId = (typeof SOURCE_IDS)[number];

export type Orientation = "portrait" | "landscape" | "square";
export type Usage = "any" | "commercial" | "commercial_and_edit";

export interface Photo {
  /** Stable across searches, used to avoid showing the same photo twice. */
  key: string;
  source: string;
  creator: string;
  creatorUrl?: string | undefined;
  pageUrl: string;
  fileUrl: string;
  width?: number | undefined;
  height?: number | undefined;
  /** Small and medium copies, always on a host we fetch from ourselves. */
  tileUrl: string;
  previewUrl: string;
  licence: Licence;
  credit: string;
  /** What the source itself asks for, on top of the licence. */
  sourceRule?: string | undefined;
  /** The address Unsplash gives for telling it that a photo is used. */
  reportUseUrl?: string | undefined;
}

export interface SearchRequest {
  query: string;
  orientation: Orientation;
  usage: Usage;
}

export interface Source {
  id: SourceId;
  search(request: SearchRequest): Promise<Photo[]>;
  /** Something the agent should know after a search, such as searches left today. */
  note?(): string | undefined;
  reportUse?(photo: Photo): Promise<void>;
}

export class UserError extends Error {}
