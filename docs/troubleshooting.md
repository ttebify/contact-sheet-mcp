<script setup>
import WhyTip from "./.vitepress/theme/WhyTip.vue";
</script>

# Troubleshooting

## The agent can't see the photos

Your model needs to accept images. If it only accepts text, it gets the list but can't see the photos.

This works in Claude Code, and in OpenCode with a model that accepts images, such as `opencode/mimo-v2.6-flash-free` or `opencode/muse-ember-1.1-free`. OpenCode's `big-pickle` only accepts text.

## The tools don't appear

1. Restart your agent after installing.
2. Run `node --version`. You need 20.10 or later.
3. Run `npx -y contact-sheet-mcp --version`. If it prints a version number, the server runs, so check your agent's MCP settings.

## "No photos found"

The sites match words, so try fewer or simpler ones: "iced coffee" instead of "a refreshing iced coffee on a summer afternoon".

If you've added a key, Openverse isn't searched unless your agent asks for it. <WhyTip label="Why isn't Openverse searched?">Openverse allows few searches a day, and its photos are mostly everyday snapshots. Once you have another source, that one is used instead.</WhyTip> Try asking it to include Openverse.

## A limit is reached

| Source | What to do |
|---|---|
| Openverse | Wait until tomorrow, [register for free](https://api.openverse.org/v1/#tag/auth), or add a Pixabay or Unsplash key |
| Pixabay | Try again in a minute |
| Unsplash | Try again within the hour |
| Pexels | Try again in an hour. If it still fails, you may have reached the monthly limit |

If you use several sources, the others still return photos. `more_photos` still works too, because it doesn't make a new search.

## A key isn't accepted

Your agent is told which setting to check, such as `PIXABAY_API_KEY`, and where to find the right key. For Unsplash, use the Access Key, not the Secret Key.

Restart your agent after changing a key. The server only reads keys when it starts, so searching again before that gives the same error.

## "Skipped because it has no key"

Your agent asked for a source that isn't set up. If you did add a key, check the setting's name.

## "Still holds a placeholder"

The setting contains something like `${PIXABAY_API_KEY}` instead of your key, so that source isn't searched. Put the real key in your agent's MCP settings, or remove the setting if you don't want that source. Then restart your agent.

## "None could be loaded"

The search worked, but the photos didn't download. Try again. If it keeps happening, check whether a firewall or your agent's sandbox blocks the site named in the message.

## "There's no sheet A" or "Not on any sheet"

Your agent asked for a photo by its number on a sheet, such as A7, but the server no longer remembers that sheet. This happens after you restart your agent, or once 50 newer sheets have been made.

Ask your agent to search again, and use the numbers on the new sheets.

## Something else

[Open an issue](https://github.com/ttebify/contact-sheet-mcp/issues) with what you asked for and the message you got. Leave out your keys.
