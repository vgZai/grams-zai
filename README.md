# Gram (grams-zai)

Personal protein study log. Live: https://grams-zai.grok.me

Most of the app is client-only (Zustand + `localStorage`). The **one server call** is food analysis.

## Run locally

```bash
npm install
# set XAI_API_KEY in the environment for Analyze (never commit it)
npm run dev
```

Dev expects port 8080 in the Grok Build sandbox. Locally any port is fine if you change the script.

## Server: `estimateFood`

Source: [`src/lib/estimate.ts`](src/lib/estimate.ts)

Analyze sends `{ text, imageDataUrls[] }` (0–2 JPEG data URLs). The handler calls xAI with the app owner's `XAI_API_KEY` and returns a structured `Estimate`.

### Model (do not casually change)

- **`grok-4.3`** with `reasoning_effort: "low"`
- Temperature `0.2`, `max_tokens` 500
- Trial after `grok-4.20-non-reasoning` (~2s). Unconstrained 4.3 / 4.5 / 4.6 were ~7–11s because they overthought household portions. 4.3 supports `none`, `low`, `medium`, `high`, `xhigh`; `low` is also its default. Drop to `none` if this still feels slow.

### Response format

1. Prefer `json_schema` (`protein_gram_estimate`, strict).
2. If that call fails, retry as plain JSON (no schema).
3. Parse + clamp grams to 1 decimal. Calories are not requested as a calculation.

### Nutrition rules (prompt)

These are easy to lose and they change estimates:

1. **A readable nutrition label wins over the model and over 4/4/9.** The model only copies the printed per-serving protein, carbs, fat, and calories. It does not scale them. `servings` is how many of that serving were eaten (`0.5` for half).
2. [`resolveLoggedNutrition`](src/lib/macros.ts) does the arithmetic. With a label: grams and calories are the printed numbers times `servings`. A printed calorie of 0 is kept only when `fromLabel` is true and every label number is 0 (water). If the label has macros but no calorie number, calories fall back to 4/4/9 on the scaled grams.
3. With no label, the model estimates protein, carbs, and fat for the amount eaten. Calories are `caloriesFromMacros`: `protein×4 + carbs×4 + fat×9`. Manual, Review, and Edit use that same function when the user changes a gram field, so an edit replaces the label calorie.
4. Prefer USDA FoodData Central household measures when there is no label.
5. Typical edible amounts in the prompt: large egg 50g; cooked chicken thigh with skin ~110g; palm of meat ~85–110g; handful of berries ~40g; whey scoop ~30g.
6. Conservative on protein if the portion is unclear. Guesses go in `assumptions`, not fake precision.
7. Up to two photos = one sitting (two angles, or plate + label). Combine mixed plates into one named meal.
8. `notes`: one sentence. `assumptions`: short, max 4 in the prompt (parser keeps 6).

### Photo pipeline (client, but it is the model input)

[`src/lib/photo.ts`](src/lib/photo.ts)

- Analysis JPEG: longest edge **768**, quality **0.72**, white canvas behind
- Log thumbnail: 180 @ 0.62

Shrinking before upload is load-bearing for speed and cost. Don't send full camera files. The server still refuses anything that is not a JPEG data URL, a note over 1,000 characters, a third photo, or a single photo over 8 MB. A `429` or `500` from xAI is not retried. The no-schema retry runs only when the structured response itself is rejected.

## Not server

| Path | Behavior |
|------|----------|
| Manual Entry | Client only. Calories = 4/4/9. No model. |
| Daily protein target | `localStorage` (`gram-study-log` v3), same store as the log |
| Log / edit / delete | Client. Tapping a row reopens the review sheet |
| Remaining vs over | Remaining (short of target) = red; over = green |

## Store

`localStorage` key `gram-study-log`, persist version **3**. Entries are not capped. A JPEG thumbnail is kept for 30 days, then dropped so the text log can stay. Fields include carbs/fat, `userEdited`, `identifiedFrom`, `photoTextAgreement`. Clearing site data wipes the log and the target.

There is no cloud account. Move phones with **Backup** → `gram-backup.json` (AirDrop / Drive / mail) → **Restore** on the new phone. CSV is spreadsheet-only, not a restore. Restore accepts only a file whose `app` is `gram`. Entries merge by id: new meals are added, and a meal already on the phone is replaced when the file’s copy differs. Meals that exist only on the phone stay. A protein target in the file replaces the one on the phone; a file with no target leaves it alone.

Logging works on past days too. The entry stays on the day you're viewing. Today stamps the real clock and shows no time field. A past day asks for a time: 8:00 on an empty day, then four hours after the latest backfilled row; if that day already has a live entry, the default is the current clock on that date. `backfilled` marks rows that were logged after the day.

## Product identity

- In-app name: **Gram**. Publish slug: `grams-zai`.
- Paper `#ebe1cd`, cards `#f5eee0`. Forest `#214c3b`, manual blue `#24556b`, danger `#8f2d2d`. Don't touch those accents when shifting paper.
- PWA icons: stacked **GR/AM**. Share card: `public/og.jpg`. X: `public/x-banner.jpg`.

## If analysis feels wrong

1. Confirm live is this repo (don't fork a new slug).
2. Check `model` is `grok-4.3` and `reasoning_effort` is `low`.
3. Check a readable label still wins: `resolveLoggedNutrition` multiplies the printed numbers by `servings` and does not run 4/4/9 when `labelCalories` is set.
4. Server prompt changes need a republish; client UI does too, but a stale server function will keep old calorie math.
