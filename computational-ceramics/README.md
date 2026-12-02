# Computational Ceramics

Ceramoscope and Moldware are linked browser tools for designing ceramic vessels and planning slip-casting molds. This source snapshot runs as a static website. The HTML, CSS, JavaScript, fonts and rendering libraries are included.

## Run locally

Unzip the archive and open a terminal in the `computational-ceramics` folder. With Python 3 installed, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [Ceramoscope](http://127.0.0.1:8000/) or [Moldware](http://127.0.0.1:8000/moldware.html) in a browser with WebGL enabled. Use **Open in Moldware** to transfer a vessel between the two workspaces on the same origin. Use the Project menu to save a design for transfer to another browser or computer.

## Edit a petal form

In Ceramoscope, choose **Form → Profile → Symmetry → Repeating petal**. Use the **− / +** buttons beside **Petal count**, or enter a number from 2 to 24. The slice angle updates automatically. **Section**, **Wire** and **Clay** appear under the drawing. In the 3D views, drag the background to orbit or drag an anchor to edit the selected station.

## Add to GitHub

Copy the contents of the extracted folder into your repository root and commit them. Keep the `vendor/` directory with the application files. If the repository already has a README, merge the instructions you want to keep. To serve the app with GitHub Pages, select your branch and **/ (root)** in the repository's Pages settings. The entry point is `index.html`.

## Source layout

- `index.html` contains Ceramoscope's main geometry, patterns and exporters.
- `studio.js`, `drafting.js` and their styles organize the workspaces and drawing tools.
- `form-sections.js`, `section-editor.js` and `petal-clay.js` handle angular profiles and their editing views.
- `base-section.js` describes the recessed underside shared by the two tools.
- `moldware.html`, `moldware.css` and `mold-projection.js` implement mold design, views and fabrication planning.
- `START-HERE.txt` describes the studio controls. Third-party assets and their notices are in `vendor/`.
