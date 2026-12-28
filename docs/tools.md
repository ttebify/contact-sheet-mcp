# Tools

Your agent calls these for you. This page explains what each one accepts and returns.

| Tool | Use it to |
|---|---|
| [`find_photos`](#find-photos) | Search, and see many photos at once |
| [`more_photos`](#more-photos) | See the next photos from the same search |
| [`get_photos`](#get-photos) | See a few larger, with links, credits and licences |
| [`photo_used`](#photo-used) | Tell Unsplash that you used its photo |

## find_photos

Searches for 1 to 4 search phrases, such as "coffee cup", and returns numbered sheets with a line for each photo. The results share the sheets, so they can be compared side by side.

| Input | Required | What it accepts |
|---|---|---|
| `queries` | Yes | 1 to 4 search phrases, up to 100 characters each. The sites match words, so shorter ones find more |
| `orientation` | Yes | `portrait`, `landscape` or `square`: the shape of the space the photo will fill |
| `usage` | No | `any` (default), `commercial`, or `commercial_and_edit`. Shows only photos whose licence allows it |
| `sheets` | No | 1 to 3. Without it, you get enough for about 12 photos per search phrase |
| `sources` | No | Any of `openverse`, `pixabay`, `unsplash`, `pexels`. Without it, you get the [usual sources](./sources#which-sources-are-searched) |

A sheet holds 24 portrait, 24 landscape or 32 square photos.

### Example

```json
{
  "queries": ["coffee cup", "snowy forest"],
  "orientation": "landscape"
}
```

This returns a sheet:

![A contact sheet of 24 photos in 4 rows. A1 to A12 are coffee cups, and A13 to A24 are snowy forests.](/example-sheet.jpg)

It also returns a line for each photo, shortened here:

```
"coffee cup" (7 more waiting)
A1  Image Catalog | Openverse/flickr | 1024×576 | CC0 1.0: no rights reserved, credit optional
A2  pixellaphoto | Openverse/flickr | 1024×683 | CC0 1.0: no rights reserved, credit optional
A3  pixellaphoto | Openverse/flickr | 1024×683 | CC0 1.0: no rights reserved, credit optional
...
"snowy forest" (8 more waiting)
A13  Ranta Janne | Openverse/flickr | 1024×683 | CC0 1.0: no rights reserved, credit optional
A14  Image Catalog | Openverse/flickr | 1024×678 | CC0 1.0: no rights reserved, credit optional
...

Openverse: 7 searches left today without an account.
```

Each line has the photo's number, photographer, source, size and licence. "More waiting" is how many are left for `more_photos`.

## more_photos

Shows the next photos from a search already made. It doesn't use up another search.

| Input | Required | What it accepts |
|---|---|---|
| `sheet` | Yes | The letter of any sheet from that search, such as `A` |
| `queries` | No | Only these search phrases, worded as in the search. Without it, you get all of them |
| `sheets` | No | 1 to 3. The default is 1 |

## get_photos

Shows up to 6 photos larger and uncropped. Photos on a sheet are cropped to fit, so it's worth looking before choosing.

| Input | Required | What it accepts |
|---|---|---|
| `photos` | Yes | 1 to 6 numbers from any sheets, such as `["A8", "A15"]` |

### Example

![Photos A8 and A15 from the sheet, shown larger and uncropped.](/example-preview.jpg)

Each photo comes with these details:

```
A8  Openverse/flickr, 1024×683
Link: https://live.staticflickr.com/1459/23697054474_7a1b0bbbc8_b.jpg
Page: https://www.flickr.com/photos/137643065@N06/23697054474
Creator: pixellaphoto (https://www.flickr.com/photos/137643065@N06)
Credit: "coffee-cup-kitchen-coffee-machine" by pixellaphoto, CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/), https://www.flickr.com/photos/137643065@N06/23697054474
Licence: CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/
You can: Use, edit and share it for any purpose, including commercially.
You must: Nothing. Credit is optional.
You can't: Suggest that the creator endorses you.
Note: Openverse doesn't verify licences. Confirm it on the photo's page.
```

It saves nothing. Downloading or linking to the photo is up to you and your agent.

## photo_used

Tells Unsplash that you used one of its photos, which its [API rules](https://help.unsplash.com/en/articles/2511258-guideline-triggering-a-download) ask for. It adds to the photo's download count. Your agent only has this tool if you've added an Unsplash key.

| Input | Required | What it accepts |
|---|---|---|
| `photos` | Yes | 1 to 6 numbers of photos you've used, such as `["A8"]` |

Looking at a photo with `get_photos` doesn't count as using it. Photos from other sites don't need this.
