# cleyva2020.github.io

Source of [cleyva2020.github.io](https://cleyva2020.github.io), the personal site of Carlos A. Leyva-Capote. It is a
small [Jekyll](https://jekyllrb.com) site with its own layouts and one stylesheet.

## Where things are

| To change                                   | Edit                                                                    |
| ------------------------------------------- | ----------------------------------------------------------------------- |
| Bio, role, degrees, research text, fun fact | `_pages/about.md`                                                       |
| The talk on the home page                   | `talk:` in `_pages/about.md`, and the news item that has `embed`        |
| Publications and presentations              | `_bibliography/papers.bib` (`selected = {true}` shows one on the home page) |
| The picture beside a paper                  | `_data/visuals.yml`, and the drawing in `_includes/visuals/` (see below) |
| Experience and its logos                    | `_data/experience.yml`                                                  |
| News                                        | one file per item in `_news/`                                           |
| Hobbies                                     | `_pages/hobbies.md`                                                     |
| Email and profile links                     | `_data/socials.yml`                                                     |
| Co-author links                             | `_data/coauthors.yml`                                                   |
| Navigation, site title and description      | `_config.yml`                                                           |
| CV                                          | replace `assets/pdf/Carlos_Leyva_CV.pdf`                                |
| Colours, type, layout                       | `assets/css/site.css` (colours and fonts are the variables at the top)  |
| The repositories on the home page           | `_data/repos.yml` (question, finding and the numbers of the small chart) |
| The experiment on the home page             | `_includes/figure-ambiguity.html`, `assets/js/site.js` (which also draws the two people) |
| The derivations the experiment plays        | `_data/derivation.json`, written by `_src/derivation/run.sh` (see below)  |
| Icons                                       | `_includes/icon.html`                                                   |
| The site mark                               | `_includes/mark.html`                                                   |
| The word at the foot of every page          | `nickname` in `_config.yml` (drawn by `assets/js/site.js`)              |

Photos and logos: put the original in `_src/img/`, add a line to `bin/build-images.sh` and run it. It writes the
web-sized copies to `assets/img/`. The share card (`assets/img/og.png`) is made by the same script from `_src/og.html`.

The two derivations on the home page are not drawn by hand. `_src/derivation/run.sh` runs the SMT parser on the
sentence and writes `_data/derivation.json` from its report; what the parser printed is kept in
`_src/derivation/record.log`. The parser is not part of this repository, so the script takes the folder that holds
it, and it needs Docker and Python 3:

```bash
_src/derivation/run.sh "/path/to/english parser"
```

Three papers have a picture beside them, drawn when it comes into view. Two of the drawings are written by a
script, from the two finished objects of the home page and the order of the parser's Merge steps:

```bash
python3 _src/visuals/make.py
```

The third (`_includes/visuals/attack.html`) is an example in words from the paper itself and is edited by hand.

## Build and preview

The site needs Ruby 3.3 or newer with Bundler.

```bash
bundle install
```

```bash
bundle exec jekyll serve
```

Without Ruby, `bin/build` builds into `_site/` inside a Docker image that already has the gems
(`amirpourmand/al-folio:v0.16.3`). Any static file server can then show `_site/`.

## Publishing

A push to `main` runs `.github/workflows/deploy.yml`, which builds the site and publishes it to the `gh-pages` branch.
`.github/workflows/update-citations.yml` refreshes the citation counts in `_data/citations.yml` three times a week.
GitHub switches a scheduled workflow off after 60 days without activity in the repository; if the counts stop moving,
enable it again under Actions.

## Credits

The derivations in `_data/derivation.json` are the output of the
[SMT parser](https://sandiway.arizona.edu/smtparser/index.html) of Sandiway Fong.
The citation script (`bin/update_scholar_citations.py`), its workflow and `_plugins/hide-custom-bibtex.rb` come from
[al-folio](https://github.com/alshedivat/al-folio), under the MIT license in `LICENSE`. Text is set in Schibsted
Grotesk, with Baskervville for the example sentence and for questions, both served by Google Fonts. The logos and
the profile icons belong to their organisations.
