# 🐱 Mochi — desktop cat for any tab

A browser extension that drops a gravity-having cat onto **every website**. It roams
the page, you can lift & toss it, feed it, pet it, and have it summarize text — all
running locally, no network, no special permissions.

## Install (Chrome / Edge / Brave — unpacked)

1. Open `chrome://extensions`
2. Toggle **Developer mode** (top-right) on
3. Click **Load unpacked**
4. Select the `extension/` folder
5. Open any website — Mochi appears in the corner.

To update after edits: hit the **↻ reload** icon on the extension card.

## What Mochi does

- **Roams + gravity** — walks, falls, bounces, eyes follow your cursor, blinks, meows.
- **Lift & toss** — drag it with your cursor; fling it and it flies with momentum.
- **Click → menu** — Summarize · Pet (hearts) · Play (zoomies) · Say something.
- **Feed** — drag 🍣 / 🐟 / 🥛 from the tray onto the cat.
- **Mood meters** (bottom-left) — hunger drains over time; feeding & petting refill;
  the face turns happy/sad to match.
- **Summarize** — select text on the page, click the cat → Summarize, and it pulls
  your selection in automatically. Picks the most important original sentences.
- **× on the Happy bar** hides Mochi for that page (reload to bring it back).

## Notes on design

- **Manifest V3, zero permissions.** It only injects CSS/JS — no host data is read or
  sent anywhere.
- **Summarizer is pure JavaScript** (extractive sentence-ranking). The old in-browser
  neural model was dropped because MV3 forbids remote code and most sites' CSP would
  block the CDN. The trade-off: it selects key sentences rather than rephrasing, but it's
  instant and works offline on every site.
- All UI lives under `#mochi-root` and is scoped so it can't break host-page styles.

## Files

| file | role |
|------|------|
| `manifest.json` | MV3 config, injects on `<all_urls>` |
| `content.css`   | all cat + UI styles, scoped under `#mochi-root` |
| `content.js`    | physics, interactions, summarizer |
| `icon128.png`   | toolbar / store icon |

The original standalone playground still lives at `../index.html`.
