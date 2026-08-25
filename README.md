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

- **`grok-4.20-non-reasoning`**
- Temperature `0.2`, `max_tokens` 500
- Chosen after a latency audit: ~2s vs ~7–11s on 4.3 / 4.5 / 4.6. Speed wins for logging on the go. Later models overthink household portions.

### Response format

1. Prefer `json_schema` (`protein_gram_estimate`, strict).
2. If that call fails, retry as plain JSON (no schema).
3. Parse + clamp grams to 1 decimal. Calories integer.

### Nutrition rules (prompt)

These are easy to lose and they change estimates:

1. **Nutrition-facts label is source of truth.** If calories are printed, use them (scaled to the amount eaten the same way macros are scaled). Do **not** "fix" labeled kcal with 4/4/9. Labels often disagree because of fiber, sugar alcohols, and rounding.
2. **4/4/9 only when there is no labeled calorie number:** `protein×4 + carbs×4 + fat×9`. The server also applies this if the model returns `calories <= 0`.
3. Macros are grams **for the amount eaten**, not per 100g.
4. Prefer USDA FoodData Central household measures when there is no label.
5. Typical edible amounts in the prompt: large egg 50g; cooked chicken thigh with skin ~110g; palm of meat ~85–110g; handful of berries ~40g; whey scoop ~30g.
6. Conservative on protein if the portion is unclear. Guesses go in `assumptions`, not fake precision.
7. Up to two photos = one sitting (two angles, or plate + label). Combine mixed plates into one named meal.
8. `notes`: one sentence. `assumptions`: short, max 4 in the prompt (parser keeps 6).

### Photo pipeline (client, but it is the model input)

[`src/lib/photo.ts`](src/lib/photo.ts)

- Analysis JPEG: longest edge **768**, quality **0.72**, white canvas behind
- Log thumbnail: 180 @ 0.62

Shrinking before upload is load-bearing for speed and cost. Don't send full camera files.

## Not server

| Path | Behavior |
|------|----------|
| Manual Entry | Client only. Calories = 4/4/9. No model. |
| Daily protein target | `localStorage` (`gram-study-log` v2), same store as the log |
| Log / edit / delete | Client. Tapping a row reopens the review sheet |
| Remaining vs over | Remaining (short of target) = red; over = green |

## Store

`localStorage` key `gram-study-log`, persist version **2**, max **120** entries. Fields include carbs/fat, `userEdited`, `identifiedFrom`, `photoTextAgreement`. Clearing site data wipes the log and the target.

## Product identity

- In-app name: **Gram**. Publish slug: `grams-zai`.
- Paper `#ebe1cd`, cards `#f5eee0`. Forest `#214c3b`, manual blue `#24556b`, danger `#8f2d2d`. Don't touch those accents when shifting paper.
- PWA icons: stacked **GR/AM**. Share card: `public/og.jpg`. X: `public/x-banner.jpg`.

## If analysis feels wrong

1. Confirm live is this repo (don't fork a new slug).
2. Check `model` is still `grok-4.20-non-reasoning`.
3. Check the SYSTEM string still has **labeled calories beat 4/4/9**.
4. Server prompt changes need a republish; client UI does too, but a stale server function will keep old calorie math.
