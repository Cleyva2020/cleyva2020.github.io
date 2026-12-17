# cleyva2020.github.io

Source of [cleyva2020.github.io](https://cleyva2020.github.io), the personal site of Carlos A. Leyva-Capote. It is a
small [Jekyll](https://jekyllrb.com) site with its own layouts and one stylesheet.

## Where things are

| To change                                   | Edit                                                                    |
| ------------------------------------------- | ----------------------------------------------------------------------- |
| Bio, role, degrees, research text, fun fact | `_pages/about.md`                                                       |
| The talk on the home page                   | `talk:` in `_pages/about.md`, and the news item that has `embed`        |
| Publications and presentations              | `_bibliography/papers.bib` (`selected = {true}` shows one on the home page) |
| Experience and its logos                    | `_data/experience.yml`                                                  |
| News                                        | one file per item in `_news/`                                           |
| Hobbies                                     | `_pages/hobbies.md`                                                     |
| Email and profile links                     | `_data/socials.yml`                                                     |
| Co-author links                             | `_data/coauthors.yml`                                                   |
| Navigation, site title and description      | `_config.yml`                                                           |
| CV                                          | replace `assets/pdf/Carlos_Leyva_CV.pdf`                                |
| Colours, type, layout                       | `assets/css/site.css` (colours and fonts are the variables at the top)  |
| The repositories on the home page           | `_data/repos.yml`                                                       |
| The experiment on the home page             | `_includes/figure-ambiguity.html`, `_includes/scene.html` (the two pictures), `assets/js/site.js` |
| Icons                                       | `_includes/icon.html`                                                   |
| The site mark                               | `_includes/mark.html`                                                   |
| The word at the foot of every page          | `nickname` in `_config.yml` (drawn by `assets/js/site.js`)              |

Photos and logos: put the original in `_src/img/`, add a line to `bin/build-images.sh` and run it. It writes the
web-sized copies to `assets/img/`. The share card (`assets/img/og.png`) is made by the same script from `_src/og.html`.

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

The citation script (`bin/update_scholar_citations.py`), its workflow and `_plugins/hide-custom-bibtex.rb` come from
[al-folio](https://github.com/alshedivat/al-folio), under the MIT license in `LICENSE`. Text is set in Schibsted
Grotesk, with Newsreader for example sentences (italic) and for questions (upright), both served by Google Fonts. The logos and the profile icons
belong to their organisations.
