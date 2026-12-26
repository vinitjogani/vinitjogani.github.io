# vj.ms

Vinit's homepage. Plain HTML, CSS and JavaScript with no build step: GitHub Pages serves the default branch as it is.

Run it with `python3 -m http.server`, then open http://localhost:8000.

- `index.html`: all of the copy, projects, milestones, photos and links.
- `style.css`: layout and colour. Every section is a `.slide` on one four-column grid, and the page uses four text sizes, set at the top.
- `js/main.js`: GSAP motion, and wiring for everything below.
- `js/house.js`: shows the 3D house and flies the camera. Each room is a section.
- `js/tour.js`: one scroll, one room, on screens that fit whole slides. Smaller screens scroll normally.
- `js/reel.js`: the endless projects reel. To add a project, copy a `.tile` in `index.html`; the loop adjusts itself.
- `js/fan.js`: the coverage photos. To add one, copy a `.card` in `index.html`.
- `house/`: the finished house: one gzipped GLB and five pictures that already hold its light.
- `model/`: how the house is made, in Blender. Only needed to change it; see the top of `model/house.py`.
- `vendor/`: gsap 3.15.1, and three 0.188.0 bundled down to the classes `house.js` imports. Using another three class there means re-exporting it with esbuild.

`contact.vcf` is a contact card served at a fixed address. Leave it in place.
