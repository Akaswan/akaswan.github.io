# Ariel Kaswan's portfolio

I'm a computer engineering student at the University of Michigan, and I build hardware for robots. This is the source for my site, **[akaswan.github.io](https://akaswan.github.io)**.

[![The homepage of akaswan.github.io](.github/images/home.webp)](https://akaswan.github.io)

## Projects

<table>
  <tr>
    <td width="42%"><a href="https://akaswan.github.io/encoder/"><img src=".github/images/encoder.webp" alt="Absolute encoder board"></a></td>
    <td><h3><a href="https://akaswan.github.io/encoder/">Absolute encoder board</a></h3>Measures the angle of each joint on the arm of Michigan's Mars rover. I led the project, designed the board in Altium, and soldered the first one.</td>
  </tr>
  <tr>
    <td><a href="https://akaswan.github.io/macropad/"><img src=".github/images/macropad.webp" alt="3×3 macropad"></a></td>
    <td><h3><a href="https://akaswan.github.io/macropad/">3×3 macropad</a></h3>A custom macropad with nine keys, a rotary encoder and a display. The schematic is done, and I'm designing the PCB and the case.</td>
  </tr>
  <tr>
    <td><a href="https://akaswan.github.io/mesh/"><img src=".github/images/mesh.webp" alt="Wi-Fi mesh for robots"></a></td>
    <td><h3><a href="https://akaswan.github.io/mesh/">Wi-Fi mesh for robots</a></h3>A four-router network for the DASC Lab at Michigan. I drove a cart 625 m around the building to characterize it, so we can recreate it in simulation.</td>
  </tr>
  <tr>
    <td><a href="https://akaswan.github.io/power/"><img src=".github/images/power.webp" alt="Rover power boards"></a></td>
    <td><h3><a href="https://akaswan.github.io/power/">Rover power boards</a></h3>Two 7 V buck converters for the Michigan Mars Rover team. I designed the schematic for one and built the other.</td>
  </tr>
  <tr>
    <td><a href="https://akaswan.github.io/scholr/"><img src=".github/images/scholr.webp" alt="Scholr"></a></td>
    <td><h3><a href="https://akaswan.github.io/scholr/">Scholr</a></h3>A desktop calendar I built around coursework. The page has a live demo of the app with sample data.</td>
  </tr>
</table>

## How the site works

It's plain HTML, CSS and JavaScript, with no framework or build step. The boards and the macropad are 3D models drawn with [three.js](https://threejs.org), so you can turn them and click on parts. Clicking a project on the homepage moves its picture into place on the project's page.

To run it on your computer:

```sh
git clone https://github.com/Akaswan/akaswan.github.io.git
cd akaswan.github.io
python3 -m http.server -d site
```

Then open http://localhost:8000.

| Folder | What's in it |
| --- | --- |
| `site/index.html`, `site/home.css` | The homepage |
| `site/encoder`, `macropad`, `mesh`, `power`, `scholr` | One folder per project page |
| `site/transitions` | The animations between the homepage and the projects |
| `site/assets` | 3D models, schematics and mesh data |
| `site/scholr-demo` | The Scholr app, built for the browser |
| `site/lib` | three.js |

Pushing a change in `site/` to `main` publishes it through GitHub Pages.

## Credits

[three.js](https://github.com/mrdoob/three.js) (MIT) and the [Mona Sans](https://github.com/github/mona-sans) typeface (SIL Open Font License).
