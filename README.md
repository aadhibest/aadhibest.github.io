# aadhibest.github.io

A portfolio that is also a small pixel town. It opens as an ordinary page with a side bar. Switch on **Game mode** and the town fills the window: you walk around with your own character, a robot follows you, and every building leads to a section.

**Live:** https://aadhibest.github.io

- Four seasons and day or night, by the visitor's own date and clock or by button, the same on all pages
- Sun and moon move across the bay, shadows and reflections follow, and the lighthouse beam turns at night
- The ordinary page has the town behind it too, in the same season and time
- Autumn covers the ground in leaves, with heaps that scatter when you run through them
- On autumn nights there are jack-o'-lanterns, skeletons, a shy ghost and a black cat
- People and animals with their own places, swimming and diving, ice skating on the frozen sea in winter, surfing, dolphins, Santa's sleigh on winter nights in December
- Plain HTML, CSS and JavaScript. No framework, no tracking, no external requests

In game mode, move with the arrow keys or WASD, or click where you want to go. Press Enter or Space to talk to whoever is next to you. Walk into a door (or tap its sign) and choose Yes to go inside; Back to town or Escape brings you out again. At the water, choose with left and right and confirm with Enter, or just walk away. Say yes and you can swim anywhere on the open sea, or skate on it in winter. On phones and tablets there is a touch pad for walking and a Talk button; Whole town shows the map.

## Make your own

1. Fork this repository.
2. Replace the content of `personal/` with yours (see below).
3. Run `python build.py`. You only need Python 3, nothing to install. `python build.py --serve` also opens a preview.
4. Commit, push, then open *Settings > Pages* and choose *Deploy from a branch*, `main`, `/ (root)`.

## Folders

| Folder | What is in it | Change it? |
|---|---|---|
| `personal/profile.json` | Name, intro, about, languages, skill badges, work and education (the Experience & Education section), papers, links | yes |
| `personal/projects.json` | All project pages | yes |
| `personal/character/` | Walking, swimming and head sprites, robot | yes |
| `personal/photos/` | Waving figure on the front of the About me card | yes |
| `personal/projects/` | Project animations, pictures and videos | yes |
| `template/engine/` | Town, page engine, styles | only if you want to |
| `template/sprites/` | People, animals, Christmas, Halloween, icons | works for everybody |
| `template/world/` | Town pictures for every season and time, walking map | works for everybody |
| `template/fonts/` | Pixelify Sans, Jersey 15, Figtree (SIL Open Font License) | works for everybody |
| `index.html`, `projects/` | Written by `build.py` | no, they get overwritten |

Files are found by name. If you put a file with the same name in `personal/`, it is used instead of the one in `template/`.

## Project animations

Each project in `personal/projects.json` has an `animation`, in one of two forms. Frames are 640 x 400 px.

| Form | Fields | Use it for |
|---|---|---|
| Strip | `file` (all frames side by side), `frames`, `seconds` | short loops |
| Animated picture | `file` (animated WebP or GIF that loops), `still` (one frame, shown when reduced motion is on) | long loops; a phone only holds a few frames in memory |

With [Pillow](https://pypi.org/project/pillow/), lossless WebP keeps pixel art sharp: `frames[0].save('art.webp', save_all=True, append_images=frames[1:], duration=120, loop=0, lossless=True, method=6)`.

## Sprite sheets of your character

Transparent WebP or PNG (if you use PNG, rename the files in `template/world/town.json`).

**`hero_spring`, `hero_summer`, `hero_autumn`, `hero_winter`**: 4 columns, 6 rows, cells of 64 x 70 px, feet at y = 66.

| Row | Frames |
|---|---|
| 1 | walking towards the viewer |
| 2 | walking away |
| 3 | walking right |
| 4 | walking left |
| 5 | standing, breathing, wave low, wave high |
| 6 | thumbs up, cheering, high five, looking at the watch |

**`swim_spring`, `swim_summer`, `swim_autumn`**: cells of 80 x 72 px, water line at y = 44.

| Row | Frames |
|---|---|
| 1 | front crawl seen from the side (8) |
| 2 | swimming towards the viewer (4) |
| 3 | swimming away (4) |
| 4 | treading water and talking (4) |
| 5 to 7 | dive seen from the side, the front and the back (4 each) |

**`swim_winter`**: ice skating on the frozen sea, cells of 80 x 72 px, feet at y = 66. Rows of 4: right, towards the viewer, away, then standing, standing side on, spin, wobble.

**`robot`, `robot_winter`**: 4 columns, 5 rows, cells of 42 x 46 px. Rows: front, back, right, left, waving.

**`head_*`**: 52 x 52 px, shown in the menu.

### Prompt for an image generator

Attach a picture of yourself and one of the people sheets from `template/sprites/people/`.

```text
Image 1 is my character. Image 2 is only the art style. Turn the person from image 1 into a small
game sprite sheet in the style of image 2: same small chibi proportions, same pixel size, same dark
outline, same height as the adults in image 2.
Layout: 6 rows and 4 columns, one full body per cell, same size in every cell, feet on the same line.
Row 1: walking towards the viewer. Row 2: walking away. Row 3: walking right. Row 4: walking left.
Row 5: standing, breathing, waving low, waving high.
Row 6: thumbs up, cheering, high five to the right, looking at the watch.
Flat bright magenta background (#FF00FF). No grid lines, no text, no shadows, no objects.
```

Then remove the magenta and scale the figures into the cells.

## Halloween sheet

`template/sprites/halloween/spooky`: the autumn night sheet, 4 columns, 7 rows, cells of 112 x 104 px. Rows: jack-o'-lanterns, skeleton standing, skeleton waving, skeleton sitting, ghost, black cat, skeleton hand coming out of the leaves.

## License

Code and everything in `template/`: MIT, see [LICENSE](LICENSE). Fonts: SIL Open Font License.
Everything in `personal/` (my texts, photos, character and project pictures) belongs to me. Please replace it in your copy.

## Author

Built by [Aadhithya Krishnakumar](https://github.com/aadhibest).
