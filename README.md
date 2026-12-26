# vj.ms

Vinit's homepage. Plain HTML, CSS and JavaScript with no build step: GitHub Pages serves the default branch as it is.

Run it with `python3 -m http.server`, then open http://localhost:8000.

- `index.html`: all of the copy, projects, milestones, photos and links.
- `style.css`: layout and colour. Every section is a `.slide` on one hairline grid of three columns and three rows, and the page uses four text sizes, set at the top.
- `js/main.js`: GSAP motion, and wiring for everything below.
- `js/tour.js`: one scroll, one slide. A dot grows out of one slide and shrinks into the next, on screens that fit whole slides. Smaller screens scroll normally.
- `js/reel.js`: the endless projects reel. To add a project, copy a `.tile` in `index.html`; the loop adjusts itself.
- `js/fan.js`: the coverage photos. To add one, copy a `.card` in `index.html`.
- `vendor/`: gsap 3.15.1.

`contact.vcf` is a contact card served at a fixed address. Leave it in place.
