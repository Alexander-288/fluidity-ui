# Fluidity UI

Liquid interface components: buttons, fields, sliders, menus, drag and drop, editor controls and more, which pour, stretch and merge instead of snapping. No dependencies, no build step.

Live component preview: https://alexander-288.github.io/fluidity-ui/

## Use it

Copy the four files into your project and include them:

```html
<link rel="stylesheet" href="liquid.css">
<link rel="stylesheet" href="fluidity.css">
<script src="liquid.js"></script>
<script src="fluidity.js"></script>
```

Everything with an `fl-` class sets itself up on load. Call `Fluidity.init(element)` for markup you add later. The preview page shows every component with its markup and options.

## Run the preview locally

Any static server works, for example:

```
python -m http.server 5173
```

Then open http://localhost:5173.

## Files

- `liquid.css`, `liquid.js`: the shared liquid engine
- `fluidity.css`, `fluidity.js`: the component library
- `index.html`, `docs.css`: the component preview page
- `experiments/`: early prototypes (skeleton page, docks)

## License

MIT, see `LICENSE`.
