# Notes for coding agents

This is Carlos A. Leyva-Capote's personal site: a small Jekyll site with its own layouts, one stylesheet and one script.
`README.md` says which file holds which content.

## Rules

- The words on the site are Carlos's. Do not rewrite, shorten or add copy unless he asks; move it as it is.
- Pushing to `main` publishes the site. Do not push or merge to `main` without his go-ahead.
- Commits go to his personal GitHub account (Cleyva2020), with no assistant attribution lines.
- No new dependencies, trackers or third-party scripts without asking. The only outside requests the pages make are
  to Google Fonts.

## Layout of the repository

- `_pages/`: one file per page. `about.md` is the home page; its front matter feeds the hero and the Research section.
- `_layouts/`: `default` (shell), `home`, `page`, `bib` (one publication, used by jekyll-scholar), `redirect`.
- `_includes/`: `head`, `nav`, `footer`, `news-list`, and the two figures.
- `_data/`: `experience.yml`, `socials.yml`, `coauthors.yml`, `citations.yml` (written by a workflow; do not edit by hand).
- `_bibliography/papers.bib`: all publications and presentations.
- `_news/`: one Markdown file per news item (`date`, optional `embed`, then the text).
- `assets/css/site.css`: every style. Colours, fonts and widths are custom properties at the top, with a dark set.
- `assets/js/site.js`: the theme switch, the header hairline and the movement in Fig. 1. No libraries.
- `_src/`: originals of images and the share card. Not published. `bin/build-images.sh` makes the copies in `assets/img/`.

## Build and check

```bash
bin/build
```

builds into `_site/` in a Docker image with the gems, without network access. With a local Ruby,
`bundle exec jekyll build` does the same. A clean build prints no warnings.

Before handing work back, look at the pages you touched at a phone width and a desktop width, in the light and the dark
theme. The site has no test suite; the check is the build output and the rendered pages.

## Fig. 1 on the home page

`_includes/figure-ambiguity.html` holds analysis (a) as static SVG, so the figure is complete without JavaScript.
`assets/js/site.js` computes both analyses from the two sets in the paper (`READINGS`) and moves between them. The
drawing rule is in the comment at the top of the include. If the geometry changes, change the constants in the script
and copy the coordinates it produces for (a) into the include and into `_src/og.html`.

## Conventions

- Liquid reads two opening braces as the start of an output tag, so set notation in a template goes inside a raw block
  (see `_includes/figure-ambiguity.html`). The raw tag here does not accept the whitespace-trimming dash.
- CSS: plain CSS, mobile breakpoints at the end of the file, motion only inside `prefers-reduced-motion: no-preference`.
- Images: WebP for photos, PNG for logos, with `width` and `height` set in the markup.
