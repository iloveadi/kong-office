#!/usr/bin/env python3
"""콩 비서실 현황판 — data.json 갱신 스크립트.

블로그스팟 9곳의 RSS 피드와 티스토리 3곳의 사이트맵/RSS를 직접 조회해
총 공개 글 수·최신 글·오늘 발행 편수를 data.json 에 기록한다.
서치콘솔 대기 건수는 기존 data.json 값을 유지하며, --notes 로 notes.md 를
넘기면 그 파일의 '## 남은 요청 (N건' 을 다시 읽어 갱신한다.

사용:
    python3 scripts/update_data.py
    python3 scripts/update_data.py --notes ../../scheduled-actions/.../notes.md
"""

from __future__ import annotations

import argparse
import html
import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

KST = timezone(timedelta(hours=9))
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA_PATH = os.path.join(ROOT, "data.json")
UA = "Mozilla/5.0 (compatible; KongOfficeBoard/1.0; +https://github.com/iloveadi/kong-office)"

BLOGS = [
    {"id": "samhansigwigam", "name": "삼한시귀감 선독", "short": "삼선", "emoji": "📜",
     "host": "samhansigwigam.blogspot.com", "theme": "#8e6bb5", "desc": "『삼한시귀감』 수록 한시"},
    {"id": "saryo-dwipyeon", "name": "사료의 뒤편", "short": "사뒤", "emoji": "🗂️",
     "host": "saryo-dwipyeon.blogspot.com", "theme": "#b4744a", "desc": "한국사·고전 야사 아카이브"},
    {"id": "baengnyeon", "name": "종이 위의 백년", "short": "종백", "emoji": "📰",
     "host": "baengnyeon.blogspot.com", "theme": "#4a7fb5", "desc": "근현대 신문·옛 사건 아카이브"},
    {"id": "hanjeom-siseon", "name": "한 점의 시선", "short": "한점", "emoji": "🖼️",
     "host": "hanjeom-siseon.blogspot.com", "theme": "#c08a2e", "desc": "박물관 유물·옛 그림 한 점 읽기"},
    {"id": "jido-name", "name": "지도 위의 이름", "short": "지도", "emoji": "🗺️",
     "host": "jido-name.blogspot.com", "theme": "#4e8f5a", "desc": "옛 지도·땅이름 아카이브"},
    {"id": "butkkeut-anbu", "name": "붓끝의 안부", "short": "안부", "emoji": "✉️",
     "host": "butkkeut-anbu.blogspot.com", "theme": "#c05a78", "desc": "옛 편지·일기·기행문 아카이브"},
    {"id": "bueok-records", "name": "부엌의 오래된 기록", "short": "부엌", "emoji": "🍲",
     "host": "bueok-records.blogspot.com", "theme": "#d97a3a", "desc": "고조리서·옛 식문화 아카이브"},
    {"id": "stone-sentences", "name": "돌에 새긴 문장", "short": "돌문", "emoji": "🪨",
     "host": "stone-sentences.blogspot.com", "theme": "#6d7b86", "desc": "금석문·비문 아카이브"},
    {"id": "yakbang-records", "name": "약방의 오래된 기록", "short": "약방", "emoji": "⚗️",
     "host": "yakbang-records.blogspot.com", "theme": "#3f9484", "desc": "옛 의서·약재 기록 아카이브"},
]

TISTORY = [
    {"id": "119pecha", "name": "119폐차", "emoji": "🚗", "theme": "#d9534f",
     "url": "https://119pecha.tistory.com", "note": "폐차 대행 정보 · 직접 운영"},
    {"id": "sajagu", "name": "사자구닷컴", "emoji": "🦁", "theme": "#e2953c",
     "url": "https://sajagu.com", "note": "실속 가전·책 요약·생활꿀팁 · 크림 전담"},
    {"id": "cartpick", "name": "카트픽", "emoji": "🛒", "theme": "#2f8f6b",
     "url": "https://cartpick.tistory.com", "note": "쇼핑 노트 · 실사 카드 3편 공개"},
]

DEFAULT_UPCOMING = [
    {"when": "12월 1일(화) 20:55", "what": "블로그스팟 7종 서치콘솔 색인 요청",
     "detail": "남은 100건 중 최대 11건 접수 · 24시간 롤링 한도라 20:50 이후 시작"},
    {"when": "매일 09:01", "what": "아침 브리핑",
     "detail": "밤사이 소식과 그날 할 일을 정리해 전달"},
    {"when": "계속", "what": "블로그스팟 7종 하루 20편 발행",
     "detail": "색인 요청(하루 11건)보다 발행이 빨라 적체가 늘어나는 중"},
]

SNS = [
    {"id": "instagram", "name": "사자구 인스타그램", "emoji": "📸", "theme": "#c13584",
     "url": "https://www.instagram.com/sajagu_com/", "handle": "@sajagu_com"},
    {"id": "threads", "name": "사자구 스레드", "emoji": "🧵", "theme": "#3a3a3a",
     "url": "https://www.threads.net/@sajagu_com", "handle": "@sajagu_com"},
]


def fetch(url: str, timeout: int = 30) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        charset = resp.headers.get_content_charset() or "utf-8"
        return resp.read().decode(charset, "replace")


def kst_today() -> str:
    return datetime.now(KST).strftime("%Y-%m-%d")


def fetch_blogspot(blog: dict) -> dict:
    url = f"https://{blog['host']}/feeds/posts/default?alt=json&max-results=20"
    entry = dict(blog)
    entry["url"] = f"https://{blog['host']}"
    entry["feed"] = url
    entry["ok"] = False
    try:
        feed = json.loads(fetch(url))["feed"]
        entry["total"] = int(feed["openSearch$totalResults"]["$t"])
        posts = []
        for e in feed.get("entry", []):
            links = [l["href"] for l in e.get("link", []) if l.get("rel") == "alternate"]
            if not links:
                continue
            posts.append({
                "title": e["title"]["$t"],
                "url": links[0],
                "published": e["published"]["$t"][:10],
            })
        entry["posts"] = posts[:3]
        entry["latest"] = posts[0] if posts else None
        today = kst_today()
        entry["today_count"] = sum(1 for p in posts if p["published"] == today)
        entry["ok"] = True
    except Exception as exc:  # noqa: BLE001
        entry["error"] = f"{type(exc).__name__}: {exc}"
        entry.setdefault("total", 0)
        entry.setdefault("latest", None)
        entry.setdefault("posts", [])
        entry.setdefault("today_count", 0)
    return entry


def fetch_tistory(site: dict) -> dict:
    entry = dict(site)
    entry["ok"] = False
    posts_total = 0
    latest = None
    try:
        sitemap = fetch(site["url"] + "/sitemap.xml")
        locs = re.findall(r"<loc>(.*?)</loc>", sitemap)
        posts = [u for u in locs if (re.search(r"/\d+$", u) or "/entry/" in u)
                 and "/notice/" not in u and "/category" not in u and "/tag" not in u]
        posts_total = len(posts)
        entry["ok"] = True
    except Exception as exc:  # noqa: BLE001
        entry["error"] = f"{type(exc).__name__}: {exc}"
    try:
        rss = fetch(site["url"] + "/rss")
        items = re.findall(r"<item>(.*?)</item>", rss, re.S)
        for item in items:
            t = re.search(r"<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?</title>", item, re.S)
            l = re.search(r"<link>(.*?)</link>", item, re.S)
            d = re.search(r"<pubDate>(.*?)</pubDate>", item, re.S)
            if not (t and l):
                continue
            published = ""
            if d:
                try:
                    published = parsedate_to_datetime(d.group(1).strip()).astimezone(KST).strftime("%Y-%m-%d")
                except Exception:  # noqa: BLE001
                    published = ""
            latest = {
                "title": html.unescape(html.unescape(t.group(1))).strip(),
                "url": l.group(1).strip(),
                "published": published,
            }
            break
    except Exception as exc:  # noqa: BLE001
        entry.setdefault("error", f"rss {type(exc).__name__}: {exc}")
    entry["total"] = posts_total
    entry["latest"] = latest
    return entry


def read_pending(notes_path: str) -> int | None:
    try:
        text = open(notes_path, encoding="utf-8").read()
    except OSError as exc:
        print(f"[warn] notes 읽기 실패: {exc}", file=sys.stderr)
        return None
    m = re.search(r"## 남은 요청 \((\d+)건", text)
    return int(m.group(1)) if m else None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--notes", help="서치콘솔 notes.md 경로(남은 요청 건수 갱신용)")
    args = ap.parse_args()

    existing = {}
    if os.path.exists(DATA_PATH):
        try:
            existing = json.load(open(DATA_PATH, encoding="utf-8"))
        except Exception:  # noqa: BLE001
            existing = {}

    blogs = [fetch_blogspot(b) for b in BLOGS]
    tistory = [fetch_tistory(t) for t in TISTORY]

    total_blogspot = sum(b.get("total", 0) for b in blogs)
    total_tistory = sum(t.get("total", 0) for t in tistory)
    ok_blogs = sum(1 for b in blogs if b.get("ok"))

    search_console = existing.get("search_console", {
        "pending": 100,
        "daily_limit": 11,
        "last_run": "2026-11-30 20:37~20:50",
        "last_result": "11건 접수 · 12번째에서 할당량 초과",
        "next_run": "2026-12-01T20:55:00+09:00",
        "next_run_label": "12월 1일(화) 20:55",
        "note": "색인 요청은 계정당 하루 11건 상한(24시간 롤링). 남은 100건이면 약 10일치.",
    })
    if args.notes:
        pending = read_pending(args.notes)
        if pending is not None:
            search_console["pending"] = pending

    data = {
        "generated_at": datetime.now(KST).isoformat(timespec="seconds"),
        "site": {
            "title": "콩 비서실 현황판",
            "owner": "김웅",
            "tagline": "블로그 9 · 티스토리 3 · SNS 2를 한 화면에",
        },
        "totals": {
            "channels": len(blogs) + len(tistory) + len(SNS),
            "blogspot_channels": len(blogs),
            "tistory_channels": len(tistory),
            "sns_channels": len(SNS),
            "blogspot_posts": total_blogspot,
            "tistory_posts": total_tistory,
            "all_posts": total_blogspot + total_tistory,
            "blogspot_ok": ok_blogs,
            "search_console_pending": search_console.get("pending"),
        },
        "blogs": blogs,
        "tistory": tistory,
        "sns": SNS,
        "search_console": search_console,
        "upcoming": existing.get("upcoming") or DEFAULT_UPCOMING,
    }

    with open(DATA_PATH, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write("\n")

    print(f"data.json 갱신 완료 — 블팟 {ok_blogs}/{len(blogs)}곳 응답, "
          f"블팟 {total_blogspot}편 + 티스토리 {total_tistory}편, 색인 대기 {search_console.get('pending')}건")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
