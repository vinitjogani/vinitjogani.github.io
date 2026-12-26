# vj.ms

Vinit's homepage. Plain HTML, CSS and JavaScript with no build step: GitHub Pages serves `main` as it is.

Run it with `python3 -m http.server`, then open http://localhost:8000.

- `index.html`: all of the copy, projects, milestones, photos and links.
- `style.css`: layout and colour. Every section is a `.slide` on one four-column grid, and the page uses four text sizes, set at the top.
- `js/main.js`: GSAP motion, the photo picker, and wiring for everything below.
- `js/house.js`: the three.js toy house in the hero. Each room is a section; click one to go there.
- `js/reel.js`: the endless projects reel. To add a project, copy a `.tile` in `index.html`; the loop adjusts itself.
- `js/press.js`: the p5 halftone that prints the coverage photos. Loaded only when the section is near.
- `vendor/`: gsap 3.15.1, p5 1.11.13, and three 0.188.0 bundled down to the classes `house.js` imports. Using another three class there means re-exporting it with esbuild.

`contact.vcf` is a contact card served at a fixed address. Leave it in place.
