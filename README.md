# Contact Sheet MCP

<img src="docs/brand/banner.png" alt="Contact Sheet MCP: lets an AI agent choose stock photos by looking at them. Beside the name, a sheet of numbered photos has A8, a coffee cup, circled in red.">

This MCP server puts dozens of stock photos into numbered pictures, so your agent can compare them side by side. It picks by number, then gets each photo's link, credit and licence.

**[Read the docs](https://ttebify.github.io/contact-sheet-mcp/)** for the tools, photo sources, licences and privacy.

## How it works

You ask for photos and say what they're for. Your agent makes one search, and gets back a sheet like this:

![A contact sheet of 24 photos in 4 rows. A1 to A12 are coffee cups, and A13 to A24 are snowy forests.](docs/public/example-sheet.jpg)

*The sheet from a search for "coffee cup" and "snowy forest". These photos are all CC0: free to use, no credit needed.*

It can ask for more, or look closer at the ones it likes, such as A8 and A15. It then gets their links, credit lines and licences.

## Nine times the photos, in less than half the time

I gave Claude Code the same request five times with this MCP, and five times without it. These are the middle results:

| | Without it | With this MCP |
|---|--:|--:|
| Photos seen | 13 | **120** |
| Time | 99 s | **44 s** |
| Steps | 21 | **5** |
| Cost | $0.21 | **$0.15** |
| Tokens added | **21,000** | 23,000 |

This was one request, tested with Claude Sonnet 5.6 and free Pixabay and Unsplash keys. The photos weren't scored for quality. [See the full results](https://ttebify.github.io/contact-sheet-mcp/#results), including other ways agents find photos.

## Install

<!-- The docs site's Install page includes everything between these region markers. -->
<!-- #region install -->

You need Node 20.9 or later, and a model that accepts images.

[`add-mcp`](https://github.com/neon-solutions/add-mcp) sets it up in Claude Code, Claude Desktop, Codex, Cursor, VS Code, OpenCode and more:

```bash
npx add-mcp contact-sheet-mcp --name contact-sheet
```

Add `-g` to install it for all your projects.

## Add photo sources

It works straight away with Openverse, which allows 10 searches a day. Pixabay and Unsplash have far more polished photos, so it's worth adding at least one. Get a key, then include it when you install:

```bash
npx add-mcp contact-sheet-mcp --name contact-sheet \
  --env 'PIXABAY_API_KEY=${PIXABAY_API_KEY}' \
  --env 'UNSPLASH_ACCESS_KEY=${UNSPLASH_ACCESS_KEY}'
```

It asks for the keys as it installs. They're stored in your agent's settings file, so use `-g` to keep them out of the project folder.

| Source | Setting |
|---|---|
| [Pixabay](https://pixabay.com/api/docs/) | `PIXABAY_API_KEY` |
| [Unsplash](https://unsplash.com/developers) | `UNSPLASH_ACCESS_KEY` |
| [Pexels](https://www.pexels.com/api/) (new keys are paused) | `PEXELS_API_KEY` |
| [Openverse account](https://api.openverse.org/v1/#tag/auth) (optional, for more searches) | `OPENVERSE_CLIENT_ID` and `OPENVERSE_CLIENT_SECRET` |

## Add the skill

There's also a short [skill](https://github.com/ttebify/contact-sheet-mcp/blob/main/skills/choose-photos/SKILL.md) that shows your agent how to use the tools together:

```bash
npx skills add ttebify/contact-sheet-mcp
```

<!-- #endregion install -->

## Licence

[MIT](LICENSE). To work on the project, see [Contributing](https://ttebify.github.io/contact-sheet-mcp/contributing).
