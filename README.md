# glitchroom

A personal glitch-art darkroom for controlled, parameterised damage to photographic
files at the data level - in the entropy stream for JPEG, and before demosaicing
for RAW.

This is not a photo editor and these are not filters. There is no blur, no
vintage preset, no scanline overlay. Every effect is a consequence of what the
bytes actually are and how a decoder reacts to them.

**Everything runs in the browser.** No backend, no upload, no telemetry, no
external API, no service worker. It deploys as a static site.

## Status

| Phase | Scope | State |
| --- | --- | --- |
| 1 | JPEG path - byte mutation, restart-interval transcoding, structural ops | Done |
| 2 | RAW path - LibRaw → WASM, Bayer mosaic operations | Deferred |
| 3 | Parameters - seeded PRNG, XMP, local presets, ordered pipeline | Done |

Phase 3 was pulled forward into Phase 1 on purpose: the pipeline had to be an
ordered, serialisable list from the beginning, or the JPEG UI would have needed
rewriting to accommodate it later.

The RAW path is designed for but not built. Its operations exist in the pipeline
schema and the parameter UI, and nothing in the running application can reach
them: the drop zone accepts JPEG only, so `source` is always `jpeg`. Adding the
path is a matter of the LibRaw WASM binding and the mosaic operations behind it,
not of reworking anything above.

## Running it

Requires Node 24+ and Yarn 1.22+.

```bash
yarn install
yarn dev          # http://localhost:5173
```

```bash
yarn build        # static output in build/client
yarn preview      # serve the built app on http://localhost:4173
yarn typecheck    # tsc --build
yarn lint         # Biome, including the seeded-randomness rule
yarn lint:fix     # Biome check --write
yarn test         # Vitest
yarn test:coverage
yarn e2e          # Playwright; builds are served by the configured webServer
yarn storybook    # component workshop on :6006
```

The source carries no comments. Names, types and tests are the documentation;
anything that needed a paragraph to explain is written up here instead.

Deploy `build/client` to any static host. There is nothing else to run.

## How the JPEG path works

A JPEG's compressed picture data lives after the `SOS` marker (`0xFFDA`). Two
rules govern everything in this path:

1. **Never create or break an `0xFF` sequence.** Inside the entropy stream,
   `0xFF` only legally appears as part of a stuffed `FF 00` pair or a restart
   marker. Write an `0xFF` anywhere else and the decoder stops reading and
   rejects the file - you get an error, not a glitch. `mutateBytes` therefore
   refuses to touch a byte that is `0xFF` or that follows one, and never writes
   `0xFF` as a new value.
2. **Restart markers are the main control.** They reset DC prediction, so damage
   after a marker cannot smear through the rest of the frame. Changing the
   restart interval is what turns a single corrupted byte from "the bottom two
   thirds of the picture shears sideways" into "one controlled band".

### Restart-interval transcoding, losslessly

`canvas.toBlob()` gives no control over the restart interval, and neither
`jpeg-js` nor `@jsquash/jpeg` (MozJPEG) exposes one - the former emits no `DRI`
segment at all, the latter has no such encode option. So glitchroom does the
transcode itself, at the coefficient level:

- Huffman-decode the scan into DCT coefficients, resolving DC differentials into
  absolute values.
- Re-emit those coefficients with the file's own Huffman tables and a new restart
  interval, inserting `RSTn` markers and resetting DC prediction at each one.

Nothing is dequantised and no inverse DCT runs, so this is **not** a
re-compression: no generation loss, quantisation tables and chroma subsampling
untouched. Round-tripping a file at its existing interval reproduces it byte for
byte (there is a test for exactly that).

Coefficients are preserved exactly for any input. The bit pattern is only
guaranteed identical for files this tool encoded, because another encoder may
have made different but equally legal choices about end-of-block and zero-run
symbols.

Only baseline sequential Huffman JPEGs can be transcoded. Progressive and
arithmetic-coded files are refused with an explicit message, and the rest of the
pipeline still runs on them - byte-level operations do not care about the frame
type.

### Structural operations

Reverse, duplicate and interleave move runs of bytes around, which cannot
preserve byte stuffing by construction: reversing a range turns `FF 00` into
`00 FF`. Each of these finishes with a sanitising pass that demotes any `0xFF`
which would now read as a marker down to `0xFE`. It is length-preserving, and it
keeps the damage in the picture instead of turning the file into something the
decoder throws away.

That raw behaviour remains the fallback below the 320 px reference width and
for files that cannot enter the coefficient path. At normal photographic
resolutions the same operations are lifted to quantised DCT macroregions. A
reference cell becomes a rectangle of many native blocks rather than one
8x8/16x16 block.

### Resolution-independent gestures

Every bundled preset is authored on one virtual 320 px JPEG grid. On a 320 px
file one reference cell is one native JPEG block/MCU gesture. On a 5000 px file
that cell maps to a rectangle containing many native quantised DCT blocks. The
operation is applied coherently to the rectangle, so displaying both files at
the same size produces the same glitch geometry instead of chunky rectangles in
one and hairline streaks in the other.

Mutation event counts, structural ranges and weave chunks are resolved on that
shared grid. DC and low-frequency/chroma data establish the large glitch shape;
native high-frequency coefficients remain available for detail. No raster
upscaling, alpha mask or synthetic texture is involved.

## Regions

Damage can be confined to part of the frame. A region is drawn by dragging on
the photograph, and any step can be bound to one.

This works because of where the operations already live. At photographic
resolutions every operation - including the four named `jpeg.*` - runs on
decoded DCT coefficients addressed through the 320 px reference grid, so a
rectangle on screen maps to a set of grid cells and from there to native blocks
in every component. A single region therefore covers the same part of the
picture in luma and in a 4:2:0 chroma plane without being described twice.

A region does not filter an operation after the fact. It replaces the space the
operation's positional parameters resolve in: "duplicate the run at 20% over the
run at 60%" masked to a corner would otherwise have both of its runs outside the
selection, every write would be dropped, and the step would silently do nothing.
Resolving against the admitted cells instead means a region always means "do
this work here". With no region the admitted cells are the whole grid in order,
so every recipe written before regions existed renders byte for byte as before.

Each region either confines damage to itself or protects itself from damage, and
either binds only the steps that select it or every step in the recipe. Regions
intersect rather than override, so an area protected from the whole recipe stays
protected even when individual steps carry regions of their own.

Two limits are worth knowing:

- **Regions are never saved.** They are not in the recipe, not in a preset, not
  in a shared link. A recipe describes damage that holds for any photograph; a
  region is a statement about *this* one, and carrying it into the next picture
  would put the rectangle over whatever happened to be in the same corner. They
  survive applying a preset, and they go away with the photograph.
- **The raw byte path cannot honour them.** Below the 320 px reference width the
  entropy stream is rewritten directly, where a byte offset has no fixed place
  on the page. The step still runs, and says so with a note on its card rather
  than pretending the region was applied.

## Parameters are the point

- **The pipeline is an ordered list.** Order is a creative parameter, not an
  implementation detail: mutating before a restart transcode re-encodes the
  damage away; mutating after it turns the same damage into bands. Steps
  reorder by drag-and-drop, and each can be disabled without being deleted.
- **All randomness is seeded.** `Math.random()` is banned in `src/utils/**` and
  `src/workers/**` by a Biome GritQL plugin (`plugins/no-math-random.grit`) -
  the same seed has to produce a bit-identical result or a shared link means
  nothing. Each step draws from its own fork of the seed, so toggling one step
  does not reshuffle the others.
- **JPEG exports carry their parameters.** The recipe is embedded as an XMP
  packet in an `APP1` segment, which touches only header segments and leaves the
  entropy-coded data byte for byte identical to the preview.
- **Presets are files.** They live in `public/presets/` as versioned JSON, listed
  by `index.json`, and are validated against the schema on load - a malformed
  preset is skipped, never applied. The UI applies them, imports one from disk,
  and exports the current pipeline as a new one named after its seed. A unit
  test parses every preset shipped in the repository, so a broken one fails the
  build rather than the app.

### Adding a preset

Drop a JSON file into `public/presets/`, add its name to `index.json`, done -
no rebuild needed for the file to be picked up, and the test suite will tell you
immediately if the shape is wrong.

## Exported metadata

The photographer's EXIF survives. Coefficient transcoding copies every segment
but the Huffman and restart tables, so `APP1` - camera, lens, exposure,
copyright - comes through the pipeline untouched.

On top of that the export records that it happened here. `Software` becomes a
list rather than a replacement: `Ver.1.01` from the camera becomes
`Ver.1.01; glitchroom <glitchroom.orlow.me>`. Overwriting it would claim the
camera's and the editor's work as ours. Re-exporting an already-credited file
does not append a second copy.

Writing that tag means rebuilding the TIFF block. IFD entries are a fixed-size
array, so adding one shifts every offset past it; the structure is read out and
re-emitted whole, with sub-IFDs followed and rebuilt so their pointers stay
valid. EXIF this parser cannot understand is left exactly as it was - keeping
someone's metadata matters more than recording ours on top of it.

PNG is re-encoded from pixels by the canvas and keeps nothing, so the source
EXIF is carried across into an `eXIf` chunk alongside a `tEXt Software` chunk,
both written before the first `IDAT`.

## Architecture

```txt
src/
  utils/jpeg/      parsing, mutation, Huffman transcoding - no DOM, no React
  utils/pipeline/  pipeline execution, recipe migration, XMP
  utils/exif/      TIFF reader/writer for the Software tag
  utils/png/       PNG chunk writer for the metadata the canvas drops
  utils/mask/      region construction and clamping
  utils/random/    the seeded PRNG everything draws from
  workers/         the worker and its typed protocol
  store/           Zustand: pipelineStore is the recipe, maskStore never is
  components/      React; darkroom/ for this tool, shared/ for primitives
```

All parsing, mutation and decoding happens in a Web Worker. The main preview is
decoded from the exact export buffer. Picker thumbnails instead run the same
normalised recipe in a canonical 1000 px working space before being reduced to
220 px; this is a perceptual preview which keeps a large glitch legible rather
than averaging full-resolution damage into noise. The hover preview shows that
same bitmap at a readable size.

The two stores are kept apart on purpose. `pipelineStore` holds the recipe and
only the recipe - everything in it is serialised into a link, a preset and the
XMP packet. `maskStore` holds the regions, which are deliberately none of those
things, and that separation is what lets a preset replace the whole pipeline
without disturbing a region drawn around the subject of the photograph.

Renders are coalesced rather than queued, so dragging a slider costs one render
per frame the worker can finish rather than building a backlog.

If the decoder refuses a mutated buffer, the preview shows an "undecodable" state
and the export still returns exactly those bytes. The application does not crash,
and the buffer on screen is always the buffer you download.

## Deploying

The site is a static bundle. `.github/workflows/deploy-pages.yml` builds it on
every push to `main` and publishes `build/client` to GitHub Pages at
<https://glitchroom.orlow.me>. The workflow refuses to deploy a build whose
`index.html` is missing its stylesheet link, its title or its Open Graph tags,
because all three have been silently absent before.

`react-router.config.ts` sets `prerender: ["/"]`. Without it, `ssr: false` emits
a placeholder shell - no stylesheet link and a `Loading...` title - which means
an unstyled page and nothing for a social scraper to read. Prerendering the one
route produces real HTML with the real head.

Two things live outside the repository and have to be set once:

- **Pages source.** Repository settings, Pages, "Build and deployment" set to
  GitHub Actions.
- **DNS.** A `CNAME` record for `glitchroom` pointing at
  `adrianorlow.github.io`. `public/CNAME` keeps the custom domain attached
  across deploys.

## Testing

```bash
yarn test
yarn e2e     # Chromium, Firefox and WebKit
```

No photographs are committed. `createFixtureJpeg` builds valid baseline JPEGs
with known coefficient content, which is both smaller than a real photo and far
more useful: the tests know exactly which coefficients should survive a round
trip. The e2e suite builds its own JPEG with the same function and feeds it
through the file input.

## Building the RAW path (Phase 2)

Deferred, not designed away. It needs a working Emscripten toolchain (a pinned
`emscripten/emsdk` container is the intended route), a documented `emcc`
invocation and a build script to reproduce the artefact, and a real ARW to verify
the binding against. None of that exists yet.

## Conventions

This repository follows the standards in [CLAUDE.md](CLAUDE.md) - Biome, BDD-style
tests colocated with their subject, Zod for anything arriving from outside, and
the project layout described there. Three deliberate deviations, all noted here
rather than hidden:

- Zod schemas live in `src/utils/pipeline/` rather than
  `src/services/[api]/schemas/`, because there is no API; they validate presets,
  shared links and imported recipes. There is no `src/services/` directory for
  the same reason.
- Zustand is used for the pipeline rather than Context, which satisfies three of
  the escalation triggers at once: slider drags update it many times a second, a
  subscriber mirrors it into the URL, and it is replaced wholesale by links and
  presets. `maskStore` follows it for consistency.
- The source carries no comments, by preference. The reasoning that would have
  gone in them is in this file.
