<script setup>
import PhotoSteps from "./.vitepress/theme/PhotoSteps.vue";
</script>

# Introduction

Contact Sheet MCP shows your AI agent dozens of stock photos in a single search. It sees more variety and compares the photos side by side, so it has a better chance of finding the right one. It can take [less than half the time](#results), and use far fewer tokens per photo, than an agent left to work it out for itself.

## The usual ways

Ask an agent such as Claude Code for a stock photo, and it has to work out for itself how to look at them. It usually ends up doing one of these three things, and it may not choose the same one next time.

### It browses a photo site

<PhotoSteps way="browser" />

It opens a site such as Unsplash in your browser, types in the search, and takes screenshots as it scrolls. Each screenshot shows only a few photos.

### It opens photos one at a time

<PhotoSteps way="single" />

It never sees the photos side by side, so they're hard to compare. In the [tests below](#results), it chose after looking at 5 to 7 photos.

### It builds its own sheet

<PhotoSteps way="script" />

It downloads a batch and writes a script to join them into one picture. It sees more photos this way, but it starts from scratch each time. In the tests below, every run hit errors while building the sheet and had to work round them.

All three take many steps. Every screenshot, photo and retry uses more of your tokens, and you can't tell in advance how well it will go.

## How this MCP solves it

The agent makes one search, and gets back dozens of photos laid out in numbered pictures.

![A contact sheet of 24 photos in 4 rows. A1 to A12 are coffee cups, and A13 to A24 are snowy forests.](/example-sheet.jpg)

*For example, this is the sheet from a search for "coffee cup" and "snowy forest". It shows only CC0 photos (Creative Commons Zero: free to use, no credit needed).*

The agent picks by number, such as A8 or A15, then gets each photo's link and details.

- **Fewer steps.** There's no browser to control, and no script to write.
- **Predictable.** The photos are laid out and numbered the same way every time.
- **More to choose from.** The agent sees 24 to 32 photos for the tokens of one picture.

## Nine times the photos, in less than half the time {#results}

I used Claude Code to run all of these tests. It got the same request five times with each approach:

> *"I'm building a landing page for my developer tool. Find a wide stock photo for the top: someone coding at a desk, in natural light. Look at the photos before you choose. Reply with a link to the photo you chose, who took it, its licence, and why you chose it. Keep any files you make in the current folder."*

These are the middle results:

| Approach | Photos seen | Time (s) | Steps | Tokens added | Cost |
|---|--:|--:|--:|--:|--:|
| Browses a photo site | about 27 | 146 | 10 | 28,000 | $0.21 |
| Opens photos one at a time | 5 | 57 | 13 | 19,000 | $0.18 |
| Builds its own sheet | 37 | 152 | 12 | 30,000 | $0.23 |
| Left to decide for itself | 13 | 99 | 21 | 21,000 | $0.21 |
| **With this MCP** | **120** | **44** | **5** | **23,000** | **$0.15** |

Compared with leaving the agent to decide, it saw about nine times as many photos in less than half the time. It added slightly more tokens to the conversation, so the gain is in how much it sees for them.

::: details How this was measured
Tested on 28 December 2026 with Claude Code 2.1.357 and Claude Sonnet 5.6. Every run started fresh. For the first three rows, the request also said which approach to use.

The lowest and highest results from the five runs:

| Approach | Photos seen | Time (s) | Tokens added | Cost |
|---|--:|--:|--:|--:|
| Browses a photo site | about 20–37 | 98–217 | 24,000–31,000 | $0.19–$0.25 |
| Opens photos one at a time | 5–7 | 51–90 | 15,000–24,000 | $0.16–$0.23 |
| Builds its own sheet | 28–63 | 121–182 | 17,000–32,000 | $0.16–$0.25 |
| Left to decide for itself | 9–45 | 49–133 | 21,000–24,000 | $0.18–$0.25 |
| With this MCP | 72–144 | 22–72 | 15,000–25,000 | $0.11–$0.17 |

- **Tokens added** is how much the conversation grew. **Cost** is Claude Code's own figure for the whole run.
- The MCP had free Pixabay and Unsplash keys. [Adding at least one](./sources) gives you far more polished photos.
- Only the browser runs had a browser, so an agent left to decide couldn't choose it.
- This is one request, run five times. Every run ended with a photo, but the photos weren't scored for quality.
:::

## Try it

1. [Install it](./install). It works without any keys.
2. Ask your agent for photos, and say what they're for:

   > I'm building a landing page for my developer tool. Find a wide photo for the top: someone coding at a desk, in natural light.

3. Ask it to show more, or to look closer at the ones you like.

---

Some models don't accept images, so they get the list but can't see the photos. Your agent should tell you, and give you links so you can look yourself. To have it choose, switch to a model that accepts images. [Troubleshooting](./troubleshooting#the-agent-can-t-see-the-photos) has examples.
