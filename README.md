# vj.ms

Vinit's homepage. Plain HTML, CSS and JavaScript with no build step: GitHub Pages serves `main` as it is.

Run it with `python3 -m http.server`, then open http://localhost:8000.

- `index.html`: all of the copy, projects, milestones, photos and links.
- `style.css`: layout and colour.
- `js/main.js`: GSAP motion, project filters, the photo picker, and where the diamond sits.
- `js/gem.js`: the three.js diamond. Each facet is one plane, so moving a plane cuts a facet.
- `js/press.js`: the p5 halftone that prints the coverage photos. Loaded only when the section is near.
- `vendor/`: gsap 3.15.1, p5 1.11.13, and three 0.188.0 bundled down to the classes `gem.js` imports. Using another three class there means re-exporting it with esbuild.

`contact.vcf` is a contact card served at a fixed address. Leave it in place.
