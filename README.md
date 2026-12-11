# rehan-muh.github.io

This repository is the source of <https://rehan-muh.github.io>. The site is a [Quarto](https://quarto.org) website. Its listing template and layout come from Gang He's [quarto-academic-website-template](https://github.com/drganghe/quarto-academic-website-template), which is under the MIT licence (`theme/LICENSE`).

## Where each page is edited

| Page | Edit this file |
|---|---|
| Home (bio, interests, office, links) | `index.qmd` |
| Publications | `_data/publications.yml` |
| Presentations, Teaching, CV | `_data/cv.yml` |
| CV as a PDF | `assets/pdf/cv.pdf` |
| Slides of a talk | a PDF in `assets/files/presentations/`, named in the talk's `download` field in `_data/cv.yml` |
| Navigation bar, footer, site title | `_quarto.yml` |
| Colours and sizes | `styles.css` |
| Alignment viewers | `_viewer.html`, `viewer.js` and `data/` in each viewer's folder |

`_data/presentations.yml`, `teaching/index.qmd` and `cv/index.qmd` are written by `_tools/build_pages.py` from `_data/cv.yml` before every render. The same script writes `_recent.md`, the recent publications and presentations on the home page, from the top of `_data/publications.yml` and of the talks in `_data/cv.yml`. Changes made directly in those four files are overwritten.

The folders `tutorials/`, `linguistic_phylogenetics/`, `biological_phylogenetics/` and `phonetic_alignments/` are finished HTML. Quarto copies them to the site unchanged.

## Preview

Install Quarto 1.11 or later and PyYAML (`pip install pyyaml`), then run this in the repository folder.

```
quarto preview
```

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`. The workflow renders the site and publishes it to the `gh-pages` branch, which GitHub Pages serves.
