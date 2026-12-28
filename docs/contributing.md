# Contributing

Thank you for your interest in contributing.

I started this as a personal project, and so far it has mostly been shaped by how I use it. Now I'd like to make it useful to more people, and I'd welcome your help.

## Where you can help

- **More photo sources.** If there's a site you'd like to search, [add it](#add-a-photo-source) and open a pull request.
- **Security.** Extra checks, or anything unsafe that I've missed.
- **Download limits.** Better control over the size and number of images the server fetches.
- **Privacy and licences.** Corrections, or clearer wording, on the [Privacy and safety](./privacy) and [Licences and credit](./licences) pages.
- **Stability.** Bug fixes, tests, and problems you've hit with a particular agent or system.
- **Wider use.** Changes that make it work for people and projects I haven't thought of.

For a fix or a small change, go ahead and open a [pull request](https://github.com/ttebify/contact-sheet-mcp/pulls). For something bigger, open an [issue](https://github.com/ttebify/contact-sheet-mcp/issues) first so we can talk it through.

## Work on the server

```bash
npm install
npm run check   # lint, formatting, types and tests
npm run fix     # correct lint and formatting
npm run build
```

The tests run the TypeScript directly, so they need Node 22.18 or later.

To try your copy in an agent, use the [manual settings](./install#set-it-up-by-hand) with `"command": "node"` and `"args": ["/full/path/to/contact-sheet-mcp/dist/index.js"]`.

## Add a photo source

1. Write its search in a new file in [src/sources](https://github.com/ttebify/contact-sheet-mcp/tree/main/src/sources), and add it to `index.ts` there.
2. Add its id to `SOURCE_IDS` in [src/types.ts](https://github.com/ttebify/contact-sheet-mcp/blob/main/src/types.ts).
3. Add its licence to [src/licences.ts](https://github.com/ttebify/contact-sheet-mcp/blob/main/src/licences.ts).
4. Add its API and image hosts to `ALLOWED_HOSTS` in [src/fetch.ts](https://github.com/ttebify/contact-sheet-mcp/blob/main/src/fetch.ts). The server refuses to connect anywhere else.
5. Add it to these docs: [Photo sources](./sources), [Licences and credit](./licences) and [Privacy and safety](./privacy).

## Work on these docs

They're Markdown files in the [docs](https://github.com/ttebify/contact-sheet-mcp/tree/main/docs) folder, built with [VitePress](https://vitepress.dev).

```bash
cd docs
npm install
npm run dev
```

Most of the [Install](./install) page comes from the README, so edit that part there. Changes go live when they reach `main`.
