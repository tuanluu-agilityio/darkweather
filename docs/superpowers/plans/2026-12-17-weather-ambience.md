# Weather Ambience Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the whole DarkWeather page simulate the real weather of the selected place: a full-page canvas, tinted background, an optional ambient soundscape, and each place's picture restyled by that place's own weather.

**Architecture:** One pure module maps an Open-Meteo weather code to a `Kind` (shared by labels, page scene and card art). A React `<Ambience kind>` component owns the background layers, the canvas scenes and the lightning flash. An `AudioEngine` class owns lazy-loaded loops plus synthesized wind and thunder, driven by a pure `mixFor(kind)` table. Card art moves from one sprite to per-place `.webp` files, styled by `data-wx` CSS.

**Tech Stack:** React 19, TypeScript, Vite 8, Tailwind 4 (existing), Canvas 2D, Web Audio, Vitest (new, unit tests), playwright-core `check.mjs` (existing, end-to-end), ffmpeg (asset conversion, on PATH).

**Spec:** `docs/superpowers/specs/2026-12-17-weather-ambience-design.md`. **Reference implementation:** `proto/fx.js`, `proto/fx.css`. The owner approved on the condition "đúng prototype": visuals, numbers and mixes are ported from the prototype, not re-invented.

## Global Constraints

- Page scene = weather of the **selected** place only. Each card = its **own** place's weather.
- Kind mapping (WMO): `sunny` 0–1 day · `cloudy` 2–3 day, and snow 71–77/85–86 · `drizzle` 51–57 · `rain` 61, 66, 80 · `heavy` 63, 65, 67, 81, 82 · `storm` 95–99 · `fog` 45, 48 · `night` 0–1 night · `cloudynight` 2–3 night. Rain kinds stay rain kinds at night.
- Labels: 0 day "Trời nắng", 0 night "Trời quang", 1 day "Nắng, ít mây", 1 night "Ít mây", 2 "Có mây", 3 "Nhiều mây", 45/48 "Sương mù", 51–57 "Mưa phùn", 61/66/80 "Mưa nhẹ", 63 "Mưa vừa", 65/67/81/82 "Mưa to", 71–77/85–86 "Tuyết", 95–99 "Dông".
- Visual crossfade 1.8 s. Audio crossfade 2 s.
- Lightning flash: max opacity 0.55, at most 3 flashes per second.
- Canvas `devicePixelRatio` capped at 2. Viewport ≤ 780 px wide: particle counts halved.
- `prefers-reduced-motion: reduce`: no canvas, no card animations, no flash. Tints and sound still work.
- Canvas stops drawing while `document.hidden`. **Audio keeps playing** when the tab is hidden.
- Sound is off by default. Preference is stored in `localStorage` key `ambience-sound` (`"1"`/`"0"`). If it is `"1"`, sound starts on the first `pointerdown` anywhere.
- Sound files load only once sound is on, and only the tracks the current kind needs. Each file must be ≤ 1.1 MB.
- Text, temperatures and chart must stay readable over every scene.
- UI copy is in Vietnamese: button title "Bật âm thanh" / "Tắt âm thanh", visible label "Âm thanh".
- Card art files are `public/scenes/{danang,daklak,hcm,world}.webp`. The owner will later overwrite `daklak.webp` and `hcm.webp` with neutral daytime 1600×1000 art. No code may depend on the image size.

## Review Focus

1. **Old saved favorites.** `localStorage.favorites` written by today's app has `scene:3` and no `art` field. Those cards must render with `world` art, with no crash (test in Task 2).
2. **Selected place not loaded yet, or fetch failed with no cache.** The page shows no scene and plays no sound until data exists, and nothing throws (test in Task 4).
3. **Rapid switching between places.** Clicking 6 cards in under 2 s must leave at most 2 live canvas layers and must not leave stale tracks audible (tests in Tasks 3 and 4).
4. **Audio failures.** If a sound file 404s or `play()` is rejected, no uncaught error, and the toggle still reflects the user's choice (test in Task 3).
5. **Resize and orientation change.** The canvas follows the viewport size, with no stretched drops, and crossing 780 px changes particle counts on the next scene (test in Task 4).

---

### Task 0: Baseline commit and test runner

**Files:**
- Modify: `package.json`, `tsconfig.json`, `.gitignore`
- Create: `vitest.config.ts`

The repo has no commits. **Ask the owner before the baseline commit.**

- [ ] **Step 1:** With the owner's OK, `git checkout -b main` and commit the current files as-is ("chore: baseline before weather ambience"). Then `git checkout -b feat/weather-ambience`. The prototype files (`proto.html`, `proto/`, `public/proto-sounds/`) and `docs/` are included, because later tasks read and then delete them.
- [ ] **Step 2:** Move `playwright-core`, `@types/react` and `@types/react-dom` to `devDependencies`, and run `npm i -D vitest`. Add the script `"test": "vitest run"`. Extend tsconfig `include` with `"ambience/**/*.ts"`, `"ambience/**/*.tsx"`.
- [ ] **Step 3:** Add `vitest.config.ts` with `test: { include: ['ambience/**/*.test.ts'] }` and no environment (node).
- [ ] **Step 4:** Run `npm test`. Expected: "No test files found" with exit code 1, so the runner works. Run `npm run build`. Expected: success.
- [ ] **Step 5:** Commit "chore: add vitest".

### Task 1: Weather kind and labels

**Files:**
- Create: `ambience/kind.ts`, `ambience/kind.test.ts`
- Modify: `main.tsx` (function `conditions`, lines 12–21)

**Interfaces:**
- Produces: `export type Kind = 'sunny'|'cloudy'|'drizzle'|'rain'|'heavy'|'storm'|'fog'|'night'|'cloudynight'`, `export function kindOf(code: number, isDay: number | boolean): Kind`, `export function labelOf(code: number, isDay: number | boolean): string`

- [ ] **Step 1: Write the failing tests** in `ambience/kind.test.ts`.
  - Use a table test over every code in Global Constraints, both day and night: `expect(kindOf(1,1)).toBe('sunny')`, `kindOf(1,0)` → `'night'`, `kindOf(2,1)` → `'cloudy'`, `kindOf(3,0)` → `'cloudynight'`, `kindOf(63,0)` → `'heavy'`, `kindOf(73,1)` → `'cloudy'`, `kindOf(96,1)` → `'storm'`, `kindOf(48,0)` → `'fog'`.
  - Label table: `labelOf(1,1)` → `'Nắng, ít mây'`, `labelOf(63,1)` → `'Mưa vừa'`, `labelOf(81,1)` → `'Mưa to'`, `labelOf(0,0)` → `'Trời quang'`.
  - Consistency test: for every code 0–99 and both day values, a label containing "Mưa" never maps to `sunny`, `cloudy` or `night`, and a label starting with "Nắng" or "Trời nắng" always maps to `sunny`.
  - Unknown code (e.g. 4): `kindOf(4,1)` → `'cloudy'`, `labelOf(4,1)` → `'Có mây'`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `kindOf` and `labelOf` exactly per Global Constraints.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** In `main.tsx`, make `conditions(c, day)` return `[labelOf(c, day), icon]`. Keep the existing icon choice, but pick the icon from `kindOf` so icon, label and scene agree (`sunny` → Sun, `night` → Moon, `cloudy` → CloudSun or Cloud for code 3, `cloudynight` → CloudMoon or Cloud, `drizzle` → CloudDrizzle, `rain`/`heavy` → CloudRain, `storm` → CloudLightning, `fog` → CloudFog, snow → Snowflake). Run `npm run build`. Expected: success.
- [ ] **Step 6:** Commit "feat: shared weather kind and labels".

### Task 2: Per-place art files

**Files:**
- Create: `scripts/assets.sh`, `public/scenes/{danang,daklak,hcm,world}.webp`
- Modify: `weather.ts` (`Place` type, `vn`, `defaults`), `main.tsx` (Lookup `scene:3` → `art:'world'`, card markup), `style.css` (`.art`, `.sceneN` rules, mobile `.art` overrides)
- Delete: `public/scenes.png`, after the build check

**Interfaces:**
- Produces: `Place = {name, sub, lat, lon, art?: 'danang'|'daklak'|'hcm'|'world'}`, `export const artOf = (p: Place) => p.art ?? 'world'` in `weather.ts`. The card renders `<div className="art" style={{backgroundImage:`url(/scenes/${artOf(p)}.webp)`}}/>`.

- [ ] **Step 1:** Write `scripts/assets.sh`. It uses ffmpeg to crop the four 627×627 quadrants of `public/scenes.png` (tl=danang, tr=daklak, bl=hcm, br=world) to 16:10. Each crop is 627×392, positioned to match today's framing (vertical offset ≈ 12 % of the free space for the top row and 89 % for the bottom row), then encoded with `-c:v libwebp -quality 82`. Run it and check that the 4 files exist and each is under 150 KB.
- [ ] **Step 2:** Change `.art` CSS to `background-size:cover;background-position:center`. Remove `.scene0`–`.scene3` and the mobile `.art` background overrides. Drop `scene` from `Place` and add the optional `art`.
- [ ] **Step 3: Review Focus 1 check.** Add to `check.mjs`, before `goto`: `await p.addInitScript(()=>localStorage.setItem('favorites',JSON.stringify([{name:'Tokyo',sub:'Nhật Bản',lat:35.68,lon:139.69,scene:3}])))`. After clicking "Thế giới", assert the Tokyo card's `.art` computed `background-image` contains `/scenes/world.webp` and that no `pageerror` fired.
- [ ] **Step 4:** Run `npm run build && npx vite preview --port 4173`, then `node check.mjs`. Expected: no errors, and `check-wide.png` shows all three Vietnam cards with the same framing as before. Then delete `public/scenes.png`.
- [ ] **Step 5:** Commit "feat: per-place art files".

### Task 3: Sound mix and audio engine

**Files:**
- Create: `ambience/mix.ts`, `ambience/mix.test.ts`, `ambience/audio.ts`, `public/sounds/{birds,rain,storm,crickets}.mp3`, `public/sounds/SOURCES.txt`
- Modify: `scripts/assets.sh` (audio section)

**Interfaces:**
- Consumes: `Kind` from Task 1.
- Produces:
  - `export type Track = 'birds'|'rain'|'storm'|'crickets'|'wind'`, `export const FILES: Record<Exclude<Track,'wind'>, string>` (paths `/sounds/<name>.mp3`), `export function mixFor(kind: Kind): Partial<Record<Track, number>>`.
  - `export class AudioEngine { setKind(kind: Kind | null): void; setEnabled(on: boolean): void; readonly enabled: boolean; thunder(delaySeconds: number): void; dispose(): void }`.

- [ ] **Step 1: Write the failing tests** in `mix.test.ts`.
  - `mixFor` equals the prototype `MIX` table verbatim, e.g. `mixFor('sunny')` → `{birds:0.7}` and `mixFor('storm')` → `{storm:0.8, rain:0.5, wind:0.35}`.
  - Every kind has at least one track > 0.
  - Every volume is in (0, 1].
  - Every file track used by any kind has an entry in `FILES`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement `mix.ts`. Run `npm test`. Expected: PASS.
- [ ] **Step 4:** Extend `scripts/assets.sh` to convert `public/proto-sounds/*` into `public/sounds/*.mp3` (`-ac 2 -b:a 96k`). Cut `storm` to its best 60 s with `-t 60` and a 2 s fade-out, and check that it still loops acceptably. Run it, then `ls -l`: each file ≤ 1.1 MB. Move `SOURCES.txt` across and update the file names in it.
- [ ] **Step 5:** Implement `AudioEngine`, porting `audio` from `proto/fx.js`:
  - Use an `HTMLAudioElement` per file track. Create an element only when that track is first needed while enabled (this is the lazy load).
  - Fade 2 s, with volume clamped to [0, 1].
  - Brown-noise wind with a bandpass at 500 Hz, Q 0.6, an LFO at 0.08 Hz/±300 Hz, and gain = `mix.wind * 0.6`.
  - Thunder: lowpass at 160 Hz, peak 1.4, length 2.5–4 s. It does nothing when disabled.
  - `play()` rejections are caught. An element `error` stops that track silently.
  - No `visibilitychange` handling: audio keeps playing when the tab is hidden.
  - `setKind(null)` fades everything out.
- [ ] **Step 6: Review Focus 3 and 4 checks** in `check.mjs`.
  - Route `**/sounds/rain.mp3` to a 404. Enable sound by clicking `#sound` (added in Task 5, so put these asserts in Task 5's step and note them here).
  - Click the three Vietnam cards 6 times in 2 s. After 2.5 s, assert in the page that the audible elements (volume > 0.01) are exactly the tracks of the last card's kind.
  - Assert no `pageerror`.
- [ ] **Step 7:** Commit "feat: ambient sound mix and audio engine".

### Task 4: Page scene: background, canvas, lightning

**Files:**
- Create: `ambience/scenes.ts`, `ambience/scenes.test.ts`, `ambience/Ambience.tsx`, `ambience/ambience.css`

**Interfaces:**
- Consumes: `Kind`.
- Produces:
  - `export function sceneConfig(kind: Kind, opts: {mobile: boolean}): SceneLayerConfig[]`. This is the prototype's `SCENES` table as data, for example `{type:'rain', count, speed, wind, len, alpha}`, `{type:'cloud', count, band, speed, color, alpha}`, `{type:'sun'}`, `{type:'night'}`, `{type:'lightning'}`.
  - `export function createLayer(cfg: SceneLayerConfig, env: Env): {draw(ctx, dt, alpha): void}`, where `Env = {w(): number; h(): number; surfaces(): DOMRect[]; flash(): void; thunder(delay: number): void}`.
  - `export function Ambience(props: {kind: Kind | null; onThunder: (delay: number) => void}): JSX.Element`.

- [ ] **Step 1: Write the failing tests** in `scenes.test.ts`.
  - `sceneConfig('heavy',{mobile:false})` contains a rain layer with `count:850, speed:1250, wind:180, len:26`.
  - `mobile:true` halves every `count` (rounded).
  - `storm` includes `{type:'lightning'}` and no other kind does.
  - `sunny` has a `sun` layer, and `night`/`cloudynight` have a `night` layer.
  - The lightning scheduler is a pure helper, `nextFlashDelay(rand: () => number): number`, with a range of 6–14 s and a first flash at 3–7 s. Test that `nextFlashDelay(() => 0)` returns ≥ 6 (so ≤ 3 flashes/s holds).
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement `scenes.ts` by porting `rainScene`, `sunScene` (including the warm-haze version), `cloudScene`, `nightScene` and `lightning` from `proto/fx.js`, with the same numbers. Splashes land on `env.surfaces()` (`.card`, `.panel`, `.week>div`, rescanned every 700 ms and on scroll, as in the prototype).
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Implement `Ambience.tsx` and `ambience.css`:
  - Background tint layers (`.bg-sunny` … `.bg-night` from `proto/fx.css`, with an opacity transition of 2 s and z-index −1).
  - A fixed canvas (z-index 40, `pointer-events:none`).
  - A `#flash` div. Its animation keyframes are the prototype's, with a peak of 0.55.
  - Layer list with a 1.8 s crossfade. Layers that reach alpha 0 are removed, so at most 2 are alive.
  - The rAF loop is skipped while `document.hidden`.
  - With `prefers-reduced-motion`, only the tint is rendered.
  - Resize: canvas size = viewport × min(dpr, 2). `mobile` = `innerWidth <= 780`, read when a scene is created.
  - `kind === null`: no tint layer on, no canvas layers.
- [ ] **Step 6: Review Focus 2, 3 and 5 checks** in `check.mjs`.
  - Block `api.open-meteo.com` for a fresh context and assert that no `.bg-*` layer has the class `on` and that there is no `pageerror`.
  - After 6 rapid card clicks, read `window.__ambienceLayers` (expose the count only when `import.meta.env.DEV` or `?debug`). Assert ≤ 2 after 2 s.
  - Resize to 390×844 and assert that canvas `width` = 390 × min(dpr, 2).
- [ ] **Step 7:** Commit "feat: full-page weather scene".

### Task 5: Wire into the app: header sound button, see-through chrome

**Files:**
- Create: `ambience/SoundToggle.tsx`
- Modify: `main.tsx` (App), `style.css` (header, `.panel`, `.week>div`)

**Interfaces:**
- Consumes: `kindOf`, `AudioEngine`, `Ambience`.
- Produces: `SoundToggle({engine}: {engine: AudioEngine})`, a `<button id="sound" aria-pressed title>` with 3 `.eq` bars and `<span className="lbl">Âm thanh</span>`. The CSS is ported from `#fx-sound` in the prototype.

- [ ] **Step 1:** In `App`:
  - `const kind = d ? kindOf(d.current.weather_code, d.current.is_day) : null`.
  - Create one `AudioEngine` per app (`useMemo`), and call `engine.setKind(kind)` in an effect.
  - Render `<Ambience kind={kind} onThunder={t => engine.thunder(t)}/>` before `<header>`.
  - Put `<SoundToggle>` before `.units` in the header bar.
- [ ] **Step 2:** `SoundToggle`:
  - A click toggles the engine and writes `ambience-sound`.
  - If the stored value is `"1"`, add a one-time `pointerdown` listener that enables it. The listener ignores clicks on the button itself.
  - The title is "Bật âm thanh" or "Tắt âm thanh".
- [ ] **Step 3:** Restyle the chrome with the prototype values:
  - Header: `#08132088` with `backdrop-filter:blur(10px)`, `position:sticky; top:0; z-index:30`.
  - Panels and week cells: `#0a172799` with `blur(8px)`.
  - Body background: `#07111f`. The radial gradient moves into the tint layers.
  - Hide `.lbl` at ≤ 780 px.
- [ ] **Step 4:** Add the Task 3 Step 6 audio asserts to `check.mjs`, and also:
  - `#sound` is inside `header`.
  - `aria-pressed` is `"false"` on first load.
  - No request to `/sounds/` was made before clicking `#sound`.
  - After clicking, `localStorage['ambience-sound'] === '1'`.
- [ ] **Step 5:** Run `npm run build`, `npm test`, then `npx vite preview --port 4173` and `node check.mjs`. Expected: all pass. Look at `check-wide.png` and `check-phone.png`: header and panels readable, scene visible.
- [ ] **Step 6:** Commit "feat: page follows selected place's weather with sound toggle".

### Task 6: Card art follows each place's weather

**Files:**
- Modify: `main.tsx` (cards), `style.css` (remove `.rain`, `.night .art` and the `fall` keyframes), `ambience/ambience.css` (add card rules)

- [ ] **Step 1:**
  - Each card gets `data-wx={kindOf(c.weather_code, c.is_day)}` once data exists, and a `<div className="wx-over"/>` right after `.art`.
  - Remove the `.rain` element and the `night` class logic.
- [ ] **Step 2:** Port every `.card[data-wx=…]` rule, the `.wx-over` rules, and the `glow`/`drift`/`pour`/`strike` keyframes from `proto/fx.css` verbatim. Under reduced motion, also remove the `strike` animation on `.art`.
- [ ] **Step 3:** In `check.mjs`, assert that each Vietnam card's `data-wx` equals `kindOf` of its own data. Read it from the card's label via `labelOf`, or expose the kind on `window.__wx` in debug mode. Also assert that selecting another card does not change the other cards' `data-wx`.
- [ ] **Step 4:** Build, preview, run `node check.mjs`, and check the screenshots against the prototype screenshots (cards dimmed and cold in rain, warm in sun).
- [ ] **Step 5:** Commit "feat: card art reflects each place's weather".

### Task 7: Remove the prototype and final check

**Files:**
- Delete: `proto.html`, `proto/`, `public/proto-sounds/`
- Modify: `check.mjs` (remove any proto references)

- [ ] **Step 1:** Delete the prototype files. Then `grep -r "proto" --include=*.ts* --include=*.css --include=*.mjs .` (excluding `node_modules` and `docs`). Expected: no hits.
- [ ] **Step 2:** Run `npm test`, `npm run build`, preview, and `node check.mjs`. Expected: all pass with no console errors. The `dist/` size grows by under 200 KB excluding `sounds/`.
- [ ] **Step 3:** Manual QA list for the owner:
  - Sound on: rain and birds loop smoothly.
  - Thunder follows a flash.
  - Switching tabs keeps audio playing.
  - Reduced-motion setting leaves only the tint.
- [ ] **Step 4:** Commit "chore: remove weather prototype".
