# Artory X

A fully static portfolio website for Artory X. Built with plain HTML, CSS, JavaScript, local artwork, and editorial photography. There is no framework, build step, package installation, database, or backend.

The company content covers website development and custom software development, including AI and machine learning projects such as AI assistants, predictive analytics, and workflow automation. The header and footer use the existing `logo/artorylogo.png` brand asset.

## Preview

Open `index.html` directly in a browser, or serve this directory with any static server. For example:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Files

- `index.html` — content, navigation, work, services, process, testimonials, FAQ, and contact links.
- `styles.css` — responsive layouts, light and dark themes, and CSS visual effects.
- `theme-init.js` — applies the saved or system theme before the stylesheet loads.
- `script.js` — theme controls, mobile navigation, scroll effects, and client-side interactions.
- `assets/sculpture.svg` — local hero artwork.

Editorial photos load directly from the Unsplash image CDN with responsive sizes and lazy loading. They illustrate collaboration and a workspace; they are not presented as photographs of the Artory X team or office. To use your own photos, replace those image URLs and their `srcset` values in `index.html` with local asset paths.

The theme follows the visitor’s system preference until they select a theme. Their choice is saved in browser storage when available. Continuous effects can be paused, and animations respect the reduced-motion setting. Navigation, project links, contact links, FAQ answers, and testimonials remain available without JavaScript.

Scroll effects include layered hero parallax, photo panning, a perspective reveal for the project showcase, service preview movement, and a progress line beside the development steps. The browser keeps control of scrolling. Motion is lighter on small and touch screens, pauses with the motion control or a hidden tab, and turns off for reduced-motion preferences. All effects run in the browser without dependencies or a build step.

The design uses a split hero with an enclosed artwork panel, a sage and forest palette, serif accents, consistent card borders, and a translucent navigation bar. Mobile layouts stack the hero and services, with comfortable reading text, touch targets, and safe-area spacing. The artwork, floating labels, and project preview move gently at different scroll speeds, with a static fallback when motion is paused or reduced.

## Deploy

Upload the files as-is to GitHub Pages, Cloudflare Pages, Netlify, or any static web host. No build command is needed. Keep `CNAME` when using the existing custom domain.

Contact actions open WhatsApp, email, or the phone app. They do not submit to a server or require a form service.
