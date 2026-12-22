# FormFit

A **100% deterministic, zero-AI-at-runtime** qualitative YouTube workout finder built with React, TypeScript, Tailwind CSS, Framer Motion, Capacitor (Android), and an offline Python indexer.

Instead of clickbait thumbnails, view counts, or endless scrolling feeds, you select real physical constraints and immediately get **only the Top 3 best-matched workouts** rendered as calm "nutrition labels" — complete with active workout ratio, exact start timestamp, detected move preview, and full exclusion transparency.

---

## Repository Structure

```text
FormFit/
├── frontend/                  # React 18 + TypeScript + Vite + Tailwind + Framer Motion + Capacitor Android
│   ├── src/
│   │   ├── components/        # TopAppBar, FilterChip, BottomSheet, WorkoutCard, drawers, snackbar
│   │   ├── views/             # SetupView, ShortlistView, PlayerView
│   │   ├── engine/            # Deterministic ranker (ranker.ts) & localStorage helpers (storage.ts)
│   │   ├── hooks/             # System / Light / Dark tri-state theme hook
│   │   ├── data/catalog.json  # Curated seed catalog (40 workouts across 10 vetted channels)
│   │   └── types/workout.ts   # Shared schema matching the offline indexer
│   ├── android/               # Capacitor 7 Android project (edge-to-edge safe margins + @capacitor/app back stack)
│   └── capacitor.config.ts
└── indexer/                   # Offline Python 3 catalog builder
    ├── build_catalog.py       # YouTube Data API v3 + SponsorBlock + transcript + negation-aware matcher
    ├── channels.json          # Whitelist of 10 vetted fitness channels
    ├── exercise_taxonomy.json # 199 exercises mapped to joint, jumping, noise, wrist & equipment attributes
    ├── requirements.txt
    └── .env.example
```

---

## Key Features

- **Deterministic Local Ranking (<5ms):** Hard-filters duration (±3 min), goal, equipment, active ratio, coaching style, and physical constraints (`Knee-Friendly`, `No Jumping`, `Silent / Apt`, `No Wrist Load`, `Beginner Safe`). Weights channel credibility tier, active workout ratio, like-to-view repeat proxy, comment lexicon score, and local post-workout check-ins.
- **Top 3 Shortlist with Creator Diversity:** Returns up to 3 distinct creators/styles as calm Nutrition Label cards, with an expandable move preview and a **Load 3 more** pill when additional matches pass.
- **Exclusion Transparency Drawer:** *"Why others were hidden"* lists filtered-out videos with exact, deduplicated deterministic reasons (e.g., detected high-impact moves at exact timestamps or low active ratio due to extended intro talking).
- **Material Design 3 Tonal Palette (Light / Dark / System):** Custom Monochrome + Warm Stone (Light) and Obsidian + Soft Sage (Dark) CSS tokens, Poppins + Inter (`tabular-nums`), tactile chip animations, spring-animated modal bottom sheets, and `prefers-reduced-motion` support.
- **Unified Back Button & Gesture Support:** Synchronizes screen and modal sheet navigation with the Browser History API (`pushState` / `popstate`) and `@capacitor/app` (`backButton` via AndroidX `OnBackPressedDispatcher`), closing open sheets first before stepping back between screens.
- **Android 15 Edge-to-Edge Safe Layout:** Uses Capacitor's `adjustMarginsForEdgeToEdge: 'force'` plus native light/dark `windowBackground` and `WindowInsetsControllerCompat` so top/bottom bars never overlap the status bar or gesture pill.

---

## Quick Start

### 1. Run the Web App
```bash
cd frontend
npm install
npm run dev
```

### 2. Build for Production
```bash
cd frontend
npm run build
```

### 3. Build the Android APK
Requires Java 21 and Android SDK (API 35 / build-tools 35.0.0).
```bash
cd frontend
npm install
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```
The compiled debug APK is written to `frontend/android/app/build/outputs/apk/debug/app-debug.apk`.

### 4. Refresh the Workout Catalog (Offline Python Indexer)
The included `frontend/src/data/catalog.json` is a curated seed catalog of 40 workouts with placeholder YouTube IDs. To populate live YouTube IDs, chapters, transcripts, and SponsorBlock segments:
```bash
cd indexer
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Add your YOUTUBE_API_KEY in .env

# Run offline negation-aware parser & schema validation tests
python3 build_catalog.py --dry-run

# Fetch live data and write catalog.json
python3 build_catalog.py --output ../frontend/src/data/catalog.json
```
