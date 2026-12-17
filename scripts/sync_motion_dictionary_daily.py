#!/usr/bin/env python3
"""Daily auto-expansion scanner for the unified 49-technique Motion/3D/Light Dictionary.

Runs non-destructively over all craft recipes (P:/マイドライブ/iketeru_craft_recipes/*/recipe.json):
  1. Scores unseen cuts against all 49 techniques (25 2D/FX + 12 3D Camera + 12 Light & Look)
     and writes a prioritized daily review queue (`daily_candidate_queue.json`).
  2. Clusters unmatched high-rated (S/A) cuts by recurring motion/look keywords to automatically
     propose brand-new technique cards (`new_technique_proposals.json`).
"""
from __future__ import annotations

import collections
import glob
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

SHARED_DIR = Path(r"E:\iketeru-eizou\shared\motionDictionary")
CATALOG_PATH = SHARED_DIR / "catalog.json"
EXTENDED_PATH = SHARED_DIR / "extended_domains.json"
OCCURRENCES_PATH = SHARED_DIR / "occurrences.json"
RECIPES_GLOB = r"P:\マイドライブ\iketeru_craft_recipes\*\recipe.json"
VIDEOS_DIR = Path(r"P:\マイドライブ\iketeru_videos")

QUEUE_OUT = SHARED_DIR / "daily_candidate_queue.json"
PROPOSALS_OUT = SHARED_DIR / "new_technique_proposals.json"

RATING_WEIGHT = {"S+": 4.0, "S": 3.5, "S-": 3.0, "A+": 2.5, "A": 2.0, "A-": 1.5}

# Candidate emerging-technique patterns not yet represented as dedicated cards in the 49-card set
EMERGING_DISCOVERY_BUCKETS: list[dict[str, Any]] = [
    {
        "proposed_id": "tech.text_matte_fill",
        "domain": "2d_motion",
        "name_ja": "文字抜き・映像インフィル",
        "patterns": ["文字抜き", "文字の中", "トラックマットで映像", "透過抜き", "アルファマットで映像", "文字の輪郭内"],
    },
    {
        "proposed_id": "tech.liquid_morph_transition",
        "domain": "micro_fx",
        "name_ja": "リキッド・モーフィング転換",
        "patterns": ["リキッド", "液体モーフィング", "流体転換", "スライム", "liquid", "メタボール", "モーフィング"],
    },
    {
        "proposed_id": "tech.split_screen_grid",
        "domain": "2d_motion",
        "name_ja": "マルチスプリット・グリッド展開",
        "patterns": ["画面分割", "スプリットスクリーン", "split screen", "グリッド分割", "マルチウィンドウ", "コマ割り"],
    },
    {
        "proposed_id": "tech.kinetic_scroll_marquee",
        "domain": "2d_motion",
        "name_ja": "無限マーキー帯・高速ティッカー",
        "patterns": ["マーキー", "ティッカー", "帯文字が流れ", "無限ループ文字", "marquee", "ticker"],
    },
    {
        "proposed_id": "tech.chromatic_aberration_hit",
        "domain": "micro_fx",
        "name_ja": "色収差・RGBスプリット衝撃",
        "patterns": ["色収差", "RGB分離", "RGBスプリット", "chromatic aberration", "色ズレ"],
    },
    {
        "proposed_id": "tech.match_cut_silhouette",
        "domain": "2d_motion",
        "name_ja": "シルエット・形状マッチカット",
        "patterns": ["マッチカット", "シルエット転換", "形状一致", "match cut", "同ポジ切替"],
    },
    {
      "proposed_id": "tech.stop_motion_collage",
      "domain": "micro_fx",
      "name_ja": "紙切りコラージュ・ストップモーション",
      "patterns": ["コラージュ", "切り抜き", "スクラップブック", "紙質感", "collage", "ストップモーション"],
    },
    {
      "proposed_id": "tech.particle_dissolve_dust",
      "domain": "micro_fx",
      "name_ja": "パーティクル霧散・ディゾルブ",
      "patterns": ["パーティクル", "粒子化", "霧散", "砂のように", "particle", "Particular", "火の粉"],
    },
]


def stringify(v: Any) -> str:
    if v is None:
        return ""
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return " ".join(stringify(x) for x in v)
    if isinstance(v, dict):
        return " ".join(f"{k}:{stringify(x)}" for k, x in v.items())
    return str(v)


def load_all_49_techniques() -> list[dict[str, Any]]:
    cat = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    ext = json.loads(EXTENDED_PATH.read_text(encoding="utf-8"))
    out: list[dict[str, Any]] = []
    for t in cat.get("techniques", []):
        rec = t.get("recognition") or {}
        terms = list(dict.fromkeys([t.get("name_ja", "")] + list(t.get("aliases") or []) + list(rec.get("terms") or [])))
        domain = "micro_fx" if t["id"] in {
            "tech.shake_hit", "tech.light_sweep", "tech.glitch_hit", "tech.line_boil", "tech.stepped_motion"
        } else "2d_motion"
        out.append({"id": t["id"], "domain": domain, "name_ja": t["name_ja"], "terms": [x for x in terms if len(x) >= 2]})
    for t in ext.get("techniques", []):
        terms = list(dict.fromkeys([t.get("name_ja", "")] + list(t.get("aliases") or []) + list(t.get("terms") or [])))
        out.append({"id": t["id"], "domain": t["domain"], "name_ja": t["name_ja"], "terms": [x for x in terms if len(x) >= 2]})
    return out


def main() -> int:
    techs = load_all_49_techniques()
    video_ids_local = {p.stem for p in VIDEOS_DIR.iterdir() if p.is_file()} if VIDEOS_DIR.exists() else set()

    reviewed_keys: set[tuple[str, str]] = set()
    if OCCURRENCES_PATH.exists():
        occs = json.loads(OCCURRENCES_PATH.read_text(encoding="utf-8")).get("occurrences", [])
        for o in occs:
            reviewed_keys.add((str(o.get("video_id") or ""), str(o.get("technique_id") or "")))

    recipe_files = glob.glob(RECIPES_GLOB)
    top_by_tech: dict[str, list[dict[str, Any]]] = {t["id"]: [] for t in techs}
    emerging_hits: dict[str, list[dict[str, Any]]] = {b["proposed_id"]: [] for b in EMERGING_DISCOVERY_BUCKETS}

    scanned_cuts = 0
    matched_cuts = 0

    for rf in recipe_files:
        try:
            rec = json.loads(Path(rf).read_text(encoding="utf-8"))
        except Exception:
            continue
        if not isinstance(rec, dict):
            continue
        vid = str(rec.get("video_id") or Path(rf).parent.name).strip()
        if vid not in video_ids_local:
            continue
        rating = str(rec.get("technique_rating") or "").strip()
        r_bonus = RATING_WEIGHT.get(rating, 0.0)
        for cut in rec.get("cuts") or []:
            if not isinstance(cut, dict):
                continue
            scanned_cuts += 1
            title = stringify(cut.get("title"))
            flow = stringify(cut.get("recreation_flow"))
            stack = stringify(cut.get("layer_stack"))
            plugins = stringify(cut.get("plugins_used"))
            desc = stringify(cut.get("visual_description"))
            blob_low = " ".join([title, flow, stack, plugins, desc]).lower()

            cut_matched_any = False
            for t in techs:
                if (vid, t["id"]) in reviewed_keys:
                    continue
                sc = 0.0
                hits = []
                for term in t["terms"]:
                    tl = term.lower()
                    if tl in title.lower():
                        sc += 5.0
                        hits.append(f"title:{term}")
                    elif tl in blob_low:
                        sc += 2.2
                        hits.append(term)
                if sc >= 4.4:
                    cut_matched_any = True
                    top_by_tech[t["id"]].append({
                        "score": round(sc + r_bonus, 2),
                        "video_id": vid,
                        "video_title": str(rec.get("title") or ""),
                        "technique_rating": rating,
                        "cut_index": int(cut.get("cut_index") or 1),
                        "cut_title": title[:90],
                        "start_sec": cut.get("start_sec"),
                        "end_sec": cut.get("end_sec"),
                        "matched": hits[:5],
                    })
            if cut_matched_any:
                matched_cuts += 1

            # Emerging technique discovery on S/A cuts
            if r_bonus >= 1.5:
                for b in EMERGING_DISCOVERY_BUCKETS:
                    bhits = [p for p in b["patterns"] if p.lower() in blob_low]
                    if bhits:
                        emerging_hits[b["proposed_id"]].append({
                            "video_id": vid,
                            "video_title": str(rec.get("title") or ""),
                            "rating": rating,
                            "cut_index": int(cut.get("cut_index") or 1),
                            "cut_title": title[:90],
                            "matched_patterns": bhits[:4],
                        })

    # Keep top 5 unique-video candidates per technique
    queue_by_tech: dict[str, list[dict[str, Any]]] = {}
    total_queued = 0
    for t in techs:
        pool = sorted(top_by_tech[t["id"]], key=lambda x: -x["score"])
        seen_v: set[str] = set()
        picked = []
        for c in pool:
            if c["video_id"] in seen_v:
                continue
            seen_v.add(c["video_id"])
            picked.append(c)
            if len(picked) >= 5:
                break
        queue_by_tech[t["id"]] = picked
        total_queued += len(picked)

    now_iso = datetime.now(timezone.utc).isoformat()
    queue_payload = {
        "schema_version": "0.3",
        "generated_at": now_iso,
        "scanned_recipes": len(recipe_files),
        "scanned_cuts_with_video": scanned_cuts,
        "matched_cuts_any": matched_cuts,
        "technique_count": len(techs),
        "total_queued_candidates": total_queued,
        "queue_by_technique": queue_by_tech,
    }
    QUEUE_OUT.write_text(json.dumps(queue_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # Build emerging technique proposals (>= 3 distinct videos)
    proposals = []
    for b in EMERGING_DISCOVERY_BUCKETS:
        hits = emerging_hits[b["proposed_id"]]
        uniq_vids = list(dict.fromkeys(h["video_id"] for h in hits))
        if len(uniq_vids) >= 3:
            sample_rows = []
            seen = set()
            for h in hits:
                if h["video_id"] in seen:
                    continue
                seen.add(h["video_id"])
                sample_rows.append(h)
                if len(sample_rows) >= 5:
                    break
            proposals.append({
                "proposed_id": b["proposed_id"],
                "domain": b["domain"],
                "name_ja": b["name_ja"],
                "distinct_high_rated_videos": len(uniq_vids),
                "total_cut_hits": len(hits),
                "status": "proposed_for_catalog",
                "sample_cuts": sample_rows,
            })
    proposals.sort(key=lambda x: -x["distinct_high_rated_videos"])
    prop_payload = {
        "schema_version": "0.3",
        "generated_at": now_iso,
        "threshold_min_videos": 3,
        "proposal_count": len(proposals),
        "proposals": proposals,
    }
    PROPOSALS_OUT.write_text(json.dumps(prop_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    cov_3d = sum(1 for t in techs if t["domain"] == "3d_camera" and queue_by_tech[t["id"]])
    cov_light = sum(1 for t in techs if t["domain"] == "light_look" and queue_by_tech[t["id"]])
    print(f"DAILY_SYNC_OK: cuts={scanned_cuts}, queued={total_queued} across {len(techs)} techs (3D_hit={cov_3d}/12, Light_hit={cov_light}/12), new_proposals={len(proposals)}")
    for p in proposals:
        print(f"  NEW_CARD_PROPOSAL: {p['proposed_id']} ({p['name_ja']}) -> {p['distinct_high_rated_videos']} distinct S/A videos")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
