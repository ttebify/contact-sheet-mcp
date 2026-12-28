# Contact Sheet MCP

<img src="docs/brand/banner.png" alt="Contact Sheet MCP: shows your AI agent more stock photos, so it can choose a better one. Beside the name, a sheet of numbered photos has A8, a coffee cup, circled in red.">

This MCP server shows your AI agent dozens of stock photos in a single search, so it has more variety to compare and a better chance of finding the right one. It can take [less than half the time](#results), and use far fewer tokens per photo, than an agent left to work it out for itself.

**[Read the docs](https://ttebify.github.io/contact-sheet-mcp/)** for the tools, photo sources, licences and privacy.

## How it works

Ask your agent for photos. It searches, looks at the sheets, and picks by number to get each photo's link, credit and licence.

## Results

The same request in Claude Code, five times with this MCP and five times without. These are the middle results:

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
