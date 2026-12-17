# 96

Personal portfolio: backend, cloud and security. It's a single static page with a hand-written Three.js particle engine. No frameworks and no build step.

## What's inside

- **One cloud, five bodies.** About 13,000 particles hold five shapes at once: the 96 mark, a planet, a spiral galaxy, a network of the tool stack, and a double helix. A custom vertex shader blends between them as you scroll, and simplex-noise turbulence shakes them apart mid-morph.
- **The 96 mark.** One glyph drawn twice. Turn it 180° and it still reads *96*. Click the logo to flip the 3D one.
- **Data on the wire.** In the stack section, particles flow along the edges between tools like packets. Hover a tool to light up its star.
- **A real (tiny) shell.** Try `help`, `morph helix`, `theme aurora`, `warp`, `neofetch` or `sudo hire-me`. It has tab completion and history.
- **Three palettes.** *Nebula* (default) is lifted from the original 96 logo: violet smoke into teal with a blush highlight, tuned for contrast on a near-black sky. *Starlight* and *Aurora* are alternatives. The whole 3D scene re-tints live.
- **Warp drive.** The starfield moves with your scroll speed. Run `warp` or enter the Konami code for hyperspace.
- Respects `prefers-reduced-motion`, falls back gracefully without WebGL, and works on mobile.

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploy

Any static host works (GitHub Pages, Netlify, Vercel, Cloudflare Pages). Serve the repository root.

## Structure

```
index.html      markup + content
css/style.css   design system, themes, layout
js/scene.js     Three.js particle engine (shaders, shapes, starfield)
js/main.js      scroll choreography, theme switcher, terminal, easter eggs
favicon.svg     the 96 mark
img/og.png      social preview
```
