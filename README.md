# Contact Sheet MCP

<img src="docs/brand/banner.png" alt="Contact Sheet MCP: shows your AI agent more stock photos, so it can choose a better one. Beside the name, a sheet of numbered photos has A8, a coffee cup, circled in red.">

[![npm version](https://img.shields.io/npm/v/contact-sheet-mcp)](https://www.npmjs.com/package/contact-sheet-mcp)
[![CI](https://github.com/ttebify/contact-sheet-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ttebify/contact-sheet-mcp/actions/workflows/ci.yml)
[![Glama score](https://glama.ai/mcp/servers/ttebify/contact-sheet-mcp/badges/score.svg)](https://glama.ai/mcp/servers/ttebify/contact-sheet-mcp)
[![MIT license](https://img.shields.io/npm/l/contact-sheet-mcp)](LICENSE)

This MCP server shows your AI agent dozens of stock photos in a single search, so it has more variety to compare and a better chance of finding the right one. It can take [less than half the time](#results), and use far fewer tokens per photo, than an agent left to work it out for itself.

**[Read the docs](https://ttebify.github.io/contact-sheet-mcp/)** for the tools, photo sources, licences and privacy.

## How it works

Ask your agent for photos. It searches, looks at the sheets, and picks by number to get each photo's link, credit and licence.

## Results

The same request in Claude Code, five times with this MCP and five times without. The MCP had free Pixabay and Unsplash keys. These are the middle results:

| | Without it | With this MCP |
|---|--:|--:|
| Photos seen | 13 | **120** |
| Time | 99 s | **44 s** |
| Steps | 21 | **5** |
| Cost | $0.21 | **$0.15** |
| Tokens added | **21,000** | 23,000 |

Photo quality wasn't scored. [How this was tested](https://ttebify.github.io/contact-sheet-mcp/#results).

## Install

<!-- The docs site's Install page includes everything between these region markers. -->
<!-- #region install -->

You need Node 20.10 or later, and a model that accepts images.

[`add-mcp`](https://github.com/neon-solutions/add-mcp) sets it up in Claude Code, Claude Desktop, Codex, Cursor, VS Code, OpenCode and more:

```bash
npx add-mcp contact-sheet-mcp --name contact-sheet
```

Add `-g` to install it for all your projects.

## Add photo sources

It works straight away with Openverse, which allows 10 searches a day.

For more polished photos, add a Pixabay or Unsplash key. **Run this as it is**, and it will ask for your keys:

```bash
npx add-mcp contact-sheet-mcp --name contact-sheet \
  --env 'PIXABAY_API_KEY=${PIXABAY_API_KEY}' \
  --env 'UNSPLASH_ACCESS_KEY=${UNSPLASH_ACCESS_KEY}'
```

Press Enter to skip a key. Add `-g` to keep keys out of your project folder.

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

## Try it

Nothing to build right now? Here's one to try, just to see it work:

```text
I'm building a landing page for my developer tool. Find a wide stock photo for the top: someone coding at a desk, in natural light. Look at the photos before you choose, and tell me why you chose it.
```

For a before and after, run it in a new chat without the MCP, then in another with it, and see how your agent does.

## Licence

[MIT](LICENSE). To work on the project, see [Contributing](https://ttebify.github.io/contact-sheet-mcp/contributing).
