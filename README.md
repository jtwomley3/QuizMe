# QuizMe

A 100% offline-first mobile learning and tabletop game app for **Kids (8+)**, **Teens (13+)**, and **Adults**—built with React Native (Expo) + TypeScript, featuring a unified playful Duolingo-inspired design, local family profiles, spaced repetition, and automated Android `.apk` builds via GitHub Actions.

## V1 Activities

1. **Math Flash Cards** — `+`, `−`, `×`, `÷`, and Mixed modes with Flip, Multiple Choice, and Number Pad inputs plus a 12×12 Multiplication Mastery Grid.
2. **State Capitals Flash Cards** — All 50 US states (State ↔ Capital), region filters, mini silhouettes, and fun memory hooks.
3. **Name the States on a Map** — Interactive zoomable/pannable US vector map with Alaska & Hawaii insets, Tap-to-Find and Identify modes.
4. **Name the Countries on a Map** — Interactive zoomable/pannable World vector map with continent framing and microstate pin markers.
5. **Landmarks & Natural Wonders** — Famous landmarks and natural wonders across both Map Pinpoint and Trivia modes.
6. **Target Numbers** — Combine 4 tiles with `+ − × ÷` to hit target numbers (Make 10 / 12 / 15 / 24 / 36+) with a built-in solver & hints.
7. **Telling Time & Counting Money** — Interactive SVG analog clock (read, set, elapsed time) and US coins/bills (count, build exact amounts, making change).
8. **Mini-Sudoku** — 4×4, 6×6, and 9×9 unique-solution puzzles with pencil notes and smart hints.
9. **Timeline Sorter** — Order historical events, inventions, and breakthroughs chronologically across themed decks.
10. **Tabletop Chess (2 Human Players)** — Full official chess rules engine designed to sit flat between two players with Black's pieces and HUD rotated 180°, adaptive full-screen tablet board, and screen keep-awake during play.
11. **Play Nine (Card Games)** — Official 108-card Golf card game (Solo vs. Bots or 2–4 player Pass & Play, 3 or 9 holes, column pair cancellations, −5 Hole-in-One cards, and multi-column bonuses).
12. **Rook (Card Games)** — 45-card Partnership Rook with bidding, 5-card Nest discard, trump declaration, Rook Bird (highest trump, 20 pts), and AI partner/opponents.
13. **Solitaire (Card Games)** — Classic Klondike Solitaire (Draw 1 & Draw 3) with smart double-tap auto-move, hints, undo, and one-tap auto-complete.

## Local Development

```bash
npm install
npm start          # Preview on Android phone via Expo Go or press 'w' for web
npm test           # Run unit test suite
npx tsc --noEmit   # TypeScript type check
```

## Building an Android APK with GitHub Actions

Push this repository to GitHub and the workflow in `.github/workflows/android-apk.yml` will automatically:
1. Run TypeScript checks and Jest unit tests.
2. Run `npx expo prebuild --platform android` to generate the native Gradle project.
3. Build a sideloadable Android release `.apk` (`QuizMe-android-apk`) available under the **Actions** tab artifacts.

*(Optional)* For Play Store signing later, add repository secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD`.
