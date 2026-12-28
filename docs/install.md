---
editLink: false
---

# Install

<!--@include: ../README.md#install-->

## Set it up by hand

If `add-mcp` doesn't support your agent, add the server to its MCP settings yourself. Many agents use this format, but check your agent's own docs:

```json
{
  "mcpServers": {
    "contact-sheet": {
      "command": "npx",
      "args": ["-y", "contact-sheet-mcp"],
      "env": {
        "PIXABAY_API_KEY": "your-key"
      }
    }
  }
}
```

Leave out `env` if you have no keys.

## Check that it works

Restart your agent and ask it to find photos of something. You should see it call `find_photos`. If not, see [Troubleshooting](./troubleshooting).
