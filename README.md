# Saravanan M. Portfolio

Personal portfolio website for Saravanan M., a React.js developer from Salem, Tamil Nadu.

A dark, technical design with hairline frames and corner marks, a rotating stack diagram, a five-step timeline and an animated hero background.

## Tech stack

| Layer | What is used |
| --- | --- |
| Markup | HTML5, semantic sections, no templating |
| Styling | CSS3 with custom properties (dark theme by default, light theme through `prefers-color-scheme`), Grid, Flexbox, container query units, `color-mix()` |
| Behavior | Vanilla JavaScript (mobile menu, copy-to-clipboard buttons) |
| Hero animation | WebGL2 fragment shader in `js/hero-bg.js`: domain-warped noise bends thousands of fine strands into flowing, dune-like ridges (rust on dark brown), and the pointer gently pushes the strands. It pauses when off screen, shows a still frame for visitors who prefer reduced motion, and falls back to a CSS gradient where WebGL2 is unavailable |
| Fonts | Google Fonts: Bricolage Grotesque, Hanken Grotesk, JetBrains Mono |
| Hosting | Static files. A GitHub Actions workflow deploys to GitHub Pages |

There is no build step and no dependencies to install.

## Project structure

```
.
├── index.html              # page markup
├── css/styles.css          # all styles and theme tokens
├── js/
│   ├── main.js             # mobile menu and copy buttons
│   └── hero-bg.js          # hero background animation
├── assets/photo.jpg        # portrait
└── .github/workflows/deploy.yml
```

## Run locally

Open `index.html` in a browser, or serve the folder so the page behaves like production:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Deploy to GitHub Pages

1. Push this folder to a GitHub repository (the default branch should be `main`).
2. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Every push to `main` now publishes the site. The workflow lives in `.github/workflows/deploy.yml`.

Any other static host (Netlify, Vercel, Cloudflare Pages) also works. Point it at the repository root with no build command.

## Customize

- **Colors and fonts:** edit the variables at the top of `css/styles.css`.
- **Content:** all text is in `index.html`.
- **Hero animation:** change `SPEED` in `js/hero-bg.js` to make the flow faster or slower. Strand density is the second argument of the two `strands(...)` calls in the shader (`110.0` and `240.0`), and the colors are the `dark`, `rust` and `hot` vectors. The hero keeps its dark palette in both the light and dark page themes, set in `.hero` in `css/styles.css`.
- **Projects:** each card in `index.html` has its screenshot in `assets/` plus a live demo link and a GitHub link. To add a project, copy one `<article class="frame proj">` block.
- **Resume:** the Download resume buttons point to a Google Drive file. Search `index.html` for `drive.google.com` to change it.

## Credits

Technology icons come from [Simple Icons](https://simpleicons.org/) (CC0). The logos are trademarks of their respective owners and appear here only to name the tools used.
