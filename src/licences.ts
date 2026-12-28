import type { Usage } from "./types.ts";

export interface Licence {
  name: string;
  url: string;
  /** A few words for the one-line list. */
  short: string;
  can: string;
  must: string;
  cannot: string;
  commercial: boolean;
  edit: boolean;
}

export const PIXABAY: Licence = {
  name: "Pixabay Content License",
  url: "https://pixabay.com/service/license-summary/",
  short: "free to use, credit optional",
  can: "Use it for free, including commercially, and edit it.",
  must: "Nothing. Credit is optional but appreciated.",
  cannot:
    "Sell or share it unchanged on its own, use it in a trademark or logo, use shown brands to sell goods, or use it in a misleading, immoral or illegal way.",
  commercial: true,
  edit: true,
};

export const UNSPLASH: Licence = {
  name: "Unsplash License",
  url: "https://unsplash.com/license",
  short: "free to use, credit Unsplash",
  can: "Use it for free, including commercially, and edit it.",
  must: "Credit the photographer and Unsplash. The licence doesn't require this, but Unsplash's API rules do.",
  cannot: "Sell it without significant changes, or collect Unsplash photos to build a similar service.",
  commercial: true,
  edit: true,
};

export const PEXELS: Licence = {
  name: "Pexels License",
  url: "https://www.pexels.com/license/",
  short: "free to use, credit optional",
  can: "Use it for free, including commercially, and edit it.",
  must: "Nothing. Pexels asks API users to credit the photographer when possible.",
  cannot:
    "Sell unaltered copies, use it in a trademark or logo, show people in a bad light, suggest that people or brands in it endorse you, or put it on other stock photo sites.",
  commercial: true,
  edit: true,
};

const CREDIT = "Credit the creator, link to the licence, and say if you changed it, including cropping.";

/** Turns an Openverse licence code, such as "by-sa", into plain words. */
export function creativeCommons(code: unknown, version: unknown): Licence {
  const id = typeof code === "string" ? code.toLowerCase() : "";
  const number = typeof version === "string" && /^\d\.\d$/.test(version) ? version : undefined;

  if (id === "cc0") {
    return {
      name: "CC0 1.0",
      url: "https://creativecommons.org/publicdomain/zero/1.0/",
      short: "no rights reserved, credit optional",
      can: "Use, edit and share it for any purpose, including commercially.",
      must: "Nothing. Credit is optional.",
      cannot: "Suggest that the creator endorses you.",
      commercial: true,
      edit: true,
    };
  }
  if (id === "pdm") {
    return {
      name: "Public Domain Mark 1.0",
      url: "https://creativecommons.org/publicdomain/mark/1.0/",
      short: "public domain, credit optional",
      can: "Use, edit and share it for any purpose, including commercially.",
      must: "Nothing. Credit is optional. It may still be protected in some countries.",
      cannot: "Suggest that the creator endorses you.",
      commercial: true,
      edit: true,
    };
  }
  if (/^by(-nc)?(-nd|-sa)?$/.test(id) && number) {
    const commercial = !id.includes("nc");
    const edit = !id.includes("nd");
    const alike = id.includes("sa");
    const limits = [
      commercial ? "" : "Use it commercially.",
      edit ? "" : "Share an edited version.",
      "Suggest that the creator endorses you.",
    ];
    return {
      name: `CC ${id.toUpperCase()} ${number}`,
      url: `https://creativecommons.org/licenses/${id}/${number}/`,
      short: [
        "credit required",
        commercial ? "" : "NOT for commercial use",
        edit ? "" : "no edited versions",
        alike ? "edits keep the same licence" : "",
      ].filter(Boolean).join(", "),
      can: `Use ${edit ? "and edit " : ""}it${commercial ? " for any purpose, including commercially" : " for non-commercial purposes"}.`,
      must: CREDIT + (alike ? " Share any edited version under the same licence." : ""),
      cannot: limits.filter(Boolean).join(" "),
      commercial,
      edit,
    };
  }
  return {
    name: "Unclear licence",
    url: "https://creativecommons.org/licenses/",
    short: "licence unclear, check the photo's page",
    can: "Unknown.",
    must: "Read the licence on the photo's page before using it.",
    cannot: "Assume that it's free to use.",
    commercial: false,
    edit: false,
  };
}

export function allows(licence: Licence, usage: Usage): boolean {
  if (usage === "any") return true;
  return licence.commercial && (usage === "commercial" || licence.edit);
}
