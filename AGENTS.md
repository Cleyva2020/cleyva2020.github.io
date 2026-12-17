# Notes for coding agents

This is Carlos A. Leyva-Capote's personal site: a small Jekyll site with its own layouts, one stylesheet and one script.
`README.md` says which file holds which content.

## Rules

- The words on the site are Carlos's. Do not rewrite, shorten or add copy unless he asks; move it as it is.
- Pushing to `main` publishes the site. Do not push or merge to `main` without his go-ahead.
- Commits go to his personal GitHub account (Cleyva2020), with no assistant attribution lines.
- No new dependencies, trackers or third-party scripts without asking. The outside requests the pages make are:
  Google Fonts (the two typefaces), `i.ytimg.com` (the still picture of the talk on the home page), and YouTube's
  player, only after a visitor asks to watch the talk.
- One theme. The site is light, with one dark surface for the figure; there is no dark mode and no theme switch.

## Layout of the repository

- `_pages/`: one file per page. `about.md` is the home page; its front matter feeds the hero and the Research section.
- `_layouts/`: `default` (shell), `home`, `page`, `bib` (one publication, used by jekyll-scholar), `redirect`.
- `_includes/`: `head`, `nav`, `footer`, `news-list`, the two figures, and four small parts: `mark` (the site mark),
  `icon` (every icon, as inline SVG), `socials` (the row of profile buttons) and `logo` (an organisation's logo in a tile).
- `_data/`: `experience.yml`, `socials.yml`, `coauthors.yml`, `citations.yml` (written by a workflow; a hand edit lasts
  until its next run).
- `_bibliography/papers.bib`: all publications and presentations.
- `_news/`: one Markdown file per news item (`date`, optional `embed`, then the text).
- `assets/css/site.css`: every style. Colours, fonts and widths are custom properties at the top.
- `assets/js/site.js`: the move between the two trees in the figure, Rule 30 in the footer, and the talk video,
  which loads only when asked for. No libraries.
- `_src/`: originals of images and the share card. Not published. `bin/build-images.sh` makes the copies in `assets/img/`.

## Build and check

```bash
bin/build
```

builds into `_site/` in a Docker image with the gems, without network access. With a local Ruby,
`bundle exec jekyll build` does the same. A clean build prints no warnings.

Before handing work back, look at the pages you touched at a phone width and a desktop width. Look once with motion
allowed and once with reduced motion: the entrance animation is skipped under reduced motion, so a screenshot taken
that way cannot show a fault in it. The site has no test suite; the check is the build output and the rendered pages.

## The figure on the home page

It redraws Fig. 11 of "Processing Structural Ambiguity in Minimalist Grammar" as one tree for *the detective saw the
man with binoculars*. `_includes/figure-ambiguity.html` holds analysis (a) as static SVG lines and HTML labels, so the
figure is complete without JavaScript. `assets/js/site.js` has the same coordinates (`NODES`) and moves one joint to
reach (b): the point where the object NP and the PP meet leaves VP and becomes an NP of its own. Nothing else moves.

- Coordinates are in a 100 x 68 box. If the geometry changes, change `NODES` in the script, then copy the numbers it
  produces for (a) into the include and into `_src/og.html`.
- The script measures the labels and words, so edges stop clear of them at any size, and it sets `--px` (one screen
  pixel in box units) on the tree. Line weights use `--px`. Do not put `vector-effect: non-scaling-stroke` back on
  lines that are drawn in with a dash: browsers then count the dash in screen pixels and the lines stay dashed.
- The question and the two answers under the tree are a segmented control (`data-seg`); the script also turns the
  figure over a few times by itself until someone chooses.

## Rule 30

The site mark is the first four rows of the Rule 30 cellular automaton (`_includes/mark.html`; the same cells are in
`assets/img/favicon.svg`, in the touch icon recipe in `bin/build-images.sh` and in `_src/og.html`). The footer grows
the automaton from one cell on a canvas (`initAutomaton` in `site.js`), with a key of the eight neighbourhoods beside it.

## Conventions

- Liquid reads two opening braces as the start of an output tag, so literal braces in a template go inside a raw block.
  The raw tag here does not accept the whitespace-trimming dash.
- CSS: plain CSS, breakpoints at the end of the file. Wide pages share one twelve-column grid (`.split`: five columns
  for the heading side, seven for the content). Entrance animation sits inside `prefers-reduced-motion: no-preference`;
  a `reduce` block switches every animation and transition off.
- Type: Schibsted Grotesk for everything. Newsreader italic is kept for language under study (the example sentence,
  its bracketed fragments, the Latin motto). The accent colour marks a structure that is being pointed at, nothing else.
- Wrapping: headings are balanced, names and dates carry `.nb` so they never break, and the large lines (the name, a
  page title, the address in the footer) are sized from the viewport so they fit a narrow phone.
- Images: WebP for photos, PNG for logos, with `width` and `height` set in the markup. In `_data/experience.yml`,
  `wide` marks a wordmark, `inset` a round seal and `fill` a logo that covers its tile.
