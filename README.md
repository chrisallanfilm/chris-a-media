# chris-a.media: the new portfolio site

A plain, fast site with no builder or monthly fee. It reads one list of links and builds itself:
title, thumbnail and length come from Vimeo (or TikTok/YouTube) automatically, and each piece
lands in the section you name. Clicking a piece plays it on the page.

## Files
- `index.html`, `style.css`, `app.js`: the site itself. You shouldn't need to touch these.
- `config.js`: your settings: where the list lives, your email, your links, section order.
- `work.csv`: the list (used until you switch to a Google Sheet).
- `preview/`: a self-contained preview copy for viewing inside Claude. Not part of the live site.

## Adding work (once the Google Sheet is set up)
Add a row. Only the first two columns are needed:

| link | category | title | role | note | featured | clips |
|---|---|---|---|---|---|---|
| https://vimeo.com/123456789 | AI work | (optional, overrides Vimeo's title) | Editor | One line about it | yes | 0:40-0:46, 2:00-2:06 |

- **Order on the page = order in the sheet.** Move a row up to move it up.
- **Category**: AI work, Commercial & branded, Trailers & edits, Narrative films, Social & TikTok.
  Short forms work too (ai, commercial, trailer, narrative, tiktok). Put a piece in two sections
  with a semicolon: `AI work; Narrative films`. Type a brand-new category and it gets its own section.
- **featured**: `yes` on one row puts it in the big spot at the top. Featured rows also come up a little more often behind your name.
- **weight** (optional column): how often a video comes up behind your name. Empty = normal, `2` = twice as often, `0.5` = half, `0` = never.
- **clips**: moments to play behind your name, as start-end times or single times, separated by commas
  (`0:40-0:46, 2:00-2:06, 3:10`). Each clip snaps to the nearest real cut (cuts.json, found by the Find cuts job on GitHub). Videos take turns behind your name: each turn picks a
  video, then the next of its clips, so a video with lots of clips doesn't take over. The same video
  never plays twice in a row. Leave the whole column empty and the featured film
  plays from the start instead. Vimeo links only.
- To hide a row without deleting it, put `#` in front of the link.
- Links that work: Vimeo (public or unlisted), TikTok video links, YouTube.

## Setting up the Google Sheet (one time, about 2 minutes)
1. The sheet is in your Drive: "chris-a.media site list (work + clients)", https://docs.google.com/spreadsheets/d/1Wv4PxKdtve4Tu37hLkK_VT7QfQm-NhVLNWu6HAxc8-Y/edit
   It has two tabs: `work` (your videos, same columns as work.csv) and `clients` (one name per row, under the heading `client`).
2. File > Share > Publish to web. Choose "Entire document" and publish.
3. In the same window, pick the `work` tab and "Comma-separated values (.csv)", copy the link, and paste it into `config.js` after `sheet:`.
   Then pick the `clients` tab and CSV, copy that link, and paste it after `clients:`.
Edits then show on the live site the next time the page loads (`sheetId` in config.js reads the sheet directly; the sheet must be shared as "Anyone with the link: Viewer"), with no re-upload. Add or delete a row
in the clients tab and the strip follows. A client shows as its logo when there's a matching
file in the logos folder ("General Mills" -> logos/general-mills.svg or .png), and as its name otherwise.
Logos are redrawn in the strip's grays (light and dark parts kept), so any full-color file works.
To use a different file or an image link, add a column headed `logo` to the clients tab.

## Look and motion (config.js)
- `clients`: the CSV link of the clients tab (empty reads clients.csv). `marquee` is only a backup if that list can't load.
- `motion`: true plays your clips (or the featured film) silently behind your name and a silent preview when someone hovers on a card (Vimeo's background player; checked working on your account Dec 16). false uses slow-moving stills only.
- `zoom`: crops black bars built into a video's frame when it plays behind your name, by Vimeo number. Rescue is set to 1.34; a video with no bars needs no entry.
- The featured film is the row marked `yes` in the featured column.

## Hosting: GitHub Pages (free)
Recommended because it's free with no usage meter, takes HTTPS on a custom domain, and keeps
GoDaddy as your domain registrar (you only change two kinds of DNS records).
Note: on the free plan the repository is public, which is fine here since everything in it is public anyway.

1. Make a GitHub account if you don't have one, then a new repository (e.g. `chris-a-media`).
2. Upload everything in this folder except `preview/` and `tools/` (Add file > Upload files).
3. Settings > Pages: Source "Deploy from a branch", branch `main`, folder `/ (root)`. Save.
   It goes live at `https://<your-username>.github.io/chris-a-media/` within a minute or two.
4. Optional but recommended: verify the domain under your GitHub profile Settings > Pages first.
5. In the repo's Settings > Pages, type `chris-a.media` under Custom domain and Save.

## Pointing chris-a.media at it (GoDaddy DNS)
Do this only when you're ready for the Adobe Portfolio site to stop showing at your domain.
In GoDaddy > My Products > chris-a.media > DNS:
1. Remove the existing A record(s) for `@` and the CNAME for `www` that point at Adobe Portfolio.
   Leave MX, TXT and anything mail-related alone.
2. Add four A records, name `@`:
   185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153
3. Add a CNAME, name `www`, value `<your-username>.github.io`
4. Wait up to 24 hours, then tick "Enforce HTTPS" in Settings > Pages.
5. Remove the custom domain from Adobe Portfolio afterwards so it stops claiming it.

Source for the IPs and order: GitHub's guide "Managing a custom domain for your GitHub Pages site".

## After changing style.css, app.js or config.js
Raise the number after `?v=` on those three lines at the bottom and top of index.html (e.g. 3 to 4), so visitors' browsers load the new version instead of an old saved copy. Changes to the Google Sheet need nothing like this.
