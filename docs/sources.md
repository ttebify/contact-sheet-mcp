# Photo sources

::: warning Not affiliated
This project uses Openverse, Pixabay, Unsplash and Pexels, but isn't endorsed or certified by any of them. If you represent one of them and have a concern, please [open an issue](https://github.com/ttebify/contact-sheet-mcp/issues).
:::

| Source | Key | Photos | Good to know |
|---|---|---|---|
| [Openverse](https://openverse.org) | Optional | Openly licensed, mostly everyday snapshots | Collects photos from other sites, such as Flickr. Few searches a day without a key |
| [Pixabay](https://pixabay.com) | [Get a key](#pixabay) | Polished | Links to its image files expire, so use a downloaded copy |
| [Unsplash](https://unsplash.com) | [Get a key](#unsplash) | Polished | Show photos from Unsplash's own link, not a copy. You can change `w=` in the link to get another width |
| [Pexels](https://www.pexels.com) | [Existing keys only](#pexels) | Polished | Links are to the original size, so files can be large |

Each site sets its own limits and can change them. Repeating a search within 24 hours doesn't count towards them, because the [saved results](./privacy#what-it-stores) are used.

## Which sources are searched

- **No keys:** Openverse.
- **One or more keys:** every source you have a key for.

You can ask your agent to use a particular source, such as "search Openverse too".

## Get your keys

Once you have a key, add it under the setting name shown here. [Install](./install#add-photo-sources) shows how.

### Pixabay

1. [Join Pixabay](https://pixabay.com/accounts/register/) or log in.
2. Open the [API page](https://pixabay.com/api/docs/#api_search_images). Your key is shown in the list of parameters, next to `key`.
3. Save it as `PIXABAY_API_KEY`.

### Unsplash

1. Log in and open [your applications](https://unsplash.com/oauth/applications).
2. Choose **New Application** and fill in the details.
3. Copy the **Access Key**, not the Secret Key, and save it as `UNSPLASH_ACCESS_KEY`.

### Pexels

Pexels has paused new keys. Check its [API page](https://www.pexels.com/api/) to see if they're back. If you already have a key, save it as `PEXELS_API_KEY`.

### Openverse

You only need this for more searches. There's no sign-up page, so you register with a command. Change the name, which must be unique, and the email address:

```bash
curl -X POST https://api.openverse.org/v1/auth_tokens/register/ \
  -H "Content-Type: application/json" \
  -d '{"name": "your-project-name", "description": "Photo search for my AI agent", "email": "you@example.com"}'
```

1. Save the `client_id` and `client_secret` from the reply. You can't get them again later.
2. Click the link Openverse emails you. Your limit doesn't go up until you do.
3. Set both `OPENVERSE_CLIENT_ID` and `OPENVERSE_CLIENT_SECRET`.

See [Openverse's own instructions](https://api.openverse.org/v1/#tag/auth) for more.
