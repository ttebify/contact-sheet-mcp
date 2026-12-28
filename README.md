# Contact Sheet MCP

Lets an AI agent choose stock photos by looking at them.

Photo searches usually give an agent a list of links. To see the photos, it has to download them and build its own picture, if it can. This MCP server does that in one step: dozens of photos in numbered pictures. The agent picks by number, then gets each photo's link, credit and licence.

It has no opinion on what a good photo is, and it doesn't save files or change your project. Both are up to you and your agent.

**Status:** working, not published yet. The install commands below work once it's on npm.

## Install

[`add-mcp`](https://github.com/neon-solutions/add-mcp) sets it up in Claude Code, Claude Desktop, Codex, Cursor, VS Code, OpenCode and more:

```bash
npx add-mcp contact-sheet-mcp --name contact-sheet
```

With your own keys, which it asks for as it installs:

```bash
npx add-mcp contact-sheet-mcp --name contact-sheet \
  --env 'PIXABAY_API_KEY=${PIXABAY_API_KEY}' \
  --env 'UNSPLASH_ACCESS_KEY=${UNSPLASH_ACCESS_KEY}'
```

Keys are stored in your agent's settings file. Add `-g` to install for all your projects, which also keeps keys out of the project folder.

There's also a short [skill](skills/choose-photos/SKILL.md) that shows your agent how to use the tools together:

```bash
npx skills add ttebify/contact-sheet-mcp
```

Needs Node 20.9 or later.

## Photo sources

Openverse works straight away. Pixabay and Unsplash have far more polished photos, so it's worth adding at least one. Once you do, Openverse is searched only when your agent asks for it.

| Source | Setting | Good to know |
|---|---|---|
| [Openverse](https://openverse.org) | None needed | Openly licensed photos, mostly everyday snapshots. 10 searches a day, and each theme counts as one. For more, [register for free](https://api.openverse.org/v1/#tag/auth) and set `OPENVERSE_CLIENT_ID` and `OPENVERSE_CLIENT_SECRET` |
| [Pixabay](https://pixabay.com/api/docs/) | `PIXABAY_API_KEY` | 100 requests a minute. Use a downloaded copy, not a link |
| [Unsplash](https://unsplash.com/developers) | `UNSPLASH_ACCESS_KEY` | 50 requests an hour. Show photos from Unsplash's own link |
| [Pexels](https://www.pexels.com/api/) | `PEXELS_API_KEY` | 200 requests an hour. New keys are paused, so this is only for people who already have one |

## Tools

**`find_photos`** searches 1 to 4 themes and returns numbered sheets of 24 to 32 photos, with a line for each photo:

```
A7  Jane Doe | Openverse/flickr | 683×1024 | CC BY 2.0: credit required
```

You can limit it to photos cleared for commercial use, or for commercial use and editing. Otherwise every licence is shown and labelled.

It returns enough sheets to compare about 12 photos per theme, or up to 3 if the agent asks.

**`more_photos`** shows the next photos from the same search, for every theme or just one. It doesn't use up another search.

**`get_photos`** shows up to 6 of them larger and uncropped. Each comes with its link, credit line, original page, and what the licence lets you do, asks of you and doesn't allow.

## Good to know

- **Check licences before you publish.** Openverse doesn't verify them. A licence also doesn't cover the people, brands or artwork in a photo.
- **What it stores:** searches are reused for 24 hours from your computer's cache folder, because Pixabay requires it. Older ones are deleted when the server starts and every hour while it runs. Photos and keys are never stored. You can delete the folder at any time: `~/Library/Caches/contact-sheet-mcp` on a Mac, `~/.cache/contact-sheet-mcp` on Linux, `%LOCALAPPDATA%\contact-sheet-mcp` on Windows.
- **What it connects to:** only Openverse, Pixabay, Unsplash and Pexels.
- **Unsplash is told** when `get_photos` returns one of its photos, as its API rules ask.
- **Adult content** is filtered using each site's own filter, which can miss things.
- **Your model needs to accept images.** This works in Claude Code, and in OpenCode with a model that accepts images, such as `opencode/mimo-v2.6-flash-free` or `opencode/muse-ember-1.1-free`. OpenCode's `big-pickle` only accepts text, so it gets the list but can't see the photos.

This project uses Openverse, Pixabay, Unsplash and Pexels, but isn't endorsed or certified by any of them. If you represent one of them and have a concern, please [open an issue](https://github.com/ttebify/contact-sheet-mcp/issues).

## Development

```bash
npm install
npm run check   # lint, formatting, types and tests
npm run fix     # correct lint and formatting
npm run build
```

The tests run the TypeScript directly, so they need Node 22.18 or later.

To add a source:

1. Write its search in a new file in [src/sources](src/sources), and add it to `index.ts` there.
2. Add its id to `SOURCE_IDS` in [src/types.ts](src/types.ts).
3. Add its licence to [src/licences.ts](src/licences.ts).
4. Add its API and image hosts to `ALLOWED_HOSTS` in [src/fetch.ts](src/fetch.ts). The server refuses to connect anywhere else.

[MIT](LICENSE)
