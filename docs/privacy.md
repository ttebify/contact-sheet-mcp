# Privacy and safety

The server runs on your computer. It has no account and no tracking of its own.

## What it connects to

Only Openverse, Pixabay, Unsplash and Pexels. It refuses to connect anywhere else, even if one of them redirects it.

- **Each site you search** receives your search words and, if you set one, your key for that site.
- **Unsplash is told** when your agent says it used one of its photos, with `photo_used`, as its API rules ask. Looking at photos isn't reported.

## What it stores

Search results are saved in your computer's cache folder and reused for 24 hours. Pixabay requires this, and it saves your limits on the other sites. Older results are deleted while the server runs, or the next time it starts.

Photos and keys are never saved there. You can delete the folder at any time:

| System | Folder |
|---|---|
| Mac | `~/Library/Caches/contact-sheet-mcp` |
| Linux | `~/.cache/contact-sheet-mcp`, or inside `$XDG_CACHE_HOME` if you set it |
| Windows | `%LOCALAPPDATA%\contact-sheet-mcp` |

## Your keys

Keys live in your agent's settings file. If that file is inside a project, keep it out of Git, or install with `-g` instead.

## Text written by strangers

Photographers' names and titles could hide instructions to your agent. The server shortens them, removes invisible characters, and tells your agent to treat them as data. It can't check words inside a photo.

## Adult content

Openverse, Pixabay and Unsplash searches always use the site's own filter, which can miss things. Pexels doesn't offer one for searches made this way.
