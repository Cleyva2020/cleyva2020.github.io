# cleyva2020.github.io

Source of [cleyva2020.github.io](https://cleyva2020.github.io), the personal site of Carlos A. Leyva-Capote. It is a
small [Jekyll](https://jekyllrb.com) site with its own layouts and one stylesheet.

## Where things are

| To change                                   | Edit                                                                    |
| ------------------------------------------- | ----------------------------------------------------------------------- |
| Bio, role, degrees, research text, fun fact | `_pages/about.md`                                                       |
| Publications and presentations              | `_bibliography/papers.bib` (`selected = {true}` shows one on the home page) |
| Experience                                  | `_data/experience.yml`                                                  |
| News                                        | one file per item in `_news/`                                           |
| Hobbies                                     | `_pages/hobbies.md`                                                     |
| Email and profile links                     | `_data/socials.yml`                                                     |
| Co-author links                             | `_data/coauthors.yml`                                                   |
| Navigation, site title and description      | `_config.yml`                                                           |
| CV                                          | replace `assets/pdf/Carlos_Leyva_CV.pdf`                                |
| Colours, type, layout                       | `assets/css/site.css` (colours and fonts are the variables at the top)  |
| The figure on the home page                 | `_includes/figure-ambiguity.html` and `assets/js/site.js`               |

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

## Credits

The citation script (`bin/update_scholar_citations.py`), its workflow and `_plugins/hide-custom-bibtex.rb` come from
[al-folio](https://github.com/alshedivat/al-folio), under the MIT license in `LICENSE`. Text is set in Newsreader and
Schibsted Grotesk, served by Google Fonts.
