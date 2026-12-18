# zzzzzyh111.github.io

Personal academic homepage of Yuhang Zhang (章雨航), served by GitHub Pages at <https://yuhangzhang.com/>.

Plain HTML + CSS + a little JavaScript. No build step, no Jekyll (`.nojekyll` is present).

## Structure

```
index.html            # all page content lives here
assets/css/style.css  # design tokens (:root), light/dark themes, layout
assets/js/bg.js       # 3DGS-style point-field background (canvas, no libraries)
assets/js/globe.js    # interactive visitor globe using the existing map's markers
assets/js/main.js     # theme, navigation, research filters, video previews, scroll reveal, star counts
assets/css/fonts.css  # self-hosted Inter + Source Serif 4 (no Google Fonts request)
assets/fonts/         # the two variable woff2 files
assets/img/yuhang.jpg # portrait
assets/img/logo/      # school logos
assets/figs/          # one framework figure per paper (WebP, 960px wide)
assets/videos/        # short, muted publication previews, requested on interaction
raw/                  # originals handed over (gitignored, never published)
```

## Editing

- **Add a publication**: copy one `<li class="pub">…</li>` block in `index.html`, edit title / authors / links,
  and point the `<img>` at a new file in `assets/figs/`. Set its space-separated `data-topics` from the
  `data-topic` values in Research Interests. Paper counts and filter links update automatically.
  Add `data-repo="owner/name"` on a Code link to show live stars.
- **Preview a video**: keep the framework picture as the default. Copy a `.pub__preview` block
  for a published clip, then set the video `data-src`, description, duration and view label.
  Use `data-onboard` only when the clip switches to the onboard view, in seconds.
  Use the linked `.pub__figure` pattern for papers without a matching public demo.
  CAPO intentionally keeps its diagram because the earlier video covers a different version.
- **GaussFly**: the [project repository](https://github.com/zzzzzyh111/GaussFly_Web) publishes
  `/GaussFly_Web/` independently from its own `gh-pages` branch.
- **Make a thumbnail**: crop the paper's framework figure, then save it about 960px wide as WebP at quality 86.
- **Add news**: add one `<li>` at the top of `<ul class="news">`. Only the latest three show until the reader expands the list.
- **Visitor map**: keep the single MapMyVisitors widget in `#visitorMap` and its
  [statistics link](https://mapmyvisitors.com/web/1c8eq). The globe reads the locations and
  counts from the widget after it renders. No visitor data is checked into the repository.
  The Globe / Map buttons switch views without reloading the widget. If a browser blocks
  the widget, the globe has no markers and the statistics link remains available.
  Land dots are sampled from the public-domain [Natural Earth land polygons](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/).
- **Change colours / background**: edit the tokens at the top of `assets/css/style.css`; the background is the `.bg` layer.

## Preview sources

All seven excerpts are silent, 8 seconds long and loaded on interaction. The first five
show the external camera for 4 seconds, then enlarge the onboard inset from the same
published sequence for the remaining 4 seconds.

| Paper | Public source | Start |
| --- | --- | --- |
| Skytopia | [Image-goal flight](https://www.youtube.com/watch?v=BmQbPDmQ3so&t=179s) | 2:59 |
| GaussFly | [Real-world experiment](https://www.youtube.com/watch?v=nwZlAvrCiY8&t=118s) | 1:58 |
| OMC-RL | [Real-world experiment](https://www.youtube.com/watch?v=ONfZWzk2eJY&t=171s) | 2:51 |
| VLFly | [Language-guided flight](https://www.youtube.com/watch?v=De2RkUzldBg&t=152s) | 2:32 |
| CL4Nav | [Obstacle avoidance](https://www.youtube.com/watch?v=cN0cI4My22E&t=86s) | 1:26 |
| NPE-DRL | [Real flight, external camera](https://github.com/zzzzzyh111/NonExpert-Guided-Visual-UAV-Navigation-Gazebo/blob/HEAD/Assets/demo.gif) | 0:00 |
| AIAA 2023 | [Gazebo simulation](https://github.com/zzzzzyh111/gazebo_uav_RL/blob/HEAD/Record/Image/Trajectory.gif) | 0:00 |

## Cache

`index.html` links the stylesheet and scripts with a `?v=<date>` suffix. **Bump that suffix whenever you edit
`style.css`, `fonts.css`, `bg.js`, `globe.js` or `main.js`**, otherwise a visitor's browser can pair new HTML with an old
cached stylesheet and the layout breaks. When replacing an image that is already live, rename the file instead
of overwriting it, for the same reason.

## Preview locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Pushing to `main` deploys automatically.
