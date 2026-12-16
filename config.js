// Site settings. This is the only file besides your list that you'd ever need to touch.
window.SITE = {
  // Your list of work. Paste your Google Sheet's "Publish to web" CSV link between the quotes.
  // Leave it empty ('') and the site reads work.csv from this folder instead.
  sheet: '',

  // Contact. Leave email empty to hide it.
  email: '',
  links: [
    ['Vimeo', 'https://vimeo.com/chrisallan']
    // ['Instagram', 'https://instagram.com/yourhandle'],
    // ['TikTok', 'https://www.tiktok.com/@yourhandle'],
  ],

  // The words that scroll across the red strip under the top of the page.
  marquee: ['Editor', 'Director', 'Writer', 'AI producer', 'Octagon', 'Mastercard', 'JetBlue', 'General Mills', 'Intel'],

  // Moving video: the featured film plays silently behind your name, and cards play a
  // silent preview when someone hovers over them. Uses Vimeo's background player.
  // Set to false to use slow-moving stills instead.
  motion: true,

  // Zoom for the moving video behind your name. Rescue has black bars built into the frame,
  // so 1.34 crops them off. Use 1 if you feature a film without bars.
  heroZoom: 1.34,

  // Section order. A category typed in your list that isn't here gets its own section at the end.
  categories: ['AI work', 'Commercial & branded', 'Trailers & edits', 'Narrative films', 'Social & TikTok']
};
