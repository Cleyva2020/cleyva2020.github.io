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
- `_includes/`: `head`, `nav`, `footer`, `news-list`, the two figures (`figure-ambiguity`, `figure-lineage`), `scene`
  (one of the two pictures in the experiment), and four small parts: `mark` (the site mark), `icon` (every icon, as
  inline SVG), `socials` (the row of profile buttons) and `logo` (an organisation's logo in a tile).
- `_data/`: `experience.yml`, `socials.yml`, `coauthors.yml`, `repos.yml` (the repositories on the home page; `about`
  is each repository's own description on GitHub, word for word), `citations.yml` (written by a workflow; a hand
  edit lasts until its next run), `derivation.json` (the two derivations the experiment plays, written by
  `_src/derivation/run.sh` from the parser's report; not edited by hand).
- `_bibliography/papers.bib`: all publications and presentations.
- `_news/`: one Markdown file per news item (`date`, optional `embed`, then the text).
- `assets/css/site.css`: every style. Colours, fonts and widths are custom properties at the top.
- `assets/js/site.js`: the experiment on the home page, the Rule 30 signature at the foot of every page, and the
  talk video, which loads only when asked for. No libraries.
- `_src/`: originals of images and the share card, and `derivation/`, which runs the parser and keeps its record.
  Not published. `bin/build-images.sh` makes the copies in `assets/img/`.

## Build and check

```bash
bin/build
```

builds into `_site/` in a Docker image with the gems, without network access. With a local Ruby,
`bundle exec jekyll build` does the same. A clean build prints no warnings.

Before handing work back, look at the pages you touched at a phone width and a desktop width. Look once with motion
allowed and once with reduced motion: the entrance animation and the growth of the tree are skipped under reduced
motion, so a screenshot taken that way cannot show a fault in them. On the home page, choose a picture, then the
other one, then the same one again, and change your mind while an object is being built. The site has no test
suite; the check is the build output and the rendered pages.

## The experiment on the home page

One sentence, two pictures, two derivations: *the detective saw the man with binoculars*. A visitor reads the
sentence and picks the picture that matches what they read. The words then come down as heads into a row, the
workspace, and the object for that reading is built from them one Merge at a time, in the order the SMT parser
built it. The other picture folds the object back into the workspace, changes the one head that differs (the
entry of *with*) and builds the other object. Nothing plays by itself: an object is shown only after a choice.

- The derivations are data, not drawings. `_data/derivation.json` has, for each reading, the heads the parser
  starts from and the set that Merge forms at each step, as the parser reported them. Do not edit it by hand.
  `_src/derivation/run.sh "<folder that holds the parser>"` runs the parser in Docker, writes the file again and
  leaves what the parser printed in `_src/derivation/record.log`. The parser is Sandiway Fong's and is not in this
  repository. *detective* and *binoculars* are not in its lexicon; the run adds them with the parser's own
  `addNoun/1`, and changes nothing else.
- The page hands the derivations to the script as a JSON block inside the figure. `assets/js/site.js` reads the
  sets, checks that each step makes one new set out of things that are already there, and lays the object out
  itself. If the data cannot be read, or do not fit the markup, the figure stays as the finished object for (a).
- The drawing follows the figures of "Processing Structural Ambiguity in Minimalist Grammar": binary, no labels
  on the sets, the two members of a set one level below it. A head keeps its column from the workspace to the
  finished object; a step only lifts what it merges, until the two stand level. Every item of the workspace
  rests on the floor. The accent colour is on *with binoculars* and on the branch that attaches it.
- A head is an element of the markup (`data-h`), named by what comes before the underscore in the data; what
  comes after is its subscript. *with* has a subscript for each reading. Three heads come from the word *saw*
  (`data-from`), and the two determiners and the full stop become no head (`.word`): *the* is the subscript of
  its noun. If the sentence changes, the heads in the markup change with the data.
- Everything drawn is a function of one clock: 0 is the sentence, `rowAt` is the workspace, and the steps follow.
  Folding is the clock running down, so a choice can be changed at any moment, and choosing the same picture
  again plays its derivation again. The timings are the constants at the top of section 1 of the script.
- The stage has two states, set by the script on `data-state`: `ask` (the sentence and the pictures) and `tree`.
  While the figure is a sentence each word sits on its twin in a hidden paragraph (`.sentence`, one phrase to a
  line), which the stylesheet lays out and the script only measures. To change how the sentence is set, change
  `.sentence` in the stylesheet, not the script. The words leave a line at a time, the last line first, so no
  word passes through another.
- The heads are set at `3.85cqw`, the size at which the wider of the two workspaces fits in one row. The script
  measures the row and sets `--fit` on the tree if it does not fit (with another typeface, say).
- The small label at the top right of the figure is the parser's own name for the workspace on show: "Initial
  WS", "WS 1" to "WS 6", "Final WS".
- Without JavaScript the figure is the finished object for (a), from coordinates in the markup, in a 100 x 68
  box. They are read off a rendered page: choose "The detective", wait for the object, run
  `_src/derivation/static-coordinates.js` in the console, and put what it prints into the include and into
  `_src/og.html`. Then make the share card again (the last step of `bin/build-images.sh`).
- `_includes/scene.html` is one drawing used twice (`reading="a"` or `"b"`): the two pictures differ only in the
  binoculars, the arm that holds them and where the line of sight starts.

## Rule 30

The site mark is the first four rows of the Rule 30 cellular automaton (`_includes/mark.html`; the same cells are in
`assets/img/favicon.svg`, in the touch icon recipe in `bin/build-images.sh` and in `_src/og.html`). Every page ends
with the signature: the word in `nickname` (`_config.yml`), as wide as the column, cut off by the end of the page
and printed one row at a time by the automaton when it scrolls into view (`initSignature` in `site.js`). The cells
are a band of the triangle taken far enough down to be wider than the page. A key of the eight neighbourhoods sits
beside it in the footer.

## Conventions

- Liquid reads two opening braces as the start of an output tag, so literal braces in a template go inside a raw block.
  The raw tag here does not accept the whitespace-trimming dash.
- CSS: plain CSS, breakpoints at the end of the file. Wide pages share one twelve-column grid (`.split`: four columns
  for the label side, eight for what it introduces). Animation sits inside `prefers-reduced-motion: no-preference`;
  a `reduce` block switches every animation and transition off.
- The home page is a row of chapters (`.ch`), each under a hairline; one of them sits on a grey band (`.band`). The
  heading of a chapter is a quiet label (`.h`); what it introduces is the large thing.
- Type: Schibsted Grotesk for everything. Newsreader is kept for language and for questions: italic for language
  under study (the example sentence, its bracketed fragments, the Latin motto), upright for the question the
  research turns on and for the line each repository asks. The accent colour marks a structure that is being
  pointed at, nothing else.
- Wrapping: headings are balanced, names and dates carry `.nb` so they never break, and the large lines (the name, a
  page title, the address in the footer) are sized from the viewport so they fit a narrow phone.
- Images: WebP for photos, PNG for logos, with `width` and `height` set in the markup. In `_data/experience.yml`,
  `wide` marks a wordmark, `inset` a round seal and `fill` a logo that covers its tile.
