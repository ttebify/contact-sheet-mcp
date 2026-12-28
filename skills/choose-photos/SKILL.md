---
name: choose-photos
description: Find and choose stock photos by looking at them side by side, using the contact-sheet MCP server. Use when a page, post, slide or design needs photos, when placeholder images need replacing, or when the user asks to find, compare or swap stock photos.
license: MIT
---

# Choose photos

Uses three tools from the `contact-sheet` MCP server: `find_photos`, `more_photos` and `get_photos`. If they aren't available, tell the user how to add them: `npx add-mcp contact-sheet-mcp --name contact-sheet`.

## What makes a photo right

Only the user and the job decide that. Take it from what they asked for and where the photo will go. Don't add standards of your own. Any quality can be the point: a visible logo, a dark or blurry shot, a crowded scene, a staged pose, a dated look.

If something important is unclear, ask, or say what you assumed.

## Steps

1. **Work out what's wanted**, and the shape of the space.
2. **Search.** Put up to 4 themes in one `find_photos` call to compare them side by side. Include the style, mood, era or brand if the user gave one. The sites match words, so short phrases find more.
3. **Look at the sheets** with the user's request in mind. `more_photos` shows the next results, for one theme or all, without using up another search.
4. **Look closer.** Photos on a sheet are cropped. `get_photos` shows up to 6 whole, with their links, credits and licences.
5. **Use them however this project handles images.** The tools save nothing.
6. **Say why you chose them**, so the user can correct you.

## Licences

- Tell the user each photo's licence, and what it allows, requires and forbids.
- Keep the `Credit:` line with the photo, and pass on any `Note:` from the source.
- If a licence doesn't seem to fit how the photo will be used, say so before using it. The user decides.
- To see only photos cleared for commercial use, or for commercial use and editing, set `usage`.
