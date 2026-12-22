# FormFit Offline Indexer

A deterministic, zero-AI Python pipeline that fetches uploads from vetted YouTube fitness channels and outputs a schema-validated `catalog.json` directly into `/frontend/src/data/catalog.json`.

## Files
- `channels.json` — Whitelist of 10 vetted fitness channels with static credibility tiers and default coaching styles.
- `exercise_taxonomy.json` — 160+ exercises mapped to biomechanical attributes (`knee_stress`, `jumping`, `noisy`, `wrist_load`, `beginner_unsafe`, `equipment_required`).
- `build_catalog.py` — Offline indexer using low-quota YouTube Data API v3 endpoints (`playlistItems.list`, `videos.list`, `commentThreads.list`), SponsorBlock segments (`intro`, `sponsor`, `outro`), `youtube-transcript-api`, and clause-scoped negation-aware regex matching.

## Setup
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Add your YOUTUBE_API_KEY in .env
```

## Offline Test Mode (`--dry-run`)
Verifies the negation-aware regex matcher (e.g., `"no jumping, zero burpees"` vs `"No burpees, 10 jump squats"`), chapter parser, SponsorBlock active ratio calculation, comment lexicon scoring, and `catalog.json` schema validation without calling any external APIs:
```bash
python3 build_catalog.py --dry-run
```

## Live Indexing
```bash
python3 build_catalog.py --output ../frontend/src/data/catalog.json
```

### API Quota Efficiency
Instead of `search.list` (100 units/call), this script resolves each channel's uploads playlist (`UC...` → `UU...`) and calls:
- `playlistItems.list` (1 unit/channel)
- `videos.list` batched up to 50 IDs (1 unit/channel)
- `commentThreads.list` (1 unit/video)
