# Notes for coding agents

This is Carlos A. Leyva-Capote's personal site: a small Jekyll site with its own layouts, one stylesheet and one script.
`README.md` says which file holds which content.

## Rules

- The words on the site are Carlos's. Do not rewrite, shorten or add copy unless he asks; move it as it is.
- Pushing to `main` publishes the site. Do not push or merge to `main` without his go-ahead.
- Commits go to his personal GitHub account (Cleyva2020), with no assistant attribution lines.
- No new dependencies, trackers or third-party scripts without asking. The outside requests the pages make are:
  Google Fonts (the two typefaces), `i.ytimg.com` (the still picture of the talk on the home page), and YouTube's
  player, only after a visitor asks to watch the talk. With a code in `goatcounter` (`_config.yml`), every page also
  loads GoatCounter's counting script from `gc.zgo.at`; it sets no cookies.
- One theme. The site is light; the only dark surface is behind the film of the talk. There is no dark mode and no
  theme switch.

## Layout of the repository

- `_pages/`: one file per page. `about.md` is the home page; its front matter feeds the hero and the Research section.
- `_layouts/`: `default` (shell), `home`, `page`, `bib` (one publication, used by jekyll-scholar), `redirect`.
- `_includes/`: `head`, `nav`, `footer`, `news-list`, the two figures (`figure-ambiguity`, `figure-lineage`),
  `repo-figure` (the small chart beside a repository), `pub-visual` (the picture beside a paper, one of the drawings
  in `visuals/`) and four small parts: `mark` (the site mark), `icon` (every icon, as inline SVG), `socials` (the
  row of profile buttons) and `logo` (an organisation's logo in a tile).
- `_data/`: `experience.yml`, `socials.yml`, `coauthors.yml`, `repos.yml` (the repositories on the home page: `about`
  is each repository's own description on GitHub, word for word; `asks` and `found` are sentences of its README, and
  every number in `figure` is in the README's abstract), `visuals.yml` (which paper has which picture, and what the
  picture shows, in words), `citations.yml` (written by a workflow; a hand
  edit lasts until its next run), `derivation.json` (the two derivations the experiment plays, written by
  `_src/derivation/run.sh` from the parser's report; not edited by hand).
- `_bibliography/papers.bib`: all publications and presentations.
- `_news/`: one Markdown file per news item (`date`, optional `embed`, then the text).
- `assets/css/site.css`: every style. Colours, fonts and widths are custom properties at the top.
- `assets/js/site.js`: the experiment on the home page and the two people who act it out, the Rule 30 signature at
  the foot of every page, the talk video, which loads only when asked for, and the pictures beside the papers. No
  libraries.
- `_src/`: originals of images and the share card, `derivation/`, which runs the parser and keeps its record, and
  `visuals/`, which writes two of the pictures beside the papers. Not published. `bin/build-images.sh` makes the
  copies in `assets/img/`.

## Build and check

```bash
bin/build
```

builds into `_site/` in a Docker image with the gems, without network access. With a local Ruby,
`bundle exec jekyll build` does the same. A clean build prints no warnings.

Before handing work back, look at the pages you touched at a phone width and a desktop width. Look once with motion
allowed and once with reduced motion: the typing, the two people's walking and the growth of the tree are skipped
under reduced motion, so a screenshot taken that way cannot show a fault in them. On the home page, point at each of
the two people and let the pointer go again, choose one, then the other, then the same one again, and change your
mind while an object is being built. Where the papers are listed (the home page and Publications), watch each
picture being drawn, then point at its entry and watch it play again. The site has no test
suite; the check is the build output and the rendered pages. Let the home page play once without touching
anything: after the man first turns his back, the detective and then the man take out the binoculars.

## The experiment on the home page

One sentence, two people, two derivations: *the detective saw the man with binoculars*. The sentence is typed in,
the man walks on from the left and the detective steals on from the right, and the question is typed under the
sentence: who has the binoculars? A visitor picks one of the two (their names are the buttons). The words then come
down as heads into a row, the workspace, and the object for that reading is built from them one Merge at a time, in
the order the SMT parser built it. The other one folds the object back into the workspace, changes the one head that
differs (the entry of *with*) and builds the other object. An object is shown only after a choice.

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
- Without JavaScript the figure is the finished object for (a), from coordinates in the markup, in a 100 x 68
  box. They are read off a rendered page: choose "The detective", wait for the object, run
  `_src/derivation/static-coordinates.js` in the console, and put what it prints into the include and into
  `_src/og.html`. Then make the share card again (the last step of `bin/build-images.sh`).

## The two people

The man and the detective are drawn and moved by `assets/js/site.js` (the section "The figures"); in the markup each
is only a button with a name, which the script keeps under its figure.

- A figure is a rig, not a set of drawings: a hip carried by two legs, a back that leans, two arms and a head. The
  legs follow a gait, a table of angles for one stride (`WALK`, `SNEAK`), and stand in `STAND`. An arm is solved
  for where its hand has to be, in the plane (`reach`) or with depth (`across`, which also says how much of each
  bone is seen from the side). `poseOf` makes a pose, `gesture`, `shiftWeight`, `takeOut` and `leanOn` change it,
  and `drawFigure` draws it as one black shape. The head and the hat are solids turned about the vertical, so a
  figure that is part of the way round still looks like itself.
- `makeCast` is what they do. Positions are in the units of a figure from the left edge of the picture. Whoever is
  pointed at takes out the binoculars, and what follows is played to its end even if the pointer has gone. The
  detective goes to the end of the sentence, puts a foot on the last letter of the last line and a hand on the last
  letter of the line above, and looks at the man over it; the two letters give under him (`press`, on the page
  side, moves the two `.lt` spans). The man looks at a bird, which flies in and lands on a letter.
- Left to themselves the man strolls, reads the sentence, looks at his watch and shifts his weight, and the
  detective keeps near the end of the sentence. The detective steals along only towards the man; going the other
  way he walks, hands in his coat pockets. The man can feel that he is looked at, and has his doubts afterwards: he
  peers, stands with his arms folded and eyes the detective, and looks back over his shoulder. While he is looked
  at the detective makes a show of something else: he turns his back with his hat down, or looks at the time, at
  the sky, or behind him. With the binoculars out and nothing to get behind, he turns them on the sky.
- From `72rem` the sentence stands on the floor between the two, in three lines, and its letters are things in
  their world. Narrower, the two stand in a strip under the sentence and nothing is leant on. Under reduced motion
  nobody walks: a figure pointed at has the binoculars where he stands.
- Each of them minds the visitor's pointer when it comes near: the head follows it, and turns away after a while.
- Few visitors point at them before they click, so the scene shows it once (`tour` in `makeCast`): the first time
  the man turns his back on the detective, the detective has a turn with the binoculars as if he had been pointed
  at, and when he has put them away, the man has his. The man's first move after reading the sentence is away from
  it (where he has no room to walk, he turns round and looks at his watch), so this comes soon after the question
  is typed. Pointing at either of them, or choosing, ends it. Whoever has the binoculars has his name shown as if
  pointed at (`is-holding`), and the sentence shows what he would group, as under the pointer.
- Out of the window the two finish what they are doing and then rest until the scene is in view again.

## The pictures beside the papers

Three papers have a picture at the edge of the column: `_data/visuals.yml` says which, and
`_includes/pub-visual.html` puts it there. A picture is part of the page, not an image laid on it: ink on the page
with nothing round it, and it moves. The presentations have none yet. They are switched off for now:
`pub_pictures` in `_config.yml` turns them on.

- A drawing is an include in `_includes/visuals/`: an SVG 160 units wide (`trees`, `ranker`) or words set like the
  language on the rest of the site (`attack`). Each part carries its moment in seconds (`--t`, and `--s` for how
  long it takes) and a class that says how it arrives: `a-draw` (along its length; the path needs
  `pathLength="1"`), `a-pop`, `a-fade`. `re` marks the parts that play again. On the drawing itself `--i`
  is the moment a second showing starts from and `--n` the moment the picture is done.
- `initPictures` in `assets/js/site.js` only sets the state, and the stylesheet does the drawing (under Motion). A
  picture is out of sight until half of it is in view (`is-wait`), is drawn once (`is-play`), and when its entry is
  pointed at, reached with the keyboard or touched, the parts marked `re` go and come again (`is-again`). Pictures
  that come into view together start in turn, from the top. A number with `data-count` counts up while it arrives.
  Under reduced motion and without JavaScript a picture is simply there, finished.
- What each shows comes from its paper. `trees` is the two objects of the home page, the branches drawn in the
  order of `_data/derivation.json`. `ranker` is a sketch of the ICAART paper's model, not a result: two derivations
  that differ in where the middle word goes, a network, and the one that is chosen. `attack` is an impersonation
  attack as Figure 8 of "Masks and Mimicry" walks through it: the paper's input sentence, three of its nine
  instructions and the model's reply, cut short, with the highest attack success rate the abstract reports for
  impersonation. Its words are the paper's.
- `trees` and `ranker` are written by `python3 _src/visuals/make.py`. `object-a.txt` and `object-b.txt` beside it
  are what `_src/derivation/static-coordinates.js` prints with each of the two chosen; if the sentence or the
  parser's output changes, read them off again and run the script, which stops if an object and its Merge steps
  do not agree. `attack` is written by hand.
- `alt` in `_data/visuals.yml` says what a picture shows to someone who cannot see it. Change it with the picture.
- On a phone an entry is one column, and the picture stands after what the paper is and before its links.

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
- The home page is a row of chapters (`.ch`), each under a hairline; one of them sits on a white band (`.band`). The
  heading of a chapter is a quiet label (`.h`); what it introduces is the large thing.
- About: the introduction starts level with the head of the portrait and where he studied (`.edu`) ends level with
  its foot. Experiments: each repository has its question, what it found and a small chart
  (`_includes/repo-figure.html`: `bars`, `split` or `pairs`), in one ink, every mark named on its own row.
- Hobbies is one screen on a wide display: the photographs take the height the window leaves (`100svh` less the
  header, the names and the captions). If a photograph or a line is added there, check that it still fits.
- Until Schibsted Grotesk has arrived the text is set in Arial, scaled for each weight to take the same room
  (`Schibsted Grotesk fallback` at the top of the stylesheet), so the name does not shrink and nothing moves when
  it comes. If the weights in use change, or the typeface, measure the scales again.
- Type: Schibsted Grotesk for everything. Baskervville is kept for language and for questions: italic for language
  under study (the bracketed fragments, the Latin motto), upright for the example sentence, the question the
  research turns on and the question each repository asks. The accent colour marks a structure that is being
  pointed at, nothing else. In a picture beside a paper that is the one thing the paper is about: the phrase that
  attaches in two places, the derivation that is chosen, the sentence as it was rewritten.
- Wrapping: headings are balanced, names and dates carry `.nb` so they never break, and the large lines (the name, a
  page title, the address in the footer) are sized from the viewport so they fit a narrow phone.
- Images: WebP for photos, PNG for logos, with `width` and `height` set in the markup. In `_data/experience.yml`,
  `wide` marks a wordmark, `inset` a round seal and `fill` a logo that covers its tile.
