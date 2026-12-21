// Site settings. This is the only file besides your list that you'd ever need to touch.
window.SITE = {
  // Your list of work. Paste your Google Sheet's "Publish to web" CSV link between the quotes.
  // Leave it empty ('') and the site reads work.csv from this folder instead.
  // If the sheet can't be reached, the site falls back to work.csv too.
  sheet: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTfVg1i1UvRMwy18rodeYz4B-upl4YruNcPz4EztXtny_DaQiOWLp1HOSo4tWASUTMLJ66Zd7Hn_b8F/pub?gid=1422623106&single=true&output=csv',

  // Your Google Sheet's ID: the long code in its address, between /d/ and /edit. With it, the site
  // reads the sheet directly, so a refresh shows your edits within seconds instead of waiting up to
  // ~5 minutes for "Publish to web" to catch up. The sheet must be shared as "Anyone with the link: Viewer".
  // Leave it empty ('') to use only the published links below.
  sheetId: '1Wv4PxKdtve4Tu37hLkK_VT7QfQm-NhVLNWu6HAxc8-Y',

  // Contact. Leave email empty to hide it.
  email: 'chris.allan.film@gmail.com',
  links: [
    ['Vimeo', 'https://vimeo.com/chrisallan'],
    ['TikTok', 'https://www.tiktok.com/@the.night.owl.tapes']
    // ['Instagram', 'https://instagram.com/yourhandle'],
  ],

  // Clients in the strip under the top of the page. Paste the "Publish to web" CSV link
  // of your sheet's clients tab between the quotes. Leave it empty ('') and the site reads
  // clients.csv from this folder instead.
  clients: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTfVg1i1UvRMwy18rodeYz4B-upl4YruNcPz4EztXtny_DaQiOWLp1HOSo4tWASUTMLJ66Zd7Hn_b8F/pub?gid=289245784&single=true&output=csv',

  // Clips behind your name: a clip doesn't play again until at least this many other clips have played.
  clipGap: 8,
  // How often each video comes up behind your name: 'clips' = in proportion to how many clips it has
  // (every clip counts the same); 'videos' = every video an equal share, however many clips it has.
  balance: 'clips',
  // On wide screens, vertical clips play three at a time side by side. 1 = they get their fair share of
  // the reel; 2 = twice as many triptychs; 0.5 = half; 0 = no vertical clips on wide screens.
  verticalMix: 1,

  // Opening-reel control tab (optional). After you add a "clips" tab to your sheet and publish it
  // (File > Share > Publish to web > that tab > CSV), paste its link between the quotes.
  // Leave it empty ('') and the clips column in the work tab is used instead.
  clipsTab: '',
  // Only used if the clients list can't be loaded.
  marquee: ['Mastercard', 'JetBlue', 'General Mills', 'Intel', 'Bribe.GG'],

  // Moving video: your clips (or the first video in your top section) play silently behind your name, and cards play a
  // silent preview when someone hovers over them. Uses Vimeo's background player.
  // Set to false to use slow-moving stills instead.
  motion: true,

  // Zoom for videos playing behind your name, by Vimeo number. Rescue has black bars
  // built into the frame, so 1.34 crops them off. Videos not listed here play at 1 (no crop).
  zoom: {
    '1169226669': 1.34
  },

  // Section order from your sheet. Paste the "Publish to web" CSV link of the sheet's
  // sections tab between the quotes. That tab lists one section per row, top to bottom,
  // under the heading "section"; an optional "show" column set to "no" hides a section.
  // Leave it empty ('') and the order below is used instead.
  sections: '',

  // Section order if there's no sections tab. A category typed in your list that isn't here gets its own section at the end.
  categories: ['AI work', 'Commercial & branded', 'Trailers & edits', 'Narrative films', 'Social & TikTok']
};
