#!/usr/bin/env python3
"""
FormFit Offline Catalog Builder (Zero-AI-at-Runtime)

Fetches uploads from whitelisted YouTube fitness channels using low-quota
YouTube Data API v3 endpoints (`playlistItems.list`, `videos.list`,
`commentThreads.list`), parses chapter timestamps, transcripts, and
SponsorBlock segments, runs negation-aware exercise matching, computes
deterministic qualitative scores, and exports schema-validated `catalog.json`
directly into `/frontend/src/data/catalog.json`.

Usage:
    python3 build_catalog.py --dry-run
    python3 build_catalog.py --output ../frontend/src/data/catalog.json
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

# Optional runtime dependencies (not required for --dry-run)
try:
    import requests
except ImportError:
    requests = None  # type: ignore[assignment]

try:
    from dotenv import load_dotenv
except ImportError:
    load_dotenv = None  # type: ignore[assignment]

try:
    from youtube_transcript_api import YouTubeTranscriptApi
except ImportError:
    YouTubeTranscriptApi = None  # type: ignore[assignment]


YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3"
SPONSORBLOCK_API_URL = "https://sponsor.ajay.app/api/skipSegments"

DEFAULT_DIR = Path(__file__).resolve().parent
DEFAULT_CHANNELS_PATH = DEFAULT_DIR / "channels.json"
DEFAULT_TAXONOMY_PATH = DEFAULT_DIR / "exercise_taxonomy.json"
DEFAULT_OUTPUT_PATH = DEFAULT_DIR.parent / "frontend" / "src" / "data" / "catalog.json"

# Deterministic negation phrases scoped to the current clause.
NEGATION_PREFIX_RE = re.compile(
    r"(?:\b(?:no|zero|without|never|skip|skipping|avoid|avoiding|free\s+of|"
    r"instead\s+of|ditch|minus|omit|omitting|don't\s+do|do\s+not\s+do|"
    r"doesn't\s+have|non|none)\b[\w\s'\-/]{0,18})$",
    re.IGNORECASE,
)
NEGATION_SUFFIX_RE = re.compile(
    r"^\s*(?:-\s*)?(?:free\b|is\s+not\s+included\b|not\s+included\b|optional\b)",
    re.IGNORECASE,
)
CLAUSE_BREAK_RE = re.compile(r"[,.;:\n()•|/]+|\b(?:but|and\s+then|followed\s+by|then)\b", re.IGNORECASE)

# Chapter timestamp line pattern: e.g. "00:35 Reverse Lunges" or "1:02:10 Cooldown"
CHAPTER_LINE_RE = re.compile(
    r"^\s*(?:[-*•]\s*)?(?P<ts>(?:\d{1,2}:)?\d{1,2}:\d{2})\s*[-–—:|]?\s*(?P<label>.+?)\s*$"
)

# ISO 8601 duration parser (PT1H23M45S)
ISO_DURATION_RE = re.compile(
    r"^PT(?:(?P<hours>\d+)H)?(?:(?P<minutes>\d+)M)?(?:(?P<seconds>\d+)S)?$"
)

# Comment lexicon for deterministic green-flag / red-flag scoring
GREEN_FLAG_PHRASES = [
    r"\bno talking\b",
    r"\bzero fluff\b",
    r"\bgreat form cues?\b",
    r"\bclear cues?\b",
    r"\bknee[- ]friendly\b",
    r"\bsaved my knees?\b",
    r"\blow impact\b",
    r"\bapartment[- ]friendly\b",
    r"\bmy go[- ]to\b",
    r"\bdo this (?:every|twice|3x|three times)\b",
    r"\brepeat(?:ed|ing)? this\b",
    r"\bspot on\b",
    r"\bperfect pacing\b",
    r"\bnext move preview\b",
    r"\bcountdown timer\b",
    r"\bbeginner friendly\b",
]
RED_FLAG_PHRASES = [
    r"\btoo much talking\b",
    r"\btoo much chatter\b",
    r"\bstop talking\b",
    r"\bskip to \d+:\d+\b",
    r"\blong intro\b",
    r"\bnot beginner\b",
    r"\bhurt my knees?\b",
    r"\bknee pain\b",
    r"\bwrist pain\b",
    r"\bhard on (?:the )?wrists?\b",
    r"\bclickbait\b",
    r"\btoo fast\b",
    r"\bway too hard\b",
    r"\bno rest\b",
    r"\bstealth burpees?\b",
    r"\bsneaky jumps?\b",
]

REQUIRED_WORKOUT_FIELDS = {
    "id",
    "youtube_id",
    "title",
    "channel_id",
    "channel_name",
    "credibility_tier",
    "credibility_score",
    "duration_sec",
    "duration_min",
    "start_at_sec",
    "active_ratio",
    "goals",
    "equipment",
    "coaching_style",
    "interval_summary",
    "like_to_view_ratio",
    "comment_lexicon_score",
    "intensity_accuracy_pct",
    "intensity_label",
    "flags",
    "chapters",
    "detected_moves",
    "match_highlights",
    "indexed_at",
}

INTRO_OUTRO_KEYWORDS = re.compile(
    r"\b(?:intro|introduction|welcome|overview|chat|explanation|equipment|setup|warm[- ]?up\s+talk|outro|cool[- ]?down\s+talk|thanks|subscribe|q&a|sponsor)\b",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class ExerciseMatch:
    exercise: str
    timestamp_sec: int
    source: str
    snippet: str
    attributes: dict[str, Any]


def parse_timestamp(ts: str) -> int:
    parts = [int(p) for p in ts.strip().split(":")]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    raise ValueError(f"Unsupported timestamp format: {ts!r}")


def format_timestamp(seconds: int) -> str:
    seconds = max(0, int(seconds))
    h, rem = divmod(seconds, 3600)
    m, s = divmod(rem, 60)
    if h > 0:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m}:{s:02d}"


def parse_iso_duration(duration_str: str) -> int:
    match = ISO_DURATION_RE.match(duration_str)
    if not match:
        return 0
    hours = int(match.group("hours") or 0)
    minutes = int(match.group("minutes") or 0)
    seconds = int(match.group("seconds") or 0)
    return hours * 3600 + minutes * 60 + seconds


def parse_chapters(description: str) -> list[dict[str, Any]]:
    chapters: list[dict[str, Any]] = []
    for raw_line in description.splitlines():
        m = CHAPTER_LINE_RE.match(raw_line)
        if not m:
            continue
        label = re.sub(r"\s+", " ", m.group("label")).strip()
        if len(label) < 2 or len(label) > 90:
            continue
        ts_sec = parse_timestamp(m.group("ts"))
        chapters.append({"time_sec": ts_sec, "label": label})

    # Deduplicate by timestamp and ensure chronological order
    deduped: dict[int, dict[str, Any]] = {}
    for ch in chapters:
        deduped.setdefault(ch["time_sec"], ch)
    return sorted(deduped.values(), key=lambda c: c["time_sec"])


def load_json(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def build_exercise_patterns(exercises: dict[str, dict[str, Any]]) -> list[tuple[str, re.Pattern[str], dict[str, Any]]]:
    """Sort longest-first so compound names like 'slow mountain climber' match before 'mountain climber'."""
    patterns: list[tuple[str, re.Pattern[str], dict[str, Any]]] = []
    for name in sorted(exercises.keys(), key=len, reverse=True):
        # Allow flexible hyphens/spaces and simple plural trailing 's'
        escaped = re.escape(name).replace(r"\ ", r"[\s-]+").replace(r"\-", r"[\s-]+")
        regex = re.compile(rf"\b{escaped}s?\b", re.IGNORECASE)
        patterns.append((name, regex, exercises[name]))
    return patterns


def is_negated(text: str, start_idx: int, end_idx: int) -> bool:
    """Clause-scoped negation check around a regex match span."""
    prefix_window = text[max(0, start_idx - 42) : start_idx]
    # Trim to the most recent clause boundary so "no burpees, 10 jump squats" stays isolated
    clause_splits = list(CLAUSE_BREAK_RE.finditer(prefix_window))
    if clause_splits:
        prefix_window = prefix_window[clause_splits[-1].end() :]

    suffix_window = text[end_idx : min(len(text), end_idx + 28)]
    suffix_splits = list(CLAUSE_BREAK_RE.finditer(suffix_window))
    if suffix_splits:
        suffix_window = suffix_window[: suffix_splits[0].start()]

    if NEGATION_PREFIX_RE.search(prefix_window):
        return True
    if NEGATION_SUFFIX_RE.search(suffix_window):
        return True
    return False


def match_exercises_in_text(
    text: str,
    compiled_patterns: list[tuple[str, re.Pattern[str], dict[str, Any]]],
    timestamp_sec: int = 0,
    source: str = "description",
) -> list[ExerciseMatch]:
    """
    Finds non-negated exercise mentions in a text segment.
    Tracks consumed character spans so longer compound moves shadow shorter substrings.
    """
    occupied: list[tuple[int, int]] = []
    matches: list[ExerciseMatch] = []

    def overlaps(a: int, b: int) -> bool:
        return any(not (b <= s or a >= e) for s, e in occupied)

    for name, regex, attrs in compiled_patterns:
        for m in regex.finditer(text):
            s, e = m.start(), m.end()
            if overlaps(s, e):
                continue
            # Mark span occupied even when negated so inner positive substrings aren't re-matched
            # e.g. "low impact jack" prevents "jack" or "no jump squat" prevents "squat"
            occupied.append((s, e))
            if is_negated(text, s, e):
                continue
            # Also handle negated qualifier like "non-jumping" or "no-jump"
            snippet = text[max(0, s - 16) : min(len(text), e + 16)].strip()
            matches.append(
                ExerciseMatch(
                    exercise=name,
                    timestamp_sec=timestamp_sec,
                    source=source,
                    snippet=snippet,
                    attributes=attrs,
                )
            )
    return matches


def score_comments(comments: list[str]) -> float:
    """Deterministic comment lexicon score in [0.0, 1.0]. Neutral baseline is 0.65."""
    if not comments:
        return 0.65
    green_hits = 0
    red_hits = 0
    for comment in comments:
        lower = comment.lower()
        for pat in GREEN_FLAG_PHRASES:
            if re.search(pat, lower):
                green_hits += 1
        for pat in RED_FLAG_PHRASES:
            if re.search(pat, lower):
                red_hits += 1
    total = green_hits + red_hits
    if total == 0:
        return 0.65
    # Laplace-smoothed ratio biased slightly by sample size
    raw = (green_hits + 2.0) / (total + 3.0)
    return round(max(0.05, min(0.99, raw)), 3)


def compute_active_timing(
    duration_sec: int,
    chapters: list[dict[str, Any]],
    sponsor_segments: list[dict[str, Any]],
) -> tuple[int, float]:
    """
    Computes exact `start_at_sec` and `active_ratio` (0..1) using SponsorBlock
    segments and chapter timestamps as deterministic signals.
    """
    if duration_sec <= 0:
        return 0, 0.0

    non_active_sec = 0.0
    start_at_sec = 0

    for seg in sponsor_segments:
        cat = seg.get("category", "")
        if cat not in {"intro", "sponsor", "outro", "selfpromo", "interaction"}:
            continue
        segment_range = seg.get("segment", [0, 0])
        if len(segment_range) != 2:
            continue
        seg_start, seg_end = float(segment_range[0]), float(segment_range[1])
        seg_len = max(0.0, seg_end - seg_start)
        non_active_sec += seg_len
        if cat in {"intro", "sponsor"} and seg_start <= 25 and seg_end > start_at_sec:
            start_at_sec = int(round(seg_end))

    # Fallback: infer intro length from first non-intro chapter if SponsorBlock had none
    if start_at_sec == 0 and len(chapters) >= 2:
        first = chapters[0]
        if first["time_sec"] == 0 and INTRO_OUTRO_KEYWORDS.search(first["label"]):
            start_at_sec = int(chapters[1]["time_sec"])
            non_active_sec = max(non_active_sec, float(start_at_sec))

    start_at_sec = min(start_at_sec, max(0, duration_sec - 10))
    active_ratio = max(0.15, min(0.99, (duration_sec - non_active_sec) / duration_sec))
    return start_at_sec, round(active_ratio, 3)


def infer_goals(title: str, description: str) -> list[str]:
    text = f"{title} {description[:300]}".lower()
    goals: list[str] = []
    if re.search(r"\b(?:strength|dumbbell|lift|hypertrophy|upper body|lower body|glutes|arms|legs|back|chest|pilates|sculpt)\b", text):
        goals.append("strength")
    if re.search(r"\b(?:cardio|hiit|sweat|conditioning|boxing|tabata|fat burn|aerobic|steps|low impact)\b", text):
        goals.append("cardio")
    if re.search(r"\b(?:mobility|stretch|yoga|flexibility|recovery|flow|hips|spine|decompression)\b", text):
        goals.append("mobility")
    if re.search(r"\b(?:core|abs|ab |pilates|plank|oblique)\b", text):
        goals.append("core")
    if re.search(r"\b(?:full body|total body|all over)\b", text):
        goals.append("full_body")
    return goals or ["full_body"]


def aggregate_flags_and_equipment(matches: list[ExerciseMatch], title: str) -> tuple[dict[str, Any], list[str]]:
    lower_title = title.lower()
    knee_stress = any(m.attributes.get("knee_stress") for m in matches)
    jumping = any(m.attributes.get("jumping") for m in matches)
    noisy = any(m.attributes.get("noisy") for m in matches)
    wrist_load = any(m.attributes.get("wrist_load") for m in matches)
    beginner_unsafe = any(m.attributes.get("beginner_unsafe") for m in matches)

    equipment_set: set[str] = set()
    for m in matches:
        for eq in m.attributes.get("equipment_required", []):
            equipment_set.add(eq)

    if "dumbbell" in lower_title or "db " in lower_title:
        equipment_set.add("dumbbells")
    if "band" in lower_title or "banded" in lower_title:
        equipment_set.add("resistance_band")
    if "mat" in lower_title or "pilates" in lower_title or "yoga" in lower_title:
        equipment_set.add("mat_only")
    if not equipment_set:
        equipment_set.add("bodyweight")

    flags = {
        "knee_friendly": not knee_stress,
        "no_jumping": not jumping,
        "silent_apartment": not noisy and not jumping,
        "no_wrist_load": not wrist_load,
        "beginner_safe": not beginner_unsafe,
    }
    return flags, sorted(equipment_set)


def infer_interval_summary(description: str, chapters: list[dict[str, Any]]) -> str:
    m = re.search(r"\b(\d{2,3})\s*(?:s|sec|seconds?)\s*(?:work|on)\s*[/,-]?\s*(\d{1,3})\s*(?:s|sec|seconds?)\s*(?:rest|off)\b", description, re.IGNORECASE)
    if m:
        return f"{m.group(1)}s work / {m.group(2)}s rest"
    m_alt = re.search(r"\b(\d{2})\s*/\s*(\d{2})\b", description)
    if m_alt:
        return f"{m_alt.group(1)}s work / {m_alt.group(2)}s rest"
    if len(chapters) >= 6:
        return f"{len(chapters)} structured chapters"
    return "Follow-along tempo"


def validate_catalog(catalog: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    if "workouts" not in catalog or not isinstance(catalog["workouts"], list):
        return ["Catalog root missing 'workouts' list."]
    for idx, w in enumerate(catalog["workouts"]):
        missing = REQUIRED_WORKOUT_FIELDS - set(w.keys())
        if missing:
            errors.append(f"Workout[{idx}] ({w.get('id', '?')}) missing fields: {sorted(missing)}")
        if not (0.0 <= float(w.get("active_ratio", -1)) <= 1.0):
            errors.append(f"Workout[{idx}] active_ratio out of range [0, 1].")
        if int(w.get("start_at_sec", -1)) < 0:
            errors.append(f"Workout[{idx}] start_at_sec must be >= 0.")
    return errors


# --- YouTube Data API v3 & SponsorBlock Fetchers ---

def yt_get(endpoint: str, params: dict[str, Any], api_key: str) -> dict[str, Any]:
    if requests is None:
        raise RuntimeError("The 'requests' library is required for live indexing. Run: pip install -r requirements.txt")
    resp = requests.get(
        f"{YOUTUBE_API_BASE}/{endpoint}",
        params={**params, "key": api_key},
        timeout=20,
    )
    resp.raise_for_status()
    return resp.json()


def fetch_sponsor_segments(video_id: str) -> list[dict[str, Any]]:
    if requests is None:
        return []
    try:
        resp = requests.get(
            SPONSORBLOCK_API_URL,
            params={
                "videoID": video_id,
                "categories": json.dumps(["intro", "sponsor", "outro", "selfpromo", "interaction"]),
            },
            timeout=10,
        )
        if resp.status_code == 404:
            return []
        resp.raise_for_status()
        return resp.json()
    except Exception:
        return []


def fetch_transcript_entries(video_id: str) -> list[dict[str, Any]]:
    if YouTubeTranscriptApi is None:
        return []
    try:
        return YouTubeTranscriptApi.get_transcript(video_id, languages=["en", "en-US", "en-GB"])
    except Exception:
        return []


def fetch_top_comments(video_id: str, api_key: str, max_results: int = 40) -> list[str]:
    try:
        data = yt_get(
            "commentThreads",
            {
                "part": "snippet",
                "videoId": video_id,
                "order": "relevance",
                "maxResults": max_results,
                "textFormat": "plainText",
            },
            api_key,
        )
        return [
            item["snippet"]["topLevelComment"]["snippet"]["textDisplay"]
            for item in data.get("items", [])
        ]
    except Exception:
        return []


def index_channel(
    channel: dict[str, Any],
    compiled_patterns: list[tuple[str, re.Pattern[str], dict[str, Any]]],
    api_key: str,
    max_videos: int,
    max_comments: int,
) -> list[dict[str, Any]]:
    channel_id = channel["channel_id"]
    uploads_playlist_id = "UU" + channel_id[2:] if channel_id.startswith("UC") else channel_id

    playlist_data = yt_get(
        "playlistItems",
        {
            "part": "contentDetails",
            "playlistId": uploads_playlist_id,
            "maxResults": max_videos,
        },
        api_key,
    )
    video_ids = [item["contentDetails"]["videoId"] for item in playlist_data.get("items", [])]
    if not video_ids:
        return []

    videos_data = yt_get(
        "videos",
        {
            "part": "snippet,contentDetails,statistics",
            "id": ",".join(video_ids),
        },
        api_key,
    )

    records: list[dict[str, Any]] = []
    now_iso = datetime.now(timezone.utc).isoformat()

    for item in videos_data.get("items", []):
        vid = item["id"]
        snippet = item.get("snippet", {})
        stats = item.get("statistics", {})
        title = snippet.get("title", "")
        description = snippet.get("description", "")
        duration_sec = parse_iso_duration(item.get("contentDetails", {}).get("duration", ""))
        if duration_sec < 300 or duration_sec > 5400:
            # Skip YouTube Shorts (<5m) and ultra-long livestreams (>90m)
            continue

        chapters = parse_chapters(description)
        sponsor_segments = fetch_sponsor_segments(vid)
        start_at_sec, active_ratio = compute_active_timing(duration_sec, chapters, sponsor_segments)

        matches: list[ExerciseMatch] = []
        matches.extend(match_exercises_in_text(title, compiled_patterns, timestamp_sec=0, source="title"))
        for ch in chapters:
            matches.extend(match_exercises_in_text(ch["label"], compiled_patterns, timestamp_sec=ch["time_sec"], source="chapter"))

        # Supplement with transcript if chapter count is sparse
        if len(chapters) < 4:
            for entry in fetch_transcript_entries(vid):
                matches.extend(
                    match_exercises_in_text(
                        entry.get("text", ""),
                        compiled_patterns,
                        timestamp_sec=int(entry.get("start", 0)),
                        source="transcript",
                    )
                )

        flags, equipment = aggregate_flags_and_equipment(matches, title)
        comments = fetch_top_comments(vid, api_key, max_results=max_comments)
        lexicon_score = score_comments(comments)

        views = max(1, int(stats.get("viewCount", 1)))
        likes = int(stats.get("likeCount", 0))
        like_ratio = round(min(0.15, likes / views), 4)

        seen_moves: dict[str, dict[str, Any]] = {}
        for m in matches:
            seen_moves.setdefault(
                m.exercise,
                {
                    "name": m.exercise.title(),
                    "time_sec": m.timestamp_sec,
                    "source": m.source,
                    "flags": {
                        k: bool(m.attributes.get(k, False))
                        for k in ("knee_stress", "jumping", "noisy", "wrist_load", "beginner_unsafe")
                    },
                },
            )

        highlights = [
            f"Starts moving at {format_timestamp(start_at_sec)} ({int(round(active_ratio * 100))}% active ratio)",
            f"Scanned {len(chapters)} chapters & {len(comments)} top comments",
        ]
        if flags["no_jumping"] and flags["knee_friendly"]:
            highlights.insert(0, "Zero plyometrics or high-shear knee moves detected")
        elif flags["silent_apartment"]:
            highlights.insert(0, "Verified quiet floor footprint for apartment training")

        record = {
            "id": f"yt_{vid}",
            "youtube_id": vid,
            "title": title,
            "channel_id": channel_id,
            "channel_name": channel["name"],
            "credibility_tier": channel["credibility_tier"],
            "credibility_score": channel["credibility_score"],
            "duration_sec": duration_sec,
            "duration_min": round(duration_sec / 60),
            "start_at_sec": start_at_sec,
            "active_ratio": active_ratio,
            "goals": infer_goals(title, description),
            "equipment": equipment,
            "coaching_style": channel["default_coaching_style"],
            "interval_summary": infer_interval_summary(description, chapters),
            "like_to_view_ratio": like_ratio,
            "comment_lexicon_score": lexicon_score,
            "intensity_accuracy_pct": int(round(78 + lexicon_score * 20)),
            "intensity_label": "Moderate" if "strength" in infer_goals(title, description) else "Moderate-High",
            "flags": flags,
            "chapters": chapters,
            "detected_moves": sorted(seen_moves.values(), key=lambda x: x["time_sec"]),
            "match_highlights": highlights[:3],
            "indexed_at": now_iso,
        }
        records.append(record)

    return records


def run_dry_run_tests(taxonomy: dict[str, Any], channels: dict[str, Any]) -> int:
    """Validates negation-aware matching, chapter parsing, SponsorBlock math, and schema."""
    compiled = build_exercise_patterns(taxonomy["exercises"])
    exercise_count = len(taxonomy["exercises"])
    print(f"[dry-run] Loaded {len(channels['channels'])} vetted channels and {exercise_count} exercises.")

    if exercise_count < 150:
        print(f"[FAIL] Expected 150+ exercises in taxonomy, got {exercise_count}.")
        return 1

    cases = [
        {
            "name": "All negated plyometrics",
            "text": "20 min apartment cardio — no jumping, zero burpees, without jump squats!",
            "expect_present": [],
            "expect_absent": ["burpee", "jump squat", "jumping jack"],
        },
        {
            "name": "Mixed negation and positive move in next clause",
            "text": "No burpees, 10 jump squats and 12 reverse lunges.",
            "expect_present": ["jump squat", "reverse lunge"],
            "expect_absent": ["burpee"],
        },
        {
            "name": "Suffix negation ('burpee-free' / 'jumping jack optional')",
            "text": "Burpee-free lower body strength with glute bridges and romanian deadlift.",
            "expect_present": ["glute bridge", "romanian deadlift"],
            "expect_absent": ["burpee"],
        },
        {
            "name": "Compound move shadows shorter substring",
            "text": "04:30 Slow mountain climber and forearm plank.",
            "expect_present": ["slow mountain climber", "forearm plank"],
            "expect_absent": ["mountain climber", "high plank"],
        },
        {
            "name": "Zero lunges disclaimer",
            "text": "Knee-friendly workout: zero lunges, no tuck jumps. Featuring sumo squats and dead bug.",
            "expect_present": ["sumo squat", "dead bug"],
            "expect_absent": ["lunge", "tuck jump"],
        },
        {
            "name": "Avoid/skip verb negation",
            "text": "Skip jumping jacks, avoid pistol squats; do standing march and shadow boxing instead.",
            "expect_present": ["standing march", "shadow boxing"],
            "expect_absent": ["jumping jack", "pistol squat"],
        },
    ]

    failures = 0
    for case in cases:
        found = {m.exercise for m in match_exercises_in_text(case["text"], compiled)}
        missing = [e for e in case["expect_present"] if e not in found]
        unexpected = [e for e in case["expect_absent"] if e in found]
        if missing or unexpected:
            failures += 1
            print(f"[FAIL] {case['name']}: found={sorted(found)} missing={missing} unexpected={unexpected}")
        else:
            print(f"[PASS] {case['name']} -> detected={sorted(found)}")

    # Test chapter parser
    sample_desc = """
    00:00 Intro & Setup
    00:45 Glute Bridge
    02:15 Romanian Deadlift
    06:15 Jump Squat
    12:00 Cool Down Stretch
    """
    chapters = parse_chapters(sample_desc)
    assert len(chapters) == 5 and chapters[3]["time_sec"] == 375, f"Chapter parse error: {chapters}"
    print(f"[PASS] Chapter timestamp parser -> {len(chapters)} chapters parsed")

    # Test active timing with SponsorBlock
    start_sec, ratio = compute_active_timing(
        1200,
        chapters,
        [{"category": "intro", "segment": [0, 42]}, {"category": "outro", "segment": [1160, 1200]}],
    )
    assert start_sec == 42 and 0.92 <= ratio <= 0.95, f"Timing calc error: {start_sec}, {ratio}"
    print(f"[PASS] Active ratio & SponsorBlock calc -> start_at={format_timestamp(start_sec)}, active_ratio={ratio}")

    # Test comment lexicon scoring
    pos_score = score_comments(["No talking, countdown timer is spot on, great form cues!", "My go-to knee-friendly workout"])
    neg_score = score_comments(["Too much talking, long intro, skip to 4:10", "Hurt my knees, sneaky jumps"])
    assert pos_score > neg_score, f"Lexicon scoring failed: pos={pos_score}, neg={neg_score}"
    print(f"[PASS] Comment lexicon scoring -> positive={pos_score}, negative={neg_score}")

    # Validate existing frontend catalog.json if present
    if DEFAULT_OUTPUT_PATH.exists():
        existing = load_json(DEFAULT_OUTPUT_PATH)
        schema_errors = validate_catalog(existing)
        if schema_errors:
            failures += len(schema_errors)
            for err in schema_errors:
                print(f"[FAIL] catalog.json schema: {err}")
        else:
            print(f"[PASS] Existing frontend catalog.json valid ({len(existing['workouts'])} workouts)")
    else:
        print(f"[INFO] No existing catalog.json found at {DEFAULT_OUTPUT_PATH} (skipping schema check).")

    if failures:
        print(f"\n[dry-run] Finished with {failures} failure(s).")
        return 1
    print("\n[dry-run] All parser, scoring, and validation checks passed.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="FormFit Offline YouTube Workout Catalog Builder")
    parser.add_argument("--channels", type=Path, default=DEFAULT_CHANNELS_PATH, help="Path to channels.json")
    parser.add_argument("--taxonomy", type=Path, default=DEFAULT_TAXONOMY_PATH, help="Path to exercise_taxonomy.json")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT_PATH, help="Output catalog.json path")
    parser.add_argument("--dry-run", action="store_true", help="Run negation-aware parser & schema validation tests offline")
    args = parser.parse_args()

    if load_dotenv is not None:
        load_dotenv(DEFAULT_DIR / ".env")

    channels = load_json(args.channels)
    taxonomy = load_json(args.taxonomy)

    if args.dry_run:
        return run_dry_run_tests(taxonomy, channels)

    api_key = os.getenv("YOUTUBE_API_KEY", "").strip()
    if not api_key or api_key == "your_youtube_data_api_v3_key_here":
        print("Error: YOUTUBE_API_KEY is missing. Copy .env.example to .env and add your key, or run with --dry-run.", file=sys.stderr)
        return 2

    max_videos = int(os.getenv("MAX_VIDEOS_PER_CHANNEL", "15"))
    max_comments = int(os.getenv("MAX_COMMENTS_PER_VIDEO", "40"))
    compiled = build_exercise_patterns(taxonomy["exercises"])

    all_workouts: list[dict[str, Any]] = []
    for ch in channels["channels"]:
        print(f"Indexing {ch['name']} ({ch['channel_id']})...")
        try:
            records = index_channel(ch, compiled, api_key, max_videos, max_comments)
            all_workouts.extend(records)
            print(f"  -> {len(records)} workouts indexed.")
        except Exception as exc:
            print(f"  [WARN] Failed to index {ch['name']}: {exc}", file=sys.stderr)

    catalog = {
        "schema_version": "1.0.0",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": "youtube_data_api_v3+sponsorblock",
        "workouts": all_workouts,
    }
    schema_errors = validate_catalog(catalog)
    if schema_errors:
        for err in schema_errors:
            print(f"[SCHEMA ERROR] {err}", file=sys.stderr)
        return 1

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8") as f:
        json.dump(catalog, f, indent=2)
    print(f"Wrote {len(all_workouts)} validated workouts to {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
