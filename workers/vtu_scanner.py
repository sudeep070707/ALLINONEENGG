#!/usr/bin/env python3
"""
Automated Daily VTU Circular Scanner & Optional AI Classifier.

- Checks robots.txt politely before fetching listing pages.
- Rate-limits HTTP requests (1.5s delay between fetches).
- Deduplicates items using SHA-256 of (title + attachmentUrl) and PDF bytes.
- Downloads actual PDF attachments to public/circulars/<sha256>.pdf.
- Optionally uploads PDFs to Supabase Storage when SUPABASE_URL +
  SUPABASE_SERVICE_ROLE_KEY are configured in environment secrets.
- Uses an optional pluggable LLM step (GEMINI_API_KEY) ONLY for classifying
  category/scheme/tags and writing a concise summary (never invents dates/URLs).
- Updates public/circulars/feed.json manifest atomically.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import html
import json
import os
import re
import time
import urllib.parse
import urllib.request
import urllib.robotparser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CIRCULARS_DIR = ROOT / "public" / "circulars"
FEED_PATH = CIRCULARS_DIR / "feed.json"

LISTING_URLS = [
    "https://vtu.ac.in/en/circulars-notifications/",
    "https://vtu.ac.in/en/examination/",
]

USER_AGENT = "AllInOneEngg-VTUPulseBot/1.0 (+https://allinoneengg.in/vtu.html; educational student mirror)"
REQUEST_DELAY_SEC = 1.5
MAX_NEW_PER_RUN = 15


def is_allowed_by_robots(target_url: str) -> bool:
    parsed = urllib.parse.urlparse(target_url)
    robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"
    rp = urllib.robotparser.RobotFileParser()
    try:
        req = urllib.request.Request(robots_url, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(req, timeout=10) as resp:
            rp.parse(resp.read().decode("utf-8", errors="ignore").splitlines())
        return rp.can_fetch(USER_AGENT, target_url)
    except Exception:
        # Fail-polite on unreachable robots.txt while respecting rate limits
        return True


def fetch_bytes(url: str, timeout: int = 20) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def load_feed() -> list[dict]:
    if not FEED_PATH.exists():
        return []
    try:
        data = json.loads(FEED_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def save_feed(items: list[dict]) -> None:
    CIRCULARS_DIR.mkdir(parents=True, exist_ok=True)
    tmp = FEED_PATH.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(items, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    tmp.replace(FEED_PATH)


def extract_pdf_links(page_html: str, base_url: str) -> list[tuple[str, str]]:
    """Extracts (title, absolute_pdf_url) tuples from a listing page."""
    pattern = re.compile(r'<a[^>]+href=["\']([^"\']+\.pdf(?:\?[^"\']*)?)["\'][^>]*>(.*?)</a>', re.I | re.S)
    results: list[tuple[str, str]] = []
    seen = set()
    for href, inner in pattern.findall(page_html):
        abs_url = urllib.parse.urljoin(base_url, html.unescape(href.strip()))
        title = re.sub(r"<[^>]+>", " ", inner)
        title = re.sub(r"\s+", " ", html.unescape(title)).strip()
        if not title or len(title) < 6:
            title = Path(urllib.parse.urlparse(abs_url).path).stem.replace("-", " ").replace("_", " ").title()
        if abs_url not in seen:
            seen.add(abs_url)
            results.append((title[:180], abs_url))
    return results


def classify_deterministic(title: str) -> dict:
    """Deterministic fallback classifier (never invents dates or URLs)."""
    t = title.lower()
    if any(k in t for k in ("result", "grade card")):
        cat = "Results"
    elif any(k in t for k in ("time table", "timetable", "schedule", "postponed")):
        cat = "TT"
    elif any(k in t for k in ("revaluation", "photocopy")):
        cat = "Revaluation"
    elif any(k in t for k in ("last date", "deadline", "extended", "fee")):
        cat = "Deadlines"
    else:
        cat = "Circular"

    scheme = "ALL"
    for sc in ("2025", "2022", "2018"):
        if sc in t:
            scheme = sc
            break

    return {
        "category": cat,
        "scheme": scheme,
        "sem": "ALL",
        "aiSummary": f"Mirrored official VTU {cat.lower()} notice: {title[:140]}",
    }


def classify_with_optional_llm(title: str, source_url: str) -> dict:
    """Optional pluggable LLM classifier; falls back to deterministic rules."""
    base = classify_deterministic(title)
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        return base

    prompt = (
        "Classify this VTU circular title into JSON with keys: "
        'category ("Results"|"TT"|"Circular"|"Revaluation"|"Deadlines"), '
        'scheme ("2022"|"2025"|"2018"|"ALL"), '
        'sem (string like "ALL" or "1,3,5,7"), '
        "aiSummary (1 concise sentence based ONLY on the title, do NOT invent dates or URLs). "
        f"Title: {title}\nSource URL: {source_url}"
    )
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}"
    payload = json.dumps({"contents": [{"parts": [{"text": prompt}]}]}).encode("utf-8")
    req = urllib.request.Request(endpoint, data=payload, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
        text = raw["candidates"][0]["content"]["parts"][0]["text"]
        match = re.search(r"\{.*\}", text, re.S)
        if match:
            parsed = json.loads(match.group(0))
            if parsed.get("category") in ("Results", "TT", "Circular", "Revaluation", "Deadlines"):
                base["category"] = parsed["category"]
            if parsed.get("scheme") in ("2022", "2025", "2018", "ALL"):
                base["scheme"] = parsed["scheme"]
            if isinstance(parsed.get("sem"), str) and parsed["sem"].strip():
                base["sem"] = parsed["sem"].strip()[:24]
            if isinstance(parsed.get("aiSummary"), str) and parsed["aiSummary"].strip():
                base["aiSummary"] = parsed["aiSummary"].strip()[:220]
    except Exception as exc:
        print(f"[warn] LLM classify skipped for '{title[:40]}': {exc}")
    return base


def maybe_upload_supabase(file_bytes: bytes, object_name: str) -> str | None:
    """Optional upload to Supabase Storage bucket `circulars`."""
    sb_url = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
    sb_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not sb_url or not sb_key:
        return None
    upload_url = f"{sb_url}/storage/v1/object/circulars/{object_name}"
    req = urllib.request.Request(
        upload_url,
        data=file_bytes,
        method="POST",
        headers={
            "Authorization": f"Bearer {sb_key}",
            "apikey": sb_key,
            "Content-Type": "application/pdf",
            "x-upsert": "true",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            if 200 <= resp.status < 300:
                return f"{sb_url}/storage/v1/object/public/circulars/{object_name}"
    except Exception as exc:
        print(f"[warn] Supabase upload failed for {object_name}: {exc}")
    return None


def main() -> None:
    CIRCULARS_DIR.mkdir(parents=True, exist_ok=True)
    feed = load_feed()
    existing_hashes = {item.get("sha256") for item in feed if item.get("sha256")}
    existing_sources = {item.get("sourceUrl") for item in feed if item.get("sourceUrl")}
    added = 0

    for listing_url in LISTING_URLS:
        if added >= MAX_NEW_PER_RUN:
            break
        if not is_allowed_by_robots(listing_url):
            print(f"[skip] Disallowed by robots.txt: {listing_url}")
            continue
        try:
            print(f"[scan] Fetching {listing_url}")
            page_html = fetch_bytes(listing_url).decode("utf-8", errors="ignore")
            time.sleep(REQUEST_DELAY_SEC)
        except Exception as exc:
            print(f"[warn] Could not fetch {listing_url}: {exc}")
            continue

        for title, pdf_url in extract_pdf_links(page_html, listing_url):
            if added >= MAX_NEW_PER_RUN:
                break
            meta_hash = sha256_hex((title + pdf_url).encode("utf-8"))
            if pdf_url in existing_sources or meta_hash in existing_hashes:
                continue
            try:
                print(f"[dl] {title[:70]} -> {pdf_url}")
                pdf_bytes = fetch_bytes(pdf_url, timeout=30)
                time.sleep(REQUEST_DELAY_SEC)
                if not pdf_bytes.startswith(b"%PDF"):
                    print(f"[skip] Not a PDF response: {pdf_url}")
                    continue
                content_hash = sha256_hex(pdf_bytes)
                if content_hash in existing_hashes:
                    continue

                filename = f"{content_hash[:16]}.pdf"
                local_path = CIRCULARS_DIR / filename
                local_path.write_bytes(pdf_bytes)

                remote_url = maybe_upload_supabase(pdf_bytes, filename)
                file_url = remote_url or f"public/circulars/{filename}"
                meta = classify_with_optional_llm(title, pdf_url)

                entry = {
                    "id": f"circ-{content_hash[:10]}",
                    "title": title,
                    "date": dt.date.today().isoformat(),
                    "category": meta["category"],
                    "scheme": meta["scheme"],
                    "sem": meta["sem"],
                    "aiSummary": meta["aiSummary"],
                    "fileUrl": file_url,
                    "fileSize": len(pdf_bytes),
                    "sha256": content_hash,
                    "sourceUrl": pdf_url,
                    "sourceType": "Mirrored Official PDF",
                    "pinned": False,
                    "urgent": meta["category"] in ("Deadlines", "TT"),
                    "deadlineDate": "",
                }
                feed.insert(0, entry)
                existing_hashes.add(content_hash)
                existing_hashes.add(meta_hash)
                existing_sources.add(pdf_url)
                added += 1
            except Exception as exc:
                print(f"[warn] Skipped {pdf_url}: {exc}")

    save_feed(feed)
    print(f"[done] Added {added} new mirrored circular(s). Total in feed.json: {len(feed)}")


if __name__ == "__main__":
    main()
