# Taper Plan

A planning tool for tapered polyiso on low-slope and flat commercial roofs. Draw the roof, place drains and curbs, and get a plan with panel letters, slope arrows, and a material takeoff you can print or send as a CSV.

It runs in the browser. Nothing is uploaded. Projects stay in this browser (`localStorage`).

This is a **planning estimate**. Check it against the manufacturer’s tapered shop drawing before you order.

## Use it

Open `index.html` in a browser, or use the GitHub Pages site after the steps below.

**Load the sample.** The **Sample** button opens a 100 ft × 60 ft roof with two interior drains (25 ft and 75 ft along the centerline), 4 ft × ½ in sumps, ¼ in/ft field slope, and one 8 ft × 6 ft RTU curb. Minimum thickness at each drain is ½ in. Waste is 10%. R-value uses 5.7 per inch.

On a phone or tablet the bottom bar switches **Plan**, **Roof**, **Design**, and **Takeoff**. Pinch to zoom. Drag empty plan to pan, or use **Pan**. **Fit** frames the roof.

### Draw a roof

Dimensions are feet. The grid is 1 ft, with heavier lines every 4 ft (one panel module).

1. **Roof** — drag a rectangle. Add another against it for an L or a T.
2. **Drain** — tap to drop a drain. Select it and set the sump size and depth. The sump is a square bowl: thickness at the drain is the minimum, and it rises to minimum + sump depth at the edge of the sump.
3. **Scupper** — a point low, usually in a wall. Same four-way geometry as a drain, no sump unless you edit the file.
4. **Low edge** — tap a roof edge to mark a gutter or low eave, or pick two points. That edge is the zero line for one-way slope.
5. **Curb** — drag an RTU or curb. A cricket is added on the upslope face.

**Select** to move something, or drag a corner to resize a section or curb. **Delete** removes the selection. Undo is Ctrl+Z or Cmd+Z.

### Design

- **Field slope:** ⅛, 3/16, ¼, or ½ in/ft.
- **Panel series:** letters for that slope. The list is the common Hunter, Johns Manville, Carlisle, and GAF profiles, plus shop names some crews use (⅛ in X/Y/Z, ¼ in A/B/C/D). Change the letters in [`js/panel-series.js`](js/panel-series.js).
- **Minimum at the drain:** taper thickness at the low point, before any flat base layers. Factory panels usually start at ½ in.
- **Flat base layers:** constant boards under the whole roof (a 2 in layer, a second 1.5 in layer, and so on).
- **Waste %:** applied once to each order quantity, then rounded up.
- **R per inch:** default 5.7, a typical polyiso LTTR. Average R is average thickness times this number. It is not the published LTTR table for every thickness.
- **Cricket factor:** default 2, so saddles and crickets are drawn at twice the field slope. On a ½ in/ft roof, NRCA keeps saddle material at ½ in/ft — set the factor to 1. There is no common 1 in/ft panel.
- **Length-to-width:** blank uses the NRCA maximum: 3:1 below ½ in/ft, 4:1 at ½ in/ft. Crickets are shortened so they stay on the roof. That ratio is a maximum length, not a length you must fill.
- **Grid origin:** slide the 4 ft module if the building does not land on the grid.

### What the plan shows

- **Letters** — field panel letter in each 4×4 module, colored by field thickness. `+4"` under a letter is flat fill under that repeat of the series. Dashed module edges are cut by a valley, a ridge, or a sump.
- **Thickness** — total inches, including base layers and the saddle or cricket overlay.
- Green dashed lines are **valleys** (45° miters into a drain).
- Solid copper lines are **ridges** between drainage basins.
- Dashed copper lines are **hips** of a saddle or cricket.
- Slope arrows point downhill.
- Black tags are high-point thicknesses (corners and the saddle). Use the edge and curb numbers on the takeoff to check metal, parapet, and curb height.

### Takeoff

- Panel count by letter: net modules, and order quantity with waste. A partial edge module counts only the square feet that sit on the roof. One module is 16 sq ft.
- Flat fill under repeats of the series, and the base layers, in 4×4 boards.
- Saddle and cricket area, peak thickness, board feet, and the cricket-slope letters (Q/QQ when the cricket is ½ in/ft, and so on).
- Roof squares (100 sq ft), average thickness, average R, thickness at the drain, high point, thickest exterior edge, and thickest curb edge.
- **Design board feet** are the actual volume (square feet × inches). **Catalog board feet** use each letter’s catalog average, plus waste.
- **CSV** downloads the takeoff. **Print** opens the browser print dialog (choose Save as PDF). Print is landscape and includes the plan and the takeoff.
- **Save** stores the named job in this browser. **Download project** / **Upload project** moves a job to another device.

## How the thickness is figured

The field is the **lower envelope** of the low points. Water is assumed to run to whichever drain, scupper, or low edge gives the smaller thickness.

**Drains and scuppers.** Run distance is the four-way distance `max(|Δx|, |Δy|)` in feet, not the straight-line diagonal. Contours are squares. The creases that collect water are the 45° lines; those are the valleys. Where two lows produce the same thickness, the boundary is a ridge. This is the constant-slope four-way layout manufacturers prefer, because the miters stay at 45°.

```
outside the sump:  thickness = minimum + sump depth + slope × (distance − sump size / 2)
inside the sump:   thickness rises in a straight line from the minimum at the drain
                   to minimum + sump depth at the sump edge
```

**Low edges.** Thickness = minimum + slope × perpendicular distance to the segment. A gutter along the south eave slopes the roof north. If a drain is also on the roof, the ridge is where the two surfaces meet.

**Base layers** are added everywhere, including at the drain. The sump does not cut them.

**Saddle between drains.** Neighboring drains whose connecting line stays on the roof get a diamond. Length is the drain spacing. Width is length ÷ the L:W ratio. The diamond is a hip roof **on top of** the field: added thickness = cricket slope × distance to the diamond edge, so it ties to zero at the drains and at the side points. The peak is the cricket slope times the diamond’s inradius. Hips run from the center to the four corners.

**Cricket at a curb.** The upslope face (the face the water runs into) gets two planes. The peak against the middle of that face is cricket slope × half the face width, and the height is zero at the face corners and at the apex. Default length is the NRCA maximum (3 or 4 times the face width), cut short so the triangle stays on the roof. If the cricket is shorter than the curb width at a 2× factor, the ridge can slope back toward the curb; the plan warns you.

Saddle and cricket boards are estimated as an **overlay** on the field panels. A shop drawing may miter them into the field instead of stacking them. Do not add the overlay on top of a manufacturer layout that already includes it.

**Panels.** The thin edge of each 4×4 module (the low corner, toward the drain) picks the letter. Example for ¼ in/ft extended X–ZZ, which runs 0.5–1.5, 1.5–2.5, 2.5–3.5, 3.5–4.5:

| Thin edge | Letter | Flat fill |
| --- | --- | --- |
| 0.5 in up to 1.5 | X | none |
| 1.5 up to 2.5 | Y | none |
| 4.5 | X | 4 in |
| 8.0 | ZZ | 4 in |

The fill thickness for one repeat is the span of the series (top of the last panel minus the start of the first). It is split into 4, 3.5, 3, 2.5, 2, 1.5, 1, and 0.5 in boards. Curbs are omitted from the insulated area.

## Assumptions and limits

- The deck is flat. Structural slope, camber, and ponding deflection are not in the model. If the deck already slopes, this layout is not the net slope.
- Sections are rectangles. Curves, non-rectangular bays, and tapered edges that are not on a section side are out.
- Drains in a row produce a straight ridge on the perpendicular bisector only when the four-way distances match. Odd drain layouts still get a ridge where the basins meet; it may be stepped because it is traced on a 1 ft grid.
- Scuppers use the same four-way bowl as an interior drain. A scupper that should only drain a half-diamond needs a look from the manufacturer.
- The 2× saddle is extra thickness on a field that already slopes. Turn **2× saddles between drains** off to see the field ridge alone. Many shop drawings build the inter-drain ridge with field panels and do not add a second diamond.
- Cricket slope is capped only by what you type. Above ½ in/ft there is no standard letter; the takeoff still reports board feet.
- Average R is thickness × R per inch. Published polyiso LTTR is not perfectly linear, and it is lower for thicker stacks than a straight 5.7 per inch.
- Panel quantity is one letter per module from the thin edge. Mitered modules are flagged, not redrawn as two letters. Waste is the allowance for those cuts.
- Bundle counts use the published pieces per bundle when that number is in the series file. Your yard’s pack may differ.
- No fastener, adhesive, membrane, or metal takeoff. No drain-flow or code rainfall check. The ¼ in/ft note is a reminder that new low-slope roofs are usually designed to that minimum; re-roofs often use ⅛ or 3/16 for positive drainage.
- Numbers are a planning estimate for a Middle Georgia commercial roof quote or a customer meeting. The manufacturer’s tapered layout is the ordering document.

## Panel letters

All thicknesses are inches on a 4×4 panel. Edit [`js/panel-series.js`](js/panel-series.js). Each panel’s rise (`max − min`) must equal slope × 4 ft, and the panels in one system have to meet end to end.

| Slope | Default letters | Also in the file |
| --- | --- | --- |
| ⅛ in/ft | AA, A, B, C, D, E, F, FF (0.5–4.5) | AA–C + 2 in fill; shop letters X, Y, Z for the same ⅛ in thicknesses as AA, A, B |
| 3/16 in/ft | JJ, KK, LL, MM | J–M starting at 1 in |
| ¼ in/ft | X, Y, Z, ZZ (0.5–4.5) | X–Y + 2 in fill; G–I starting at 1 in; shop letters A–D |
| ½ in/ft | Q, QQ (0.5–4.5) | XX starting at 1 in |
| ⅜ in/ft | SS, TT — used for crickets when the field is 3/16 | S starting at 1 in |

⅛ in X/Y/Z is not the same product as ¼ in X/Y. AA is the thin ⅛ in panel, not a ½ in panel. Q and QQ are the common ½ in panels.

## Tests

```bash
npm test
```

Node’s built-in test runner covers four-way distance, sumps, low-edge average thickness, the two-drain saddle, curb-cricket direction and height, panel-letter boundaries, flat-fill breakdown, waste rounding, R-value, rectangle union area, and the sample roof. The same command also runs the phone-app tests for pitch, flat-roof quantities, steep-slope quantities, and pricing totals.

## Phone app

`app/` is **Taper Plan**, an Expo app for the same taper math on a phone, plus flat-roof and steep-slope quantities, your own prices, job photos, and a pitch finder. It is meant for the owner and a few testers. It is not an App Store or Google Play release.

The taper layout still comes from [`js/engine.js`](js/engine.js) and [`js/panel-series.js`](js/panel-series.js). The phone app imports those files. It does not keep a second copy of the thickness math.

### Testing and sharing

After this is on `main`, and Pages is set to GitHub Actions, the phone app is at:

<https://atlien404.github.io/tapered-roof-designer/app/>

The planner at the site root is unchanged. Testers open that link. No account and no store install.

**Add it to the home screen**

- iPhone, Safari: Share, then **Add to Home Screen**.
- Android, Chrome: browser menu, then **Install app** or **Add to Home screen**.

The icon opens full screen. Jobs, photos, prices, and the pitch zero stay on that device. The page has to be HTTPS for the motion sensors, which GitHub Pages is. The first **Enable motion sensors** tap is what lets iPhone Safari show the motion prompt.

**Expo Go, if you are changing the app**

Install Expo Go, then from `app/`:

```bash
npx expo start --tunnel
```

Scan the QR code. The tunnel is the one to use when the phone is not on the same Wi-Fi as the computer. On the same network, `npx expo start` is enough.

Neither path needs an Apple Developer account or a Google Play account.

### Run it on a computer

```bash
cd app
npm install
npx expo start
```

`w` opens the web app. From `app/`, `npx tsc --noEmit` and `npx eslint .` are the checks. From the repo root, `npm test` runs the planner tests and the phone-app calculator tests.

### Optional accounts

With no keys, everything stays on the device. To sync jobs and pricing to a login:

1. Create a Supabase project.
2. In the SQL editor, run [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql). It creates `pricing` and `jobs`, turns on row level security, and lets each signed-in user read only their own rows.
3. Under Authentication, enable the email provider.
4. Copy the project URL and the anon public key.
5. Put them in `app/.env` (see [`app/.env.example`](app/.env.example)):

```
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

6. Restart Expo. Settings shows sign-in. Photos ride inside the job record, so keep the set small.

The public Pages build does not include those keys, so the hosted app stays local-only. To sync from the hosted app, add the same names as repository Actions secrets and rerun **Deploy GitHub Pages**. Do not commit the keys.

### What the calculators assume

These are planning defaults. The screens label them as estimates and the rates are editable.

**Taper.** Same rules as the web planner: four-way drain distance, sumps, low edges, saddles, crickets, 4 ft modules, waste applied once and rounded up, average R = average thickness × R per inch (default 5.7). Order quantities include waste. Labor and disposal use net squares.

**Flat roof.** TPO, PVC, and EPDM default to a 10 ft × 100 ft roll (1,000 sq ft) and 15% waste, which stands in for laps and cuts. Mod-bit counts a base roll and a cap roll at 100 sq ft net coverage and 10% waste. Seam length is area ÷ (roll width − lap). Mechanically attached fasteners are spaced along that seam (default 12 in). That is not a wind-uplift pattern. Insulation defaults to 4×8 boards, 10% waste, and 8 fasteners per board. Bonding adhesive defaults to 50 sq ft per gallon. Insulation adhesive defaults to 100 sq ft per gallon per layer. EPDM seam tape is 100 ft rolls and primer is 300 seam-feet per gallon, both estimates. Edge metal is the perimeter in 10 ft sticks plus 10% waste. Ballast is 10 psf, rounded up to 0.1 ton. Walkway pads are a count you enter. If the taper plan is for the same roof, leave the flat insulation layers empty so the polyiso is not counted twice.

**Steep slope.** Area is footprint × √(1 + (rise/12)²), or a measured area. Waste defaults are 10% simple, 15% typical, and 20% complex, and that waste also applies to starter, hip and ridge, drip edge, valley metal, and nails. Underlayment waste is separate (default 10%) because the roll overlap is not the shingle waste. Defaults: 3 bundles per square, starter 120 ft per bundle, hip and ridge 25 ft per bundle, synthetic underlayment 1,000 sq ft per roll, ice and water 200 sq ft per roll at 3 ft wide, drip edge and valley metal in 10 ft pieces, 2 lb of nails per square, 250 cap nails per square. Ice-and-water eave courses default to 0; valleys are included when you enter a length.

**Pitch.** X/12 is rounded to the nearest 1/2, and a tie rounds half up (0.25 in/ft displays as 0.5/12). Degrees, percent slope, and inches per foot are also shown. The inches-per-foot figure is what gets compared with the taper slopes (1/8, 3/16, 1/4, 1/2). Readings under 2/12 are treated as low slope. Lay-on-deck uses the angle off a face-up level calibration. Sight mode uses the back camera’s angle above the horizon. Smoothing is a light average of the motion samples. Calibration is stored on the device.

**Price.** You enter unit costs, labor per square, disposal per square, markup or margin, and tax. Markup adds a percent of cost. Margin treats the percent as a share of the selling price. Tax can apply to the whole price or to materials only. Zeros mean you have not entered a cost yet. **Load example costs** fills round sample numbers so you can see the total move. Replace them.

## GitHub Pages

The planner is the repository root: `index.html`, `css/`, and `js/`. Paths are relative, so it works as a project site (`https://<user>.github.io/<repo>/`) and from a local server.

Deployment is the GitHub Actions workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml). It publishes those files on every push to `main`, and it also exports the phone app into `app/` on that same site. The root planner is still the files above. The phone app is only the `app/` subpath.

**After this is merged, turn Pages on once:**

1. Repository **Settings → Pages**.
2. **Build and deployment → Source: GitHub Actions**.

Until that source is selected, the workflow has no Pages environment to deploy to. The next push to `main` (or a rerun of **Deploy GitHub Pages**) publishes the site. No custom domain and no build step are required.

A branch deploy from `main` / root also works (`index.html` is at the root, and `.nojekyll` is present). The workflow is the one to use.

## Project layout

```
index.html
css/styles.css
js/panel-series.js   # letter systems — edit this
js/engine.js          # thickness, layout, takeoff (also used by the phone app)
js/app.js             # plan, storage, print, CSV
js/sample.js
js/format.js
test/engine.test.js
app/                  # Expo phone app
supabase/migrations/  # optional account tables
```
