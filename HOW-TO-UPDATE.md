# How to update your site on your own

Everything here works with just a web browser and your GitHub account. You don't need Claude
or any other tool. It's easiest on a computer, though GitHub's website works on a phone too.

Your site lives in this GitHub project (chrisallanfilm/chris-a-media). Whenever a file here
changes, the live site updates by itself within a minute or two.

---

## Two ways to edit the lists

Your work and your clients each live in a simple list. You can keep them in either of two places.

**A. The Google Sheet** "chris-a.media site list (work + clients)" in your Google Drive.
This only works once the sheet is published to the web and its links are pasted into
`config.js` (see "Hooking up the Google Sheet" below). After that, you edit the sheet and the
site follows as soon as you reload the page (within a few seconds of your edit). Nothing to do on GitHub.

**B. The files right here on GitHub:** `work.csv` (your videos) and `clients.csv` (the strip of clients).
The site uses these whenever `config.js` has no sheet link. To edit one:
1. Click the file name.
2. Click the pencil icon (Edit this file) at the top right.
3. Make your change. Each line is one row; commas separate the columns.
4. Click **Commit changes**, then **Commit changes** again in the box that opens.

If a title or note has a comma in it, put the whole thing in double quotes:
`"Barbie, recut as horror"`.

---

## Add a video

Add one row to the work list. Only the first two columns are required.

| column | what goes in it |
|---|---|
| link | The Vimeo link (TikTok and YouTube links work too). |
| category | AI work, Commercial & branded, Trailers & edits, Narrative films, or Social & TikTok. For two sections, separate them with a comma or semicolon: `AI work, Narrative films` (a multi-select dropdown does this for you). A new word makes a new section. |
| title | Optional. Leave empty to use the title from Vimeo. |
| role | Your roles, separated by commas (`Writer, director, AI producer`). Each one shows as a colored pill; clicking a pill (or one in the bar above the sections) shows only the videos with that role. Same spelling = same pill (capitals don't matter). |
| note | Optional. One line about the piece. |
| clips | Optional. Moments to play behind your name, as start-end times (`0:40-0:46, 2:00-2:06`) or single times (`0:40` plays that whole shot). Vimeo only. Each clip starts and ends on a real cut if one is within 1 second of your time (see below). |
| weight | Optional. How often this video comes up behind your name compared with the others. Empty = normal, `2` = about twice as often, `0.5` = half, `0` = never. |
| max clips | Optional. A number limits how many of this video's clips are used. |
| autoplay | Optional. Empty follows the section's autoplay setting. `yes` makes this video's card play its clips in any section, `no` keeps it a still picture even in an autoplay section. |
| new row | Optional. `yes` starts a new row at this video in sections with the mixed layout. |

- The order on the page is the order of the rows. Move a row up to move it up.
- To hide a row without deleting it, put `#` in front of its link.
- The thumbnail, length and title come from Vimeo on their own.

---

## Add a client to the strip

Add one row with the client's name to the clients list (the `clients` tab of the sheet, or
`clients.csv` here). Delete a row to take a client off. The name shows in the strip right away.

## Add a client's logo

1. Get the logo file. SVG is best, then PNG, then JPG. A logo on a solid background
   (a white or colored box) is fine: the site clears the background so the logo sits
   straight on the dark strip. Extra empty space around the logo is trimmed too.
   Send the normal full-color logo. The site redraws every logo in the strip's grays, keeping
   the light and dark parts (so the BMW circle still shows its quarters), and sizes them to match.
2. Name the file after the client, in lowercase, with dashes instead of spaces:
   - General Mills → `general-mills.svg`
   - JetBlue → `jetblue.png`
   - Bribe.GG → `bribe-gg.svg` (dots and other symbols become dashes too)
3. On GitHub, open the `logos` folder, click **Add file** → **Upload files**, drag the file in,
   and click **Commit changes**.

That's it. The client's name in the strip switches to the logo. If the name stays, check that the
file name matches the client's name exactly as the rule above says.

---

## Sections: order, show/hide, layout

Add a tab named **sections** to your Google Sheet (no publishing needed). Row 1 is the headings:

| section | show | layout | size | autoplay |
|---|---|---|---|---|
| Featured work | | auto | large | yes |
| Social & TikTok | | vertical | | |
| AI work | | auto | | |
| Commercial & branded | | wide | | |
| Trailers & edits | no | | | |

- **section**: one per row, top to bottom in the order they appear on the site and in the menu.
  Drag rows to reorder. The names match the `category` column in the work tab.
- **show**: `no` hides the section (its videos still show in any other section they're in).
- **layout**: how the cards are shaped.
  - `auto` (or empty): all-vertical sections get tall cards, all-wide sections get the normal wide grid,
    and a section with both gets `mixed`.
  - `mixed`: rows filled edge to edge; every card in a row is the same height and keeps its video's
    own shape. To start a new row at a particular video, type `yes` in its `new row` column in the work tab.
    A wide video that ends up alone on its row spans the full width of the page.
  - `vertical`: tall 9:16 cards. `wide`: 16:9 cards. A video whose shape doesn't match shows whole on a blurred copy of itself.
- **size**: `small`, `large` or `x-large` makes the cards in a mixed or vertical section smaller or bigger. Empty is normal.
- **autoplay**: `yes` makes every card in the section play its own clips (the ones in the work tab's
  `clips` column), muted, shuffled, on a loop, while the card is on screen. A video with no clips
  keeps its still picture. Vimeo only. A video's own `autoplay` column in the work tab overrides this.
- **Which videos go in a section** is set in the work tab's `category` column. A video can be in
  two sections: `AI work; Narrative films`. Inside a section, videos follow the order of the work tab rows.
- **New section**: type a new name in a video's `category`, then add it to this tab where you want it.
  A section with no videos doesn't show. A section that's in the work tab but missing here shows at the end.
- Changes show up the next time the page is loaded.

## Change your email or links

These live in `config.js`. Edit it the same way as above (pencil icon). Each setting has a short
note above it explaining what it does.
- `email`: put your address between the quotes to show it in the Contact section.
- `links`: one line per link, like `['Instagram', 'https://instagram.com/yourhandle'],`
- `categories`: the section order used only if there's no sections tab.

**Important:** after you change `config.js`, `style.css` or `app.js`, open `index.html`,
find the three places that say `?v=` followed by a number, and raise each number by one
(for example `?v=8` → `?v=9`). That makes visitors' browsers load the new version instead of an
old saved copy. Edits to the lists and uploads to `logos` don't need this.

---

## Hooking up the Google Sheet (one time)

1. Open the sheet in Google Sheets.
2. **File** → **Share** → **Publish to web**. Choose **Entire document** and click **Publish**.
3. In the same window, pick the `work` tab and **Comma-separated values (.csv)**. Copy the link.
4. Pick the `clients` tab and **Comma-separated values (.csv)**. Copy that link too.
5. On GitHub, edit `config.js`: paste the first link between the quotes after `sheet:` and
   the second between the quotes after `clients:`. Commit, then raise the `?v=` numbers in
   `index.html` as described above.

---

## If something goes wrong

- **The site looks broken after an edit:** open the file you changed, click **History**, look at
  your last change, and undo it the same way you made it.
- **A change doesn't show:** reload the page. The site reads the sheet directly (`sheetId` in `config.js`), which needs the sheet shared as "Anyone with the link: Viewer". If that sharing is turned off, the site falls back to the published copy, which can take about 5 minutes to catch up. If it still doesn't show after that,
  check that you raised the `?v=` numbers (only needed for `config.js`, `style.css`, `app.js`).
- **Your domain (chris-a.media):** the steps for pointing it at this site from GoDaddy are in
  `README.md`, under "Pointing chris-a.media at it".

## How the clips find the real cuts

**One-time setup:** the job reads your videos through Vimeo with a key from your own
Vimeo account. Make it at developer.vimeo.com (create an app, then generate a personal
access token with the Public, Private and Video Files boxes ticked), then on GitHub open
your repo, **Settings**, **Secrets and variables**, **Actions**, **New repository secret**,
name it `VIMEO_TOKEN` and paste the key. Until then the clips play your times exactly as typed.

Every 3 hours GitHub looks at your sheet for Vimeo videos with clips it hasn't seen,
finds the cuts in them, and saves them in `cuts.json`. Each clip then starts and ends on
the nearest cut (only if one is within 1 second of your time; otherwise your time is used as typed), and a single time plays
that whole shot (about 5 seconds of it if the shot is long).

- **Don't want to wait:** on GitHub open your repo, then **Actions**, then **Find cuts**, then **Run workflow**.
- **Replaced a video with a new cut of it under the same link:** run it the same way and type the Vimeo number in the box.
- **A video it couldn't read** just plays your times exactly as typed.
- GitHub pauses jobs that run on a timer after 60 days with no changes to the site, and emails you. Pressing **Enable workflow** on that page starts it again.

## The picture that shows when your link is shared

That picture is `share.jpg`. It's drawn from `tools/share/card.html` (your name and the viewfinder)
on top of `tools/share/bg.png` (the background). To change it, open the **Actions** tab, pick
**Make share image**, press **Run workflow**, and paste a link to a new background picture
(or leave it empty to redraw with the saved one). Then change `share.jpg?v=4` in `index.html`
to the next number, so apps fetch the new picture instead of the one they remember.

## Controlling the opening clips (the "clips" tab)

Optional. Add a tab named `clips` to the sheet, publish it as CSV, and paste the link into `clipsTab` in `config.js`. One row per clip, headings in row 1:

| video | start | end | snap | show | first |
|---|---|---|---|---|---|
| Vimeo link or number | 0:14 | 0:22 | leave empty, or `exact` | `no` hides the clip | `yes` opens the page with it |

- `start` and `end` as `0:14` or seconds. Leave `end` empty to play the whole shot at `start`.
- Empty `snap` moves the ends to the nearest real cut. `exact` plays precisely start to end.
- Every other clip plays in a fresh random order each visit. If several rows say `first`, one of them is picked.
- **Vertical videos** (TikToks etc. uploaded to Vimeo) work too. On phones every clip plays full-screen. On computers,
  vertical clips play three at a time side by side (a triptych), each from a different video, mixed in with the wide clips.
  A triptych lasts as long as its shortest clip. To leave vertical clips out on computers, set `verticalMix` in `config.js` to 0. With fewer than 3 vertical clips, computers leave them out.
- Like a deck of cards: every clip plays once, shuffled, before any clip plays again. The same video never plays twice in a row.
- Videos take turns, not clips: a video with 10 clips comes up about as often as one with a single clip, and its clips rotate. The same video never plays twice in a row.
- To change how often a video comes up, use the `weight` column in the **work** tab (see above). `max clips` there limits how many of its clips are used.
- The video must also be a row in the work tab. With `?clips` on the URL the debug log says how many clips were read.
- If the tab is empty or can't be loaded, the old `clips` column in the work tab is used.


## Clips skip holds by themselves

You don't need exact timecodes. The cut-finder also records how much the picture moves, and each clip
skips a frozen opening and ends just before a slow-down, settle or hold near its end (never shorter than
1.2 seconds). Type rough times like `0:01-0:08` and the site trims the dead frames. Open the site with
`?clips` on the end of the address to see which clips were trimmed. To turn it off, set `trimHolds: false`
in config.js. New videos get their motion recorded on the next scan (every 3 hours, or run "Find cuts" in
Actions).


## Links to one section

Add `#` and the section's name to the address to send someone straight to that section:
`chris-a.media/#tiktoks`, `chris-a.media/#featured-work`, `chris-a.media/#ai-work`. Spaces become dashes
and `&` becomes `and` (`#commercial-and-branded`), but the site forgives case, missing dashes and a
missing or extra s. `#about` and `#contact` work too. Clicking a section in the menu at the top shows
its link in the address bar, ready to copy.
