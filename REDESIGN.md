# Website Redesign & Maintenance Guide

Muhammad Rehan | December 2026  
Redesign by Frejya Lindh-Hernandez

## Contents

1. [Overview](#1-overview)
2. [Quick reference](#2-quick-reference)
3. [Design system](#3-design-system)
4. [Page architecture](#4-page-architecture)
5. [Custom functionality](#5-custom-functionality)
6. [Local development](#6-local-development)
7. [Deployment](#7-deployment)
8. [Testing and known limitations](#8-testing-and-known-limitations)
9. [Future development](#9-future-development)
10. [Working with AI coding assistants](#10-working-with-ai-coding-assistants)

## 1. Overview

The December 2026 redesign introduces a consistent academic visual identity across five primary pages:

- About
- Publications
- Presentations
- CV
- Teaching

The design draws on European academic modernism, with restrained typography, structured layouts, generous whitespace and a muted color palette.

The existing Quarto architecture, YAML-based content management, academic resources and GitHub Pages deployment workflow have been retained.

No new production framework or JavaScript package dependencies were introduced.

## 2. Quick reference

### Updating content

| Task | File |
|---|---|
| Biography and research interests | `index.qmd` |
| Profile photograph | `assets/img/prof_pic.jpg` |
| Publications | `_data/publications.yml` |
| Presentations | `_data/presentations.yml` |
| CV content | `_data/cv.yml` |
| Downloadable CV | `assets/pdf/cv.pdf` |
| Teaching content | `_data/cv.yml` |
| Navigation and site settings | `_quarto.yml` |

### Updating design

| Task | File |
|---|---|
| Global colors and typography | `theme/colors.scss` |
| Shared website styling | `styles.css` |
| About page | `theme/about.css` |
| Publications and Presentations | `theme/pub-listing.css` |
| Publication and presentation entry markup | `theme/pub-listing.ejs` |
| CV page | `theme/cv.css` |
| Teaching page | `theme/teaching.css` |
| Favicon | `_tools/make_favicon.py` |

Always edit source files rather than the generated files inside `_site/`.

## 3. Design system

### Color palette

| Color | Hex | Purpose |
|---|---|---|
| Graphite | `#202428` | Navigation and primary text |
| Ink | `#233E59` | Academic accent, links and headings |
| Dark ink | `#162C40` | Interactive states |
| Chalk | `#F4F5F3` | Neutral surfaces |
| Paper | `#F7F7F4` | Page background |
| Steel | `#737B82` | Secondary details |
| Border | `#DADDDC` | Rules and separators |
| White | `#FFFFFF` | Contrast and navigation highlights |

### Typography

- IBM Plex Sans: primary text and headings.
- IBM Plex Mono: dates, labels, section numbers and academic metadata.
- Noto Sans: secondary sans-serif fallback.

### Visual principles

- Large, confident page headings.
- Restrained use of color.
- Thin horizontal rules and subtle borders.
- Minimal corner rounding.
- Clear distinction between primary content and metadata.
- Consistent hover and keyboard-focus states.
- Responsive layouts without unnecessary decoration.

The CV page is a useful visual reference when designing additional academic pages.

## 4. Page architecture

### About

**Source:** `index.qmd`

**Styling:** `theme/about.css`

The About page uses Quarto's Trestles template with a customized responsive profile layout, portrait treatment, professional links and research sections.

The original portrait file is preserved. Its visual treatment is applied through CSS.

### Publications and Presentations

**Sources:**

- `publications/index.qmd`
- `presentations/index.qmd`
- `_data/publications.yml`
- `_data/presentations.yml`

**Shared presentation layer:**

- `theme/pub-listing.css`
- `theme/pub-listing.ejs`

Both pages share a consistent citation layout, academic metadata, category filtering and PDF button styling.

Changes to the shared listing template may affect both pages.

### CV

**Content source:** `_data/cv.yml`

**Related files:**

- `_tools/build_pages.py`
- `cv/_metadata.yml`
- `theme/cv.css`
- `theme/cv-navigation.html`
- `theme/cv-navigation.js`

The CV includes numbered sections, structured entries, desktop section navigation, a mobile section index and a downloadable PDF.

The HTML CV and downloadable PDF are separate resources. Update both when necessary.

### Teaching

**Content source:** `_data/cv.yml`

**Related files:**

- `_tools/build_pages.py`
- `teaching/index.qmd`
- `theme/teaching.css`

The Teaching page uses structured academic entries consistent with the CV.

### Other academic resources

The existing alignment tools, tutorials and phylogenetics resources remain in the repository. They were outside the primary redesign scope.

## 5. Custom functionality

### Mobile category filtering

Files:

- `theme/mobile-category-filter.html`
- `theme/mobile-category-filter.js`

Provides a compact mobile category selector for Publications and Presentations while retaining Quarto's underlying listing functionality.

After changing categories or listing markup, test both desktop and mobile filtering.

### CV section navigation

Files:

- `theme/cv-navigation.html`
- `theme/cv-navigation.js`
- `theme/cv.css`

Provides a mobile section index and section navigation behavior.

After changing CV headings or section IDs, verify that navigation links still scroll to the correct sections.

### Acoustic illustration

Files:

- `assets/img/acoustic-signature.webp`
- `theme/about-acoustic.html`
- `theme/about.css`

The About page includes an artistic interpretation of a speech waveform and spectrogram.

The illustration is decorative and does not represent measured speech or published research data.

The image is an optimized, transparent WebP measuring 1200 × 400 pixels and approximately 160 KiB.

A small JavaScript routine inserts the semantic figure into the About page. If JavaScript is unavailable, the illustration is omitted without affecting the academic content.

### About page CV link correction

File: `_tools/fix_about_links.py`

Quarto generates a root-relative CV link in the About template. This can break when the website is hosted within a repository subdirectory.

The post-render script corrects the generated link to a relative path so it works on both the production website and repository-based previews.

The script is registered in `_quarto.yml`.

### Search

The native Quarto search system is retained.

The shared publication listing template was adjusted to prevent escaped category markup from appearing in search results.

When modifying listing markup, test search results as well as category filtering.

## 6. Local development

### Requirements

The existing deployment environment uses:

- Quarto 1.11.9
- Python 3.13
- PyYAML

These versions reflect the deployment workflow at the time of the redesign.

### Build the website

From the repository root:

```bash
quarto render
```

The configured pre-render scripts generate the relevant academic pages and favicon.

The post-render script corrects the About page CV link.

Generated website files are written to `_site/`.

### Preview the website

```bash
quarto preview
```

Alternatively, to preview the exact generated static files:

```bash
quarto render
python -m http.server 4600 --directory _site
```

Open `http://localhost:4600`, or forward port 4600 when using GitHub Codespaces.

Stop the server with `Ctrl+C`.

Render again after making source changes.

### Recommended development workflow

1. Create a working branch.
2. Edit the appropriate source files.
3. Run `quarto render`.
4. Review the generated website.
5. Test desktop and mobile layouts.
6. Review Git changes.
7. Commit and push.

Useful Git commands:

```bash
git status --short
git diff --stat
git diff --check
```

## 7. Deployment

### Production website

https://rehan-muh.github.io/

### Redesign preview

https://frejya-dev.github.io/rehan-muh.github.io/

The preview is hosted separately from the production website.

### GitHub Actions

The existing deployment workflow is located at:

`.github/workflows/deploy.yml`

The workflow installs the required build environment, renders the Quarto website and publishes `_site/` to GitHub Pages.

Production deployment is triggered by pushes to `main`. The workflow also supports manual execution through GitHub Actions.

For the redesign preview, the workflow is manually executed from the `redesign` branch in the fork.

### Before merging

- Review the pull request.
- Check for upstream content changes.
- Confirm the build succeeds.
- Merge into the production repository's `main` branch.
- Verify the GitHub Actions deployment.
- Review the live website.

GitHub Pages may temporarily serve cached assets following deployment.

## 8. Testing and known limitations

### Lighthouse results

Mobile Lighthouse testing, December 22, 2026:

| Page | Performance | Accessibility | Best practices | SEO |
|---|---:|---:|---:|---:|
| About | 95 | 100 | 100 | 100 |
| Publications | 70 | 100 | 100 | 100 |
| Presentations | 71 | 100 | 100 | 100 |
| CV | 74 | 100 | 100 | 100 |
| Teaching | 96 | 100 | 100 | 100 |

Scores may vary between runs.

Automated accessibility scores do not establish full WCAG compliance.

### Validation performed

- Desktop and mobile visual review of all five redesigned pages.
- Physical iPhone review.
- Publication and presentation category filtering.
- CV section navigation.
- Search result markup.
- Portrait alternative text and GitHub icon labels.
- Acoustic illustration loading and alternative text.
- About page CV link correction.
- Successful full-site Quarto rendering.
- Automated local reference checks.

The local reference audit checked 77 references with no missing local destinations.

### Known limitations

**Quarto render warnings**

Publications and Presentations may produce nonfatal fenced-div warnings during rendering. The generated listing structures were checked and contained the expected entries without unintended nesting.

These warnings have been retained for future investigation rather than restructuring the existing content-generation system.

**Framework performance**

Lighthouse identifies render-blocking resources, MathJax, Bootstrap assets and unused framework code.

A pre-redesign performance baseline was not established. Remaining performance issues cannot therefore be attributed exclusively to either the original implementation or the redesign.

Framework-level optimization was outside the redesign scope.

**Shared stylesheets**

About, CV and Teaching stylesheets are loaded globally. This introduces a small additional transfer overhead but avoids unnecessary configuration complexity. The styles are scoped to their intended page structures.

**GitHub Pages caching**

Cache lifetimes are controlled by the hosting platform. Updated assets may take time to propagate after deployment.

**GitHub Actions**

The deployment workflow may report deprecation warnings for actions using Node.js 20. Deployment was successful during redesign testing. Workflow dependency upgrades remain a separate maintenance task.

## 9. Future development

### Scientific and interactive visualizations

The website can be extended to present published research findings through scientific graphics and interactive visualizations.

Potential additions include:

- Acoustic waveforms and spectrograms.
- Phonetic alignment visualizations.
- Cross-linguistic comparisons.
- Geographic distributions of linguistic features.
- Phylogenetic trees.
- Interactive research figures.

Future visualizations should use documented research data, appropriate attribution and clear explanations of methods and findings.

The existing academic resources provide potential starting points.

New research visualizations should complement the restrained visual identity and remain accessible on mobile devices.

## 10. Working with AI coding assistants

This guide can be supplied to Claude, ChatGPT or another coding assistant as project context.

For best results, also provide the current repository files relevant to the requested change.

### Suggested project instructions

> This is Muhammad Rehan's academic website, built with Quarto and deployed through GitHub Pages.
>
> Use REDESIGN.md as the architectural and design reference. Inspect the current repository before proposing changes, since files may have evolved since this document was written.
>
> Preserve the existing Quarto architecture, YAML content sources, academic resources, visual identity and deployment workflow.
>
> Edit source files rather than generated files inside `_site/`.
>
> Identify the smallest appropriate change. Avoid introducing new dependencies or restructuring unrelated functionality.
>
> Maintain responsive layouts, accessible markup, keyboard navigation and existing academic functionality.
>
> Explain which files need to change, why the changes are necessary and how to test them.
>
> Do not merge or deploy changes without explicit approval.

---

Last updated: December 22, 2026.