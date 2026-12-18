# -*- coding: utf-8 -*-
"""Extension segment 15: Temp-Mail.org (Privatix RapidAPI) with Zero-Overage $0 Guard.

Protects RapidAPI Basic ($0) freemium subscriptions (100 req/day, 10,240 MB/month)
from ever incurring overage charges via:
1. Persistent SQLite rolling 24-hour hard request cap (default 80 req / 24h < 100).
2. Persistent SQLite rolling 31-day hard bandwidth cap (8,000 MB / 31d < 10,240 MB)
   + 2 MB per-response stream cap.
3. 7-day SQLite domain cache (0 daily requests for domain listing & email creation).
4. 20-second per-mailbox inbox cooldown cache + 100% SQLite-cached detail reader
   + zero background polling.
"""

from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
import email as _py_email
from email.message import EmailMessage
from email.utils import formatdate, make_msgid
import hashlib
import html as _py_html
import io
import json
import mimetypes
import random
import re
import smtplib
import ssl
import string
import struct
import threading
import time
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import quote as _url_quote
import zipfile
import zlib
import requests

TEMPMAIL_ORG_DEFAULT_HOST = "privatix-temp-mail-v1.p.rapidapi.com"
TEMPMAIL_ORG_SAFE_DAILY_LIMIT = 80          # Hard stop at 80 (buffer of 20 below RapidAPI's 100/day free limit)
TEMPMAIL_ORG_SAFE_MONTHLY_MB = 8000         # Hard stop at 8,000 MB (buffer below 10,240 MB/month free limit)
TEMPMAIL_ORG_MAX_RESP_BYTES = 2 * 1024 * 1024
TEMPMAIL_ORG_DOMAIN_TTL_SEC = 7 * 86400     # 7 days persistent domain cache
TEMPMAIL_ORG_INBOX_COOLDOWN_SEC = 20        # 20s per-address cooldown against rapid refresh clicks

TEMPMAIL_ORG_FALLBACK_DOMAINS = [
    "cevipsa.com",
    "cpav3.com",
    "nuclene.com",
    "steveix.com",
    "mocvn.com",
    "tenvil.com",
    "tgvis.com",
    "amozix.com",
    "anypsd.com",
    "maxric.com",
]

# Human-like Indonesian word lists ported from hirotomasato/tempik (src/utils/random-address.ts)
TEMPIK_FIRST_WORDS = (
    # Alam / nature & sapaan populer
    "langit", "senja", "pagi", "malam", "kopi", "hujan", "bulan", "bintang", "angin", "awan",
    "nusa", "rasa", "jalan", "teman", "cerita", "warna", "nadi", "cahya", "putra", "putri",
    "bagas", "adit", "arya", "dimas", "fajar", "rizky", "galih", "bayu", "bima", "nanda",
    "mega", "surya", "gunung", "lembah", "samudra", "rimba", "danau", "pelangi", "gemericik", "embun",
    "pelita", "akhasa", "sahara", "karang", "rawa", "gurun", "pantai", "matahari", "rembulan", "galaksi",
    # Hewan / animals
    "elang", "macan", "rajawali", "garuda", "merak", "kancil", "naga", "kuda", "cendrawasih", "lumba",
    "harimau", "cicak", "jalak", "tekukur", "kenari", "merpati", "kumbang", "lebah", "kupu", "belalang",
    # Tumbuhan / plants
    "melati", "mawar", "anggrek", "teratai", "cemara", "pinus", "jati", "rotan", "randu", "mangga",
    "durian", "rambutan", "nangka", "pisang", "nanas", "salak", "duku", "pepaya", "sirsak", "manggis",
    # Nama orang / tokoh Nusantara
    "ananta", "arjuna", "bisma", "dewa", "dewi", "galuh", "kresna", "sinta", "wibawa", "wisesa",
    "agung", "abimanyu", "cakra", "dananjaya", "prabu", "ratna", "sakti", "satria", "wira", "widya",
)

TEMPIK_SECOND_WORDS = (
    # Warna / colors
    "biru", "jingga", "ungu", "merah", "kuning", "hijau", "putih", "emas", "perak", "abuabu",
    "nila", "merona", "kelabu", "keemasan", "kebiruan", "lembayung", "merjan", "dadumuda", "coklat", "krem",
    # Sifat / traits
    "manis", "tenang", "indah", "muda", "asri", "jaya", "lucu", "syahdu", "harum", "utama",
    "cerdas", "cepat", "lembut", "hangat", "murni", "setia", "mulia", "ramah", "santun", "gembira",
    "perkasa", "ganas", "kencang", "sabar", "ikhlas", "tabah", "cermat", "cekatan", "lapang", "damai",
    # Alam / nature 2
    "laut", "hutan", "cerah", "pagi", "malam", "kecil", "besar", "dedaunan", "samudra", "rimbun",
    "gunung", "lembah", "sawah", "kali", "pulau", "tebing", "gua", "padang", "rawa", "bukit",
    # Benda / objects
    "aji", "wira", "ayu", "sari", "nugraha", "permata", "lestari", "mahesa", "karya", "puspa",
    "rasa", "bakti", "citra", "daya", "dharma", "gita", "jiwa", "karsa", "kencana", "loka",
    "mustika", "nirmala", "bentala", "gerhana", "kirana", "mahkota", "mentari", "nusantara", "purnama", "sejati",
)


def tempik_random_local_part() -> str:
    """Generate human-like Indonesian username: FIRST + SECOND + optional 2-digit number (80%)."""
    first = random.choice(TEMPIK_FIRST_WORDS)
    second = random.choice(TEMPIK_SECOND_WORDS)
    while second == first:
        second = random.choice(TEMPIK_SECOND_WORDS)
    suffix = str(random.randint(10, 99)) if random.random() < 0.8 else ""
    return f"{first}{second}{suffix}"


def tempik_unique_local_part_for_domain(domain: str = "") -> str:
    """50-attempt uniqueness loop against SQLite temp_emails + 4-digit ms timestamp fallback."""
    clean_dom = (domain or "").strip().lstrip("@").lower()
    has_lookup = "get_temp_email_by_address" in globals() and callable(globals()["get_temp_email_by_address"])
    for _ in range(50):
        local = tempik_random_local_part()
        if not clean_dom or not has_lookup:
            return local
        if not get_temp_email_by_address(f"{local}@{clean_dom}"):
            return local
    ms_tail = str(int(time.time() * 1000))[-4:]
    return f"{tempik_random_local_part()}{ms_tail}"

_TEMPMAIL_ORG_LOCK = threading.Lock()
_TEMPMAIL_ORG_INBOX_MEM_CACHE = {}  # { normalized_addr: {"ts": float, "messages": list} }


def get_tempmail_org_config():
    host = (get_setting("tempmail_org_api_host") or TEMPMAIL_ORG_DEFAULT_HOST).strip()
    raw_key = (get_setting("tempmail_org_api_key") or "").strip()
    api_key = decrypt_data(raw_key).strip() if raw_key else ""
    try:
        daily_limit = int(get_setting("tempmail_org_daily_limit") or TEMPMAIL_ORG_SAFE_DAILY_LIMIT)
    except (TypeError, ValueError):
        daily_limit = TEMPMAIL_ORG_SAFE_DAILY_LIMIT
    daily_limit = max(1, min(95, daily_limit))  # Never allow >= 100
    return host, api_key, daily_limit


def _load_quota_state_unlocked(now: float):
    raw = get_setting("tempmail_org_quota_state") or ""
    try:
        state = json.loads(raw) if raw else {}
    except Exception:
        state = {}
    req_ts = [float(t) for t in state.get("req_24h", []) if isinstance(t, (int, float)) and (now - float(t)) < 86400]
    bw_entries = [
        [float(item[0]), int(item[1])]
        for item in state.get("bw_31d", [])
        if isinstance(item, list) and len(item) == 2 and (now - float(item[0])) < (31 * 86400)
    ]
    return {"req_24h": req_ts, "bw_31d": bw_entries}


def _save_quota_state_unlocked(state: dict):
    set_setting("tempmail_org_quota_state", json.dumps(state, separators=(",", ":")))


def get_tempmail_org_quota_snapshot():
    now = time.time()
    _, _, daily_limit = get_tempmail_org_config()
    with _TEMPMAIL_ORG_LOCK:
        state = _load_quota_state_unlocked(now)
    used_24h = len(state["req_24h"])
    bytes_31d = sum(item[1] for item in state["bw_31d"])
    mb_31d = round(bytes_31d / (1024 * 1024), 2)
    oldest_24h = min(state["req_24h"]) if state["req_24h"] else None
    next_slot_sec = max(0, int(86400 - (now - oldest_24h))) if (oldest_24h and used_24h >= daily_limit) else 0
    return {
        "used_24h": used_24h,
        "daily_limit": daily_limit,
        "hard_free_limit": 100,
        "remaining_24h": max(0, daily_limit - used_24h),
        "mb_31d": mb_31d,
        "monthly_limit_mb": TEMPMAIL_ORG_SAFE_MONTHLY_MB,
        "hard_free_monthly_mb": 10240,
        "next_slot_sec": next_slot_sec,
    }


def _tempmail_org_guarded_get(path: str):
    """Single choke-point for ALL outbound RapidAPI HTTP requests.

    Atomically enforces the rolling 24h request cap and 31d bandwidth cap BEFORE
    making any network call, and records actual response bytes afterward.
    """
    host, api_key, daily_limit = get_tempmail_org_config()
    if not api_key:
        return None, 0, "API Key Temp-Mail.org belum dikonfigurasi"

    now = time.time()
    max_bytes_31d = TEMPMAIL_ORG_SAFE_MONTHLY_MB * 1024 * 1024

    with _TEMPMAIL_ORG_LOCK:
        state = _load_quota_state_unlocked(now)
        used_24h = len(state["req_24h"])
        bytes_31d = sum(item[1] for item in state["bw_31d"])

        if used_24h >= daily_limit:
            oldest = min(state["req_24h"])
            wait_min = max(1, int((86400 - (now - oldest)) / 60))
            return (
                None,
                429,
                f"Proteksi $0 aktif: batas aman {daily_limit}/100 request per 24 jam tercapai "
                f"(agar kartu tidak kena overage). Kuota pulih bertahap dalam ~{wait_min} menit, "
                f"atau gunakan Domain Sendiri (Cloudflare) yang gratis tanpa batas.",
            )

        if bytes_31d >= max_bytes_31d:
            return (
                None,
                429,
                f"Proteksi $0 aktif: batas aman bandwidth {TEMPMAIL_ORG_SAFE_MONTHLY_MB} MB/bulan tercapai.",
            )

        # Reserve the request slot BEFORE calling RapidAPI so concurrent calls can never overshoot!
        state["req_24h"].append(now)
        _save_quota_state_unlocked(state)

    try:
        resp = requests.get(
            f"https://{host}{path}",
            headers={
                "X-RapidAPI-Host": host,
                "X-RapidAPI-Key": api_key,
                "Accept": "application/json",
            },
            timeout=15,
            stream=True,
        )
        chunks = []
        total_read = 0
        for chunk in resp.iter_content(chunk_size=16384):
            if not chunk:
                continue
            total_read += len(chunk)
            if total_read > TEMPMAIL_ORG_MAX_RESP_BYTES:
                resp.close()
                with _TEMPMAIL_ORG_LOCK:
                    st = _load_quota_state_unlocked(time.time())
                    st["bw_31d"].append([time.time(), total_read + 1024])
                    _save_quota_state_unlocked(st)
                return None, 413, "Respons email melebihi batas aman 2 MB (proteksi bandwidth $0)."
            chunks.append(chunk)
        raw_bytes = b"".join(chunks)
        status_code = resp.status_code
    except Exception as exc:
        with _TEMPMAIL_ORG_LOCK:
            st = _load_quota_state_unlocked(time.time())
            st["bw_31d"].append([time.time(), 1024])
            _save_quota_state_unlocked(st)
        return None, 0, f"Gagal menghubungi Temp-Mail.org: {exc}"

    with _TEMPMAIL_ORG_LOCK:
        st = _load_quota_state_unlocked(time.time())
        st["bw_31d"].append([time.time(), len(raw_bytes) + 1024])
        _save_quota_state_unlocked(st)

    return raw_bytes, status_code, None


def _get_persisted_domains():
    raw = get_setting("tempmail_org_domains_cache") or ""
    if not raw:
        return 0.0, []
    try:
        obj = json.loads(raw)
        ts = float(obj.get("ts") or 0.0)
        doms = [str(d).strip().lower() for d in obj.get("domains", []) if d]
        return ts, doms
    except Exception:
        return 0.0, []


def _save_persisted_domains(domains: list):
    set_setting(
        "tempmail_org_domains_cache",
        json.dumps({"ts": time.time(), "domains": domains}, separators=(",", ":")),
    )


def tempmail_org_fetch_domains(force_refresh: bool = False):
    now = time.time()
    cached_ts, cached_doms = _get_persisted_domains()
    if not force_refresh and cached_doms and (now - cached_ts) < TEMPMAIL_ORG_DOMAIN_TTL_SEC:
        return list(cached_doms), None

    _, api_key, _ = get_tempmail_org_config()
    if not api_key:
        return list(cached_doms or TEMPMAIL_ORG_FALLBACK_DOMAINS), "API Key Temp-Mail.org belum dikonfigurasi"

    # If never seeded yet and not explicitly forced, seed with verified domains to save 1 API call!
    if not force_refresh and not cached_doms:
        _save_persisted_domains(TEMPMAIL_ORG_FALLBACK_DOMAINS)
        return list(TEMPMAIL_ORG_FALLBACK_DOMAINS), None

    raw_bytes, status_code, err = _tempmail_org_guarded_get("/request/domains/")
    if err or raw_bytes is None:
        return list(cached_doms or TEMPMAIL_ORG_FALLBACK_DOMAINS), err

    if status_code == 200:
        try:
            payload = json.loads(raw_bytes.decode("utf-8", "replace"))
            if isinstance(payload, list):
                cleaned = []
                for item in payload:
                    dom = str(item or "").strip().lstrip("@").lower()
                    if dom and "." in dom and dom not in cleaned:
                        cleaned.append(dom)
                if cleaned:
                    _save_persisted_domains(cleaned)
                    return list(cleaned), None
        except Exception:
            pass

    return list(cached_doms or TEMPMAIL_ORG_FALLBACK_DOMAINS), f"RapidAPI HTTP {status_code}"


def _tempmail_org_random_username(domain: str = "") -> str:
    return tempik_unique_local_part_for_domain(domain)


def fetch_tempmail_org_messages(email_addr: str, respect_cooldown: bool = True):
    normalized_addr = (email_addr or "").strip().lower()
    if not normalized_addr or "@" not in normalized_addr:
        return {"success": False, "error": "Alamat email tidak valid"}

    now = time.time()
    if respect_cooldown:
        cached_entry = _TEMPMAIL_ORG_INBOX_MEM_CACHE.get(normalized_addr)
        if cached_entry and (now - cached_entry["ts"]) < TEMPMAIL_ORG_INBOX_COOLDOWN_SEC:
            return {"success": True, "messages": list(cached_entry["messages"]), "cached": True}

    md5_id = hashlib.md5(normalized_addr.encode("utf-8")).hexdigest()
    raw_bytes, status_code, err = _tempmail_org_guarded_get(f"/request/mail/id/{md5_id}/")
    if err or raw_bytes is None:
        return {"success": False, "error": err or "Gagal mengambil email Temp-Mail.org", "quota_blocked": status_code == 429}

    if status_code == 404:
        _TEMPMAIL_ORG_INBOX_MEM_CACHE[normalized_addr] = {"ts": now, "messages": []}
        return {"success": True, "messages": [], "cached": False}

    try:
        payload = json.loads(raw_bytes.decode("utf-8", "replace"))
    except Exception:
        return {"success": False, "error": f"Respons Temp-Mail.org tidak valid (HTTP {status_code})"}

    if isinstance(payload, dict):
        err_msg = str(payload.get("error") or payload.get("message") or "")
        if "no emails" in err_msg.lower() or (status_code == 200 and "error" in payload and "no " in err_msg.lower()):
            _TEMPMAIL_ORG_INBOX_MEM_CACHE[normalized_addr] = {"ts": now, "messages": []}
            return {"success": True, "messages": [], "cached": False}
        if status_code >= 400 or err_msg:
            return {"success": False, "error": err_msg or f"HTTP {status_code}"}
        _TEMPMAIL_ORG_INBOX_MEM_CACHE[normalized_addr] = {"ts": now, "messages": []}
        return {"success": True, "messages": [], "cached": False}

    if not isinstance(payload, list):
        _TEMPMAIL_ORG_INBOX_MEM_CACHE[normalized_addr] = {"ts": now, "messages": []}
        return {"success": True, "messages": [], "cached": False}

    unified = []
    for item in payload:
        if not isinstance(item, dict):
            continue
        oid_val = ""
        if isinstance(item.get("_id"), dict):
            oid_val = str(item["_id"].get("oid") or "")
        raw_id = str(
            item.get("mail_id")
            or item.get("mail_unique_id")
            or oid_val
            or hashlib.md5(
                f"{normalized_addr}:{item.get('mail_timestamp')}:{item.get('mail_subject')}".encode("utf-8")
            ).hexdigest()
        ).strip()
        safe_id = re.sub(r"[^A-Za-z0-9._-]", "_", raw_id) or hashlib.md5(raw_id.encode("utf-8")).hexdigest()

        from_addr = str(item.get("mail_from") or "Tidak diketahui").strip()
        subject = str(item.get("mail_subject") or "Tanpa Subjek").strip()
        raw_html = item.get("mail_html")
        if isinstance(raw_html, list):
            html_body = str(raw_html[0] if raw_html else "")
        else:
            html_body = str(raw_html or "")
        if not html_body:
            text_only = str(item.get("mail_text_only") or "")
            if "<" in text_only and ">" in text_only:
                html_body = text_only

        text_body = str(item.get("mail_text") or item.get("mail_preview") or "").strip()
        if not text_body and html_body:
            text_body = re.sub(r"<[^>]+>", " ", html_body)
            text_body = re.sub(r"\s+", " ", text_body).strip()

        raw_ts = item.get("mail_timestamp")
        try:
            ts = int(float(raw_ts)) if raw_ts is not None else int(time.time())
        except (TypeError, ValueError):
            ts = int(time.time())

        unified.append({
            "id": safe_id,
            "from_address": from_addr,
            "subject": subject,
            "content": text_body,
            "html_content": html_body,
            "has_html": bool(html_body),
            "timestamp": ts,
        })

    unified.sort(key=lambda m: m.get("timestamp", 0), reverse=True)
    _TEMPMAIL_ORG_INBOX_MEM_CACHE[normalized_addr] = {"ts": now, "messages": unified}
    return {"success": True, "messages": unified, "cached": False}


@app.route("/api/tempmail-org/domains", methods=["GET"])
@login_required
def api_get_tempmail_org_domains():
    force = request.args.get("refresh") == "1"
    domains, warn = tempmail_org_fetch_domains(force_refresh=force)
    _, api_key, _ = get_tempmail_org_config()
    return jsonify({
        "success": True,
        "configured": bool(api_key),
        "domains": [{"domain": d} for d in domains],
        "quota": get_tempmail_org_quota_snapshot(),
        "warning": warn or "",
    })


@app.route("/api/tempmail-org/status", methods=["GET"])
@login_required
def api_get_tempmail_org_status():
    host, api_key, _ = get_tempmail_org_config()
    domains, _ = tempmail_org_fetch_domains(force_refresh=False)
    return jsonify({
        "success": True,
        "configured": bool(api_key),
        "host": host,
        "domain_count": len(domains),
        "quota": get_tempmail_org_quota_snapshot(),
    })


@app.route("/api/tempmail-org/settings", methods=["POST"])
@login_required
def api_save_tempmail_org_settings():
    data = request.json or {}
    new_host = str(data.get("api_host") or TEMPMAIL_ORG_DEFAULT_HOST).strip()
    new_key = str(data.get("api_key") or "").strip()
    if "daily_limit" in data:
        try:
            lim = max(1, min(95, int(data["daily_limit"])))
            set_setting("tempmail_org_daily_limit", str(lim))
        except (TypeError, ValueError):
            pass
    if new_key:
        set_setting("tempmail_org_api_host", new_host)
        set_setting("tempmail_org_api_key", encrypt_data(new_key))
    domains, warn = tempmail_org_fetch_domains(force_refresh=bool(new_key))
    return jsonify({
        "success": True,
        "domain_count": len(domains),
        "domains": [{"domain": d} for d in domains],
        "quota": get_tempmail_org_quota_snapshot(),
        "warning": warn or "",
    })


def _format_cached_or_fresh_tempmail_org_rows(email_addr: str, fallback_unified: list):
    cached = get_temp_email_messages(email_addr)
    source_rows = cached if cached else fallback_unified
    formatted = []
    for msg in source_rows:
        mid = msg.get("message_id") or msg.get("id")
        ts = msg.get("timestamp", 0)
        formatted.append({
            "id": mid,
            "from": msg.get("from_address", "Tidak diketahui"),
            "subject": msg.get("subject", "Tanpa Subjek"),
            "body_preview": (msg.get("content", "") or "")[:200],
            "date": ts or msg.get("created_at", ""),
            "timestamp": ts,
            "has_html": 1 if msg.get("has_html") else 0,
        })
    return formatted


def _install_tempmail_org_route_wrappers():
    orig_generate = app.view_functions.get("api_generate_temp_email")
    orig_generate_batch = app.view_functions.get("api_generate_temp_emails_batch")
    orig_list_msgs = app.view_functions.get("api_get_temp_email_messages")
    orig_detail_msg = app.view_functions.get("api_get_temp_email_message_detail")
    orig_refresh_msgs = app.view_functions.get("api_refresh_temp_email_messages")

    if orig_generate and not getattr(orig_generate, "_tempmail_org_wrapped", False):
        @login_required
        def wrapped_generate_temp_email(*args, **kwargs):
            data = request.json or {}
            if data.get("provider") != "tempmail_org":
                return orig_generate(*args, **kwargs)

            _, api_key, _ = get_tempmail_org_config()
            if not api_key:
                return jsonify({"success": False, "error": "API Key Temp-Mail.org belum dikonfigurasi"})

            # Uses 7-day SQLite cached domains -> 0 RapidAPI requests!
            domains, _ = tempmail_org_fetch_domains(force_refresh=False)
            domain = str(data.get("domain") or "").strip().lstrip("@").lower()
            if not domain:
                domain = domains[0] if domains else TEMPMAIL_ORG_FALLBACK_DOMAINS[0]
            elif domains and domain not in domains:
                return jsonify({"success": False, "error": f"Domain @{domain} tidak tersedia di Temp-Mail.org"})

            raw_user = str(data.get("username") or data.get("prefix") or "").strip().lower()
            if raw_user:
                if not re.fullmatch(r"[a-z0-9._-]{3,36}", raw_user):
                    return jsonify({"success": False, "error": "Nama pengguna harus 3-36 karakter (huruf kecil, angka, titik, strip)"})
                username = raw_user
            else:
                username = _tempmail_org_random_username(domain)

            email_addr = f"{username}@{domain}"
            if get_temp_email_by_address(email_addr):
                if not raw_user:
                    username = _tempmail_org_random_username() + str(random.randint(10, 99))
                    email_addr = f"{username}@{domain}"
                else:
                    return jsonify({"success": False, "error": "Alamat email sudah ada"})

            if add_temp_email(email_addr, provider="tempmail_org"):
                return jsonify({
                    "success": True,
                    "email": email_addr,
                    "message": "Temp-Mail.org berhasil dibuat (0 request kuota terpakai)",
                    "quota": get_tempmail_org_quota_snapshot(),
                })
            return jsonify({"success": False, "error": "Alamat email sudah ada"})

        wrapped_generate_temp_email._tempmail_org_wrapped = True
        app.view_functions["api_generate_temp_email"] = wrapped_generate_temp_email

    if orig_generate_batch and not getattr(orig_generate_batch, "_tempmail_org_wrapped", False):
        @login_required
        def wrapped_generate_temp_emails_batch(*args, **kwargs):
            data = request.json or {}
            if data.get("provider") != "tempmail_org":
                return orig_generate_batch(*args, **kwargs)

            _, api_key, _ = get_tempmail_org_config()
            if not api_key:
                return jsonify({"success": False, "error": "API Key Temp-Mail.org belum dikonfigurasi"})

            try:
                count = int(data.get("count", 1))
            except (TypeError, ValueError):
                count = 1
            if count < 1 or count > 50:
                return jsonify({"success": False, "error": "Jumlah harus antara 1-50"})

            domains, _ = tempmail_org_fetch_domains(force_refresh=False)
            domain = str(data.get("domain") or "").strip().lstrip("@").lower()
            if not domain:
                domain = domains[0] if domains else TEMPMAIL_ORG_FALLBACK_DOMAINS[0]

            raw_usernames = data.get("usernames")
            usernames = []
            if isinstance(raw_usernames, list) and raw_usernames:
                for u in raw_usernames[:count]:
                    cu = re.sub(r"[^a-z0-9._-]", "", str(u or "").strip().lower())
                    if len(cu) >= 3:
                        usernames.append(cu)
            while len(usernames) < count:
                candidate = _tempmail_org_random_username(domain)
                if candidate not in usernames:
                    usernames.append(candidate)

            created_emails = []
            created_ids = []
            failures = []
            for idx, uname in enumerate(usernames[:count]):
                email_addr = f"{uname}@{domain}"
                if add_temp_email(email_addr, provider="tempmail_org"):
                    created_emails.append(email_addr)
                    row = get_temp_email_by_address(email_addr)
                    if row:
                        created_ids.append(int(row["id"]))
                else:
                    failures.append({"index": idx + 1, "username": uname, "email": email_addr, "error": "Alamat sudah ada"})

            tagged_count = bind_temp_email_tags(created_ids, data.get("tag_ids", [])) if "bind_temp_email_tags" in globals() else 0
            return jsonify({
                "success": bool(created_emails),
                "emails": created_emails,
                "created_count": len(created_emails),
                "failed_count": count - len(created_emails),
                "failures": failures,
                "tagged_count": tagged_count,
                "quota": get_tempmail_org_quota_snapshot(),
                "message": f"Berhasil membuat {len(created_emails)} alamat Temp-Mail.org" if created_emails else "",
                "error": "" if created_emails else (failures[0]["error"] if failures else "Gagal membuat Temp-Mail.org"),
            })

        wrapped_generate_temp_emails_batch._tempmail_org_wrapped = True
        app.view_functions["api_generate_temp_emails_batch"] = wrapped_generate_temp_emails_batch

    if orig_list_msgs and not getattr(orig_list_msgs, "_tempmail_org_wrapped", False):
        @login_required
        def wrapped_get_temp_email_messages(email_addr, *args, **kwargs):
            temp_email = get_temp_email_by_address(email_addr)
            if not temp_email or temp_email.get("provider") != "tempmail_org":
                return orig_list_msgs(email_addr, *args, **kwargs)

            res = fetch_tempmail_org_messages(email_addr, respect_cooldown=True)
            if not res.get("success"):
                # Even if daily quota guard blocks outbound call, still return already-saved SQLite emails if any!
                existing = _format_cached_or_fresh_tempmail_org_rows(email_addr, [])
                if existing and res.get("quota_blocked"):
                    q = get_tempmail_org_quota_snapshot()
                    return jsonify({
                        "success": True,
                        "emails": existing,
                        "count": len(existing),
                        "method": f"Temp-Mail.org (Cache · {q['used_24h']}/{q['daily_limit']} req)",
                        "quota": q,
                    })
                return jsonify({"success": False, "error": res.get("error", "Gagal mengambil email Temp-Mail.org"), "quota": get_tempmail_org_quota_snapshot()})

            unified = res.get("messages", [])
            save_temp_email_messages(email_addr, unified)
            formatted = _format_cached_or_fresh_tempmail_org_rows(email_addr, unified)
            q = get_tempmail_org_quota_snapshot()

            return jsonify({
                "success": True,
                "emails": formatted,
                "count": len(formatted),
                "method": f"Temp-Mail.org ({q['used_24h']}/{q['daily_limit']} req)",
                "quota": q,
            })

        wrapped_get_temp_email_messages._tempmail_org_wrapped = True
        app.view_functions["api_get_temp_email_messages"] = wrapped_get_temp_email_messages

    if orig_refresh_msgs and not getattr(orig_refresh_msgs, "_tempmail_org_wrapped", False):
        @login_required
        def wrapped_refresh_temp_email_messages(email_addr, *args, **kwargs):
            temp_email = get_temp_email_by_address(email_addr)
            if not temp_email or temp_email.get("provider") != "tempmail_org":
                return orig_refresh_msgs(email_addr, *args, **kwargs)

            res = fetch_tempmail_org_messages(email_addr, respect_cooldown=True)
            if not res.get("success"):
                return jsonify({"success": False, "error": res.get("error", "Gagal menyegarkan email Temp-Mail.org"), "quota": get_tempmail_org_quota_snapshot()})

            unified = res.get("messages", [])
            saved = save_temp_email_messages(email_addr, unified)
            formatted = _format_cached_or_fresh_tempmail_org_rows(email_addr, unified)
            q = get_tempmail_org_quota_snapshot()

            return jsonify({
                "success": True,
                "emails": formatted,
                "count": len(formatted),
                "new_count": saved,
                "cached": bool(res.get("cached")),
                "method": f"Temp-Mail.org ({q['used_24h']}/{q['daily_limit']} req)",
                "quota": q,
            })

        wrapped_refresh_temp_email_messages._tempmail_org_wrapped = True
        app.view_functions["api_refresh_temp_email_messages"] = wrapped_refresh_temp_email_messages

    if orig_detail_msg and not getattr(orig_detail_msg, "_tempmail_org_wrapped", False):
        @login_required
        def wrapped_get_temp_email_message_detail(email_addr, message_id, *args, **kwargs):
            temp_email = get_temp_email_by_address(email_addr)
            if not temp_email or temp_email.get("provider") != "tempmail_org":
                return orig_detail_msg(email_addr, message_id, *args, **kwargs)

            # 100% served from local SQLite cache -> 0 RapidAPI requests when opening an email!
            msg = get_temp_email_message_by_id(message_id)
            if not msg:
                res = fetch_tempmail_org_messages(email_addr, respect_cooldown=True)
                if res.get("success"):
                    save_temp_email_messages(email_addr, res.get("messages", []))
                    msg = get_temp_email_message_by_id(message_id)

            if msg:
                has_html = bool(msg.get("has_html") and msg.get("html_content"))
                return jsonify({
                    "success": True,
                    "email": {
                        "id": msg.get("message_id"),
                        "from": msg.get("from_address", "Tidak diketahui"),
                        "to": email_addr,
                        "subject": msg.get("subject", "Tanpa Subjek"),
                        "body": msg.get("html_content") if has_html else (msg.get("content") or ""),
                        "body_type": "html" if has_html else "text",
                        "date": msg.get("timestamp") or msg.get("created_at", ""),
                        "timestamp": msg.get("timestamp", 0),
                    },
                })
            return jsonify({"success": False, "error": "Pesan tidak ditemukan"})

        wrapped_get_temp_email_message_detail._tempmail_org_wrapped = True
        app.view_functions["api_get_temp_email_message_detail"] = wrapped_get_temp_email_message_detail


def _install_tempik_global_name_generators():
    """Upgrade global random Temp Mail username generators across Cloudflare & GPTMail to tempik human-like names."""
    globals()["generate_random_temp_name"] = lambda *_args, **_kwargs: tempik_unique_local_part_for_domain("")

    orig_gptmail_gen = globals().get("generate_temp_email")
    if callable(orig_gptmail_gen) and not getattr(orig_gptmail_gen, "_tempik_wrapped", False):
        def wrapped_gptmail_generate_temp_email(prefix=None, domain=None):
            chosen_prefix = (prefix or "").strip() or tempik_random_local_part()
            addr = orig_gptmail_gen(chosen_prefix, domain)
            if addr:
                return addr
            # Fallback to another tempik candidate, then upstream default if prefix unsupported
            addr2 = orig_gptmail_gen(tempik_unique_local_part_for_domain(domain or ""), domain)
            if addr2:
                return addr2
            return orig_gptmail_gen(prefix, domain)

        wrapped_gptmail_generate_temp_email._tempik_wrapped = True
        globals()["generate_temp_email"] = wrapped_gptmail_generate_temp_email


def _install_birrulabs_favicon():
    """Replace legacy emoji #1a1a1a favicon with Birrulabs Mail Liquid Glass vector SVG + PWA icons, manifest & SW."""
    svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#2E9BFF"/>
      <stop offset="52%" stop-color="#007AFF"/>
      <stop offset="100%" stop-color="#0051D5"/>
    </linearGradient>
    <linearGradient id="shine" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="15" fill="url(#bg)"/>
  <rect x="1" y="1" width="62" height="30" rx="14" fill="url(#shine)"/>
  <rect x="13" y="19" width="38" height="26" rx="5.5" fill="none" stroke="#FFFFFF" stroke-width="3.6" stroke-linejoin="round"/>
  <path d="M14.5 21.5L32 34L49.5 21.5" fill="none" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>'''

    def birrulabs_favicon():
        resp = make_response(svg)
        resp.headers["Content-Type"] = "image/svg+xml"
        resp.headers["Cache-Control"] = "public, max-age=86400"
        return resp

    if "favicon" in app.view_functions:
        app.view_functions["favicon"] = birrulabs_favicon

    _png_cache: Dict[int, bytes] = {}

    def _dist_to_segment(px: float, py: float, x1: float, y1: float, x2: float, y2: float) -> float:
        dx, dy = x2 - x1, y2 - y1
        denom = dx * dx + dy * dy
        if denom <= 1e-9:
            return ((px - x1) ** 2 + (py - y1) ** 2) ** 0.5
        t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / denom))
        proj_x = x1 + t * dx
        proj_y = y1 + t * dy
        return ((px - proj_x) ** 2 + (py - proj_y) ** 2) ** 0.5

    def _build_birrulabs_png_icon(size: int, maskable: bool = False) -> bytes:
        cache_key = size * (2 if maskable else 1)
        if cache_key in _png_cache:
            return _png_cache[cache_key]

        s = float(size)
        rad = 0.0 if maskable else 0.225 * s
        stroke_half = max(1.3, 0.029 * s)
        ex1, ey1, ex2, ey2 = 0.21 * s, 0.30 * s, 0.79 * s, 0.70 * s
        er = 0.075 * s
        fx1, fy1 = 0.23 * s, 0.33 * s
        fmx, fmy = 0.50 * s, 0.535 * s
        fx2, fy2 = 0.77 * s, 0.33 * s

        raw_rows = bytearray()
        for y in range(size):
            raw_rows.append(0)  # PNG filter type 0
            py = y + 0.5
            gy = py / s
            for x in range(size):
                px = x + 0.5
                gx = px / s

                # Rounded-rect outer alpha
                alpha = 255
                if not maskable:
                    qx = abs(px - 0.5 * s) - (0.5 * s - rad)
                    qy = abs(py - 0.5 * s) - (0.5 * s - rad)
                    outside = ((max(qx, 0.0) ** 2 + max(qy, 0.0) ** 2) ** 0.5) + min(max(qx, qy), 0.0) - rad
                    if outside > 0.7:
                        raw_rows.extend((0, 0, 0, 0))
                        continue
                    elif outside > -0.7:
                        alpha = int(255 * (0.7 - outside) / 1.4)

                # Liquid Glass royal-blue gradient (#2E9BFF -> #007AFF -> #0051D5) + top specular highlight
                t = max(0.0, min(1.0, 0.55 * gx + 0.45 * gy))
                r = int(46 * (1.0 - t) + 0 * t)
                g = int(155 * (1.0 - t) + 88 * t)
                b = int(255 * (1.0 - t) + 216 * t)
                if gy < 0.48:
                    shine = 0.22 * (1.0 - gy / 0.48)
                    r = min(255, int(r + (255 - r) * shine))
                    g = min(255, int(g + (255 - g) * shine))
                    b = min(255, int(b + (255 - b) * shine))

                # Envelope rounded-rect border distance
                iqx = abs(px - 0.5 * s) - (0.5 * (ex2 - ex1) - er)
                iqy = abs(py - 0.5 * s) - (0.5 * (ey2 - ey1) - er)
                rect_sdf = ((max(iqx, 0.0) ** 2 + max(iqy, 0.0) ** 2) ** 0.5) + min(max(iqx, iqy), 0.0) - er
                d_border = abs(rect_sdf)

                # Envelope V-flap distance
                d_flap = min(
                    _dist_to_segment(px, py, fx1, fy1, fmx, fmy),
                    _dist_to_segment(px, py, fmx, fmy, fx2, fy2),
                )
                d_glyph = min(d_border, d_flap)
                if d_glyph < stroke_half + 0.75:
                    cov = max(0.0, min(1.0, (stroke_half + 0.75 - d_glyph) / 1.3))
                    r = int(r * (1.0 - cov) + 255 * cov)
                    g = int(g * (1.0 - cov) + 255 * cov)
                    b = int(b * (1.0 - cov) + 255 * cov)

                raw_rows.extend((r, g, b, alpha))

        def _chunk(tag: bytes, payload: bytes) -> bytes:
            crc = zlib.crc32(tag + payload) & 0xFFFFFFFF
            return struct.pack(">I", len(payload)) + tag + payload + struct.pack(">I", crc)

        ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
        png = (
            b"\x89PNG\r\n\x1a\n"
            + _chunk(b"IHDR", ihdr)
            + _chunk(b"IDAT", zlib.compress(bytes(raw_rows), 6))
            + _chunk(b"IEND", b"")
        )
        _png_cache[cache_key] = png
        return png

    if "birrulabs_pwa_manifest" not in app.view_functions:
        @app.route("/manifest.webmanifest", methods=["GET"])
        def birrulabs_pwa_manifest():
            manifest = {
                "id": "/",
                "name": "Birrulabs Mail",
                "short_name": "Birrulabs Mail",
                "description": "Manajemen Email Outlook, Gmail & Temp Mail Pribadi",
                "lang": "id",
                "start_url": "/",
                "scope": "/",
                "display": "standalone",
                "orientation": "any",
                "background_color": "#eaf0fa",
                "theme_color": "#007AFF",
                "icons": [
                    {"src": "/pwa-icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
                    {"src": "/pwa-icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
                    {"src": "/pwa-icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
                    {"src": "/favicon.ico?v=birru1", "sizes": "any", "type": "image/svg+xml", "purpose": "any"},
                ],
            }
            resp = make_response(json.dumps(manifest, ensure_ascii=False))
            resp.headers["Content-Type"] = "application/manifest+json; charset=utf-8"
            resp.headers["Cache-Control"] = "public, max-age=3600"
            return resp

        @app.route("/apple-touch-icon.png", methods=["GET"])
        def birrulabs_apple_touch_icon():
            resp = make_response(_build_birrulabs_png_icon(180, maskable=True))
            resp.headers["Content-Type"] = "image/png"
            resp.headers["Cache-Control"] = "public, max-age=86400"
            return resp

        @app.route("/pwa-icon-192.png", methods=["GET"])
        def birrulabs_pwa_icon_192():
            resp = make_response(_build_birrulabs_png_icon(192, maskable=False))
            resp.headers["Content-Type"] = "image/png"
            resp.headers["Cache-Control"] = "public, max-age=86400"
            return resp

        @app.route("/pwa-icon-512.png", methods=["GET"])
        def birrulabs_pwa_icon_512():
            resp = make_response(_build_birrulabs_png_icon(512, maskable=False))
            resp.headers["Content-Type"] = "image/png"
            resp.headers["Cache-Control"] = "public, max-age=86400"
            return resp

        @app.route("/pwa-icon-maskable-512.png", methods=["GET"])
        def birrulabs_pwa_icon_maskable_512():
            resp = make_response(_build_birrulabs_png_icon(512, maskable=True))
            resp.headers["Content-Type"] = "image/png"
            resp.headers["Cache-Control"] = "public, max-age=86400"
            return resp

        @app.route("/sw.js", methods=["GET"])
        def birrulabs_service_worker():
            sw_code = """/* Birrulabs Mail PWA Service Worker — Fast Cache-First for Versioned Assets */
const CACHE_NAME = 'birrulabs-mail-pwa-v2';
const PRECACHE_ASSETS = ['/favicon.ico?v=birru1', '/pwa-icon-192.png', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never cache dynamic HTML, auth, share, or API responses
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/share/') || url.pathname === '/' || url.pathname === '/login' || url.pathname === '/logout') {
    return;
  }
  // Cache-first for content-hash versioned /static/*?v=... assets (instant repeat loads!)
  const isVersionedStatic = url.pathname.startsWith('/static/') && url.searchParams.has('v');
  const isIconAsset = url.pathname.endsWith('.png') || url.pathname.endsWith('.ico') || url.pathname.endsWith('.webmanifest');
  if (isVersionedStatic || isIconAsset) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
          }
          return res;
        });
      })
    );
    return;
  }
  event.respondWith(fetch(req).catch(() => caches.match(req)));
});
"""
            resp = make_response(sw_code)
            resp.headers["Content-Type"] = "application/javascript; charset=utf-8"
            resp.headers["Service-Worker-Allowed"] = "/"
            resp.headers["Cache-Control"] = "no-cache"
            return resp


# ==============================================================================
# Cloudflare Temp Mail Custom TTL (Default 24h) + Temp Mail Guest Share Links
# ==============================================================================
CF_TEMPMAIL_TTL_DAYS = 1
CF_TEMPMAIL_TTL_HOURS = 24
CF_TEMPMAIL_TTL_SECONDS = 86400
CF_TEMPMAIL_D1_SWEEP_COOLDOWN_SECONDS = 1800  # Sweep remote Cloudflare D1 every 30 min
TEMP_SHARE_ID_FLOOR = 100000
_CF_TTL_LOCK = threading.Lock()
_TEMP_SHARE_SCHEMA_READY = False


def _ensure_temp_email_custom_ttl_and_share_schema(db=None):
    global _TEMP_SHARE_SCHEMA_READY
    database = db or get_db()
    if _TEMP_SHARE_SCHEMA_READY:
        return
    cols = {row[1] for row in database.execute("PRAGMA table_info(temp_emails)").fetchall()}
    altered = False
    if "custom_expires_at" not in cols:
        database.execute("ALTER TABLE temp_emails ADD COLUMN custom_expires_at TIMESTAMP")
        altered = True
    if "never_expires" not in cols:
        database.execute("ALTER TABLE temp_emails ADD COLUMN never_expires INTEGER DEFAULT 0")
        altered = True

    database.execute(
        """
        CREATE TABLE IF NOT EXISTS temp_email_share_links (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            temp_email_id INTEGER NOT NULL,
            email_address TEXT NOT NULL,
            token_hash TEXT UNIQUE NOT NULL,
            token_encrypted TEXT NOT NULL,
            access_code_hash TEXT,
            allow_actions INTEGER NOT NULL DEFAULT 0,
            expires_at TIMESTAMP,
            never_expires INTEGER NOT NULL DEFAULT 0,
            max_email_count INTEGER,
            revoked_at TIMESTAMP,
            last_accessed_at TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """
    )
    database.execute(
        "CREATE INDEX IF NOT EXISTS idx_temp_email_share_links_email ON temp_email_share_links(email_address, created_at)"
    )
    seq_row = database.execute(
        "SELECT seq FROM sqlite_sequence WHERE name = 'temp_email_share_links'"
    ).fetchone()
    if not seq_row:
        database.execute(
            "INSERT INTO sqlite_sequence (name, seq) VALUES ('temp_email_share_links', ?)",
            (TEMP_SHARE_ID_FLOOR,),
        )
        altered = True
    elif int(seq_row[0] or 0) < TEMP_SHARE_ID_FLOOR:
        database.execute(
            "UPDATE sqlite_sequence SET seq = ? WHERE name = 'temp_email_share_links'",
            (TEMP_SHARE_ID_FLOOR,),
        )
        altered = True

    if altered:
        database.commit()
    _TEMP_SHARE_SCHEMA_READY = True


def _parse_utc_dt(val) -> Optional[datetime]:
    if not val:
        return None
    raw = str(val).strip().replace("T", " ").replace("Z", "")
    if "+" in raw:
        raw = raw.split("+", 1)[0].strip()
    if len(raw) >= 19:
        raw = raw[:19]
    try:
        return datetime.strptime(raw, "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
    except Exception:
        return None


def _format_utc_sql(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def _compute_cf_ttl_meta(item: Dict[str, Any]) -> Dict[str, Any]:
    if int(item.get("never_expires") or 0) == 1:
        return {
            "never_expires": True,
            "expires_at": None,
            "remaining_seconds": None,
            "ttl_hours": None,
        }
    now_dt = datetime.now(timezone.utc)
    exp_dt = _parse_utc_dt(item.get("custom_expires_at"))
    if exp_dt is None:
        created_dt = _parse_utc_dt(item.get("created_at"))
        if created_dt is not None:
            exp_dt = created_dt + timedelta(seconds=CF_TEMPMAIL_TTL_SECONDS)
    if exp_dt is None:
        return {
            "never_expires": False,
            "expires_at": None,
            "remaining_seconds": CF_TEMPMAIL_TTL_SECONDS,
            "ttl_hours": CF_TEMPMAIL_TTL_HOURS,
        }
    rem = max(0, int((exp_dt - now_dt).total_seconds()))
    created_dt = _parse_utc_dt(item.get("created_at")) or now_dt
    total_hours = max(1, round((exp_dt - created_dt).total_seconds() / 3600))
    return {
        "never_expires": False,
        "expires_at": _format_utc_sql(exp_dt),
        "remaining_seconds": rem,
        "ttl_hours": total_hours,
    }


def apply_temp_email_custom_ttl(
    emails: List[str],
    duration_minutes: Optional[int] = None,
    never_expires: bool = False,
    only_extend: bool = False,
) -> int:
    """Set or extend custom expiration on one or more temp_emails rows."""
    cleaned = [str(e or "").strip().lower() for e in (emails or []) if str(e or "").strip()]
    if not cleaned:
        return 0
    db = get_db()
    _ensure_temp_email_custom_ttl_and_share_schema(db)
    now_dt = datetime.now(timezone.utc)
    target_exp_dt = None if never_expires else (
        now_dt + timedelta(minutes=max(1, int(duration_minutes or 1440)))
    )
    target_exp_sql = _format_utc_sql(target_exp_dt) if target_exp_dt else None

    updated = 0
    for addr in cleaned:
        row = db.execute("SELECT * FROM temp_emails WHERE LOWER(email) = ?", (addr,)).fetchone()
        if not row:
            continue
        item = dict(row)
        if only_extend:
            if int(item.get("never_expires") or 0) == 1:
                continue
            if not never_expires and target_exp_dt is not None:
                cur_exp = _parse_utc_dt(item.get("custom_expires_at"))
                if cur_exp is None:
                    c_dt = _parse_utc_dt(item.get("created_at"))
                    if c_dt is not None:
                        cur_exp = c_dt + timedelta(seconds=CF_TEMPMAIL_TTL_SECONDS)
                if cur_exp is not None and cur_exp >= target_exp_dt:
                    continue
        db.execute(
            """
            UPDATE temp_emails
            SET never_expires = ?,
                custom_expires_at = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            """,
            (1 if never_expires else 0, None if never_expires else target_exp_sql, item["id"]),
        )
        updated += 1
    if updated:
        db.commit()
    return updated


def _build_cf_worker_safe_auto_cleanup_payload() -> Dict[str, Any]:
    """Auto-clean unknown catch-all mails & sendbox after 1 day on D1, while per-address TTL is managed by VPS."""
    return {
        "enableMailsAutoCleanup": False,
        "cleanMailsDays": CF_TEMPMAIL_TTL_DAYS,
        "enableUnknowMailsAutoCleanup": True,
        "cleanUnknowMailsDays": CF_TEMPMAIL_TTL_DAYS,
        "enableSendBoxAutoCleanup": True,
        "cleanSendBoxDays": CF_TEMPMAIL_TTL_DAYS,
        "enableAddressAutoCleanup": False,
        "cleanAddressDays": CF_TEMPMAIL_TTL_DAYS,
        "enableInactiveAddressAutoCleanup": False,
        "cleanInactiveAddressDays": CF_TEMPMAIL_TTL_DAYS,
        "enableUnboundAddressAutoCleanup": False,
        "cleanUnboundAddressDays": CF_TEMPMAIL_TTL_DAYS,
        "enableEmptyAddressAutoCleanup": False,
        "cleanEmptyAddressDays": CF_TEMPMAIL_TTL_DAYS,
    }


def purge_expired_cloudflare_tempmails(run_remote_d1: bool = False, force_remote_d1: bool = False) -> Dict[str, Any]:
    """Purge expired Cloudflare addresses & messages respecting per-address custom_expires_at / never_expires."""
    if not _CF_TTL_LOCK.acquire(blocking=False):
        return {"skipped": True, "reason": "busy"}

    try:
        db = get_db()
        _ensure_temp_email_custom_ttl_and_share_schema(db)
        deleted_addresses: List[str] = []
        deleted_messages = 0

        # 1. Find expired Cloudflare addresses in local SQLite (default 24h unless custom_expires_at or never_expires=1)
        expired_rows = db.execute(
            """
            SELECT *
            FROM temp_emails
            WHERE provider = 'cloudflare'
              AND COALESCE(never_expires, 0) = 0
              AND created_at IS NOT NULL
              AND datetime(COALESCE(custom_expires_at, datetime(created_at, '+24 hours'))) <= datetime('now')
            """
        ).fetchall()

        cleanup_fn = globals().get("cleanup_temp_email_provider_resource")
        for row in expired_rows:
            item = dict(row)
            addr = item.get("email", "")
            row_id = item.get("id")
            if callable(cleanup_fn):
                try:
                    cleanup_fn(item)
                except Exception:
                    pass
            if addr:
                cur_m = db.execute("DELETE FROM temp_email_messages WHERE email_address = ?", (addr,))
                deleted_messages += max(0, int(cur_m.rowcount or 0))
            if row_id is not None:
                try:
                    db.execute("DELETE FROM temp_email_tags WHERE temp_email_id = ?", (row_id,))
                except Exception:
                    pass
                try:
                    db.execute(
                        "UPDATE temp_email_share_links SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP WHERE temp_email_id = ?",
                        (row_id,),
                    )
                except Exception:
                    pass
                db.execute("DELETE FROM temp_emails WHERE id = ?", (row_id,))
            if addr:
                deleted_addresses.append(addr)

        # 2. Purge orphaned temp_email_messages whose parent temp_emails row no longer exists
        cur_old_msg = db.execute(
            """
            DELETE FROM temp_email_messages
            WHERE email_address NOT IN (SELECT email FROM temp_emails)
            """
        )
        deleted_messages += max(0, int(cur_old_msg.rowcount or 0))

        if deleted_addresses or deleted_messages > 0:
            db.commit()
            try:
                db.execute("PRAGMA optimize")
            except Exception:
                pass

        # 3. Sweep remote Cloudflare Worker D1 (catch-all mails_unknow & sendbox > 1 day + orphan D1 addresses > 24h)
        d1_results: List[Dict[str, Any]] = []
        if run_remote_d1:
            now_ts = int(time.time())
            try:
                last_ts = int(get_setting("cf_tempmail_last_d1_sweep_ts", "0") or 0)
            except (TypeError, ValueError):
                last_ts = 0

            if force_remote_d1 or (now_ts - last_ts >= CF_TEMPMAIL_D1_SWEEP_COOLDOWN_SECONDS):
                set_setting("cf_tempmail_last_d1_sweep_ts", str(now_ts))
                active_cf_emails = {
                    str(r[0] or "").strip().lower()
                    for r in db.execute("SELECT email FROM temp_emails WHERE provider = 'cloudflare'").fetchall()
                    if r[0]
                }
                list_cf_fn = globals().get("list_cloudflare_channels")
                req_cf_fn = globals().get("cloudflare_temp_request")
                get_addrs_fn = globals().get("cloudflare_get_admin_addresses")
                del_addr_fn = globals().get("cloudflare_delete_address")
                norm_addr_fn = globals().get("normalize_cloudflare_address_item")

                channels = list_cf_fn(include_disabled=False) if callable(list_cf_fn) else []
                auto_payload = _build_cf_worker_safe_auto_cleanup_payload()
                cutoff_dt = datetime.now(timezone.utc) - timedelta(seconds=CF_TEMPMAIL_TTL_SECONDS)

                for ch in channels:
                    cid = ch.get("id")
                    sync_key = f"cf_tempmail_autoclean_custom_v2_{cid}"
                    if force_remote_d1 or get_setting(sync_key, "") != "1":
                        res_cfg = req_cf_fn(
                            "POST",
                            "/admin/auto_cleanup",
                            admin_auth=True,
                            json_data=auto_payload,
                            channel=ch,
                        )
                        if isinstance(res_cfg, dict) and res_cfg.get("success"):
                            set_setting(sync_key, "1")

                    ch_clean_ok = True
                    for clean_type in ("mails_unknow", "sendbox"):
                        res_c = req_cf_fn(
                            "POST",
                            "/admin/cleanup",
                            admin_auth=True,
                            json_data={"cleanType": clean_type, "cleanDays": CF_TEMPMAIL_TTL_DAYS},
                            channel=ch,
                        )
                        if not (isinstance(res_c, dict) and res_c.get("success")):
                            ch_clean_ok = False

                    orphan_deleted = 0
                    if callable(get_addrs_fn) and callable(del_addr_fn) and callable(norm_addr_fn):
                        try:
                            addr_res = get_addrs_fn(limit=100, offset=0, query="", channel=ch)
                            if isinstance(addr_res, dict) and addr_res.get("success"):
                                for raw_item in addr_res.get("addresses") or []:
                                    item_email, addr_id = norm_addr_fn(raw_item)
                                    if not item_email or not addr_id:
                                        continue
                                    if item_email.strip().lower() in active_cf_emails:
                                        continue
                                    c_dt = _parse_utc_dt(raw_item.get("created_at") if isinstance(raw_item, dict) else None)
                                    if c_dt is not None and c_dt <= cutoff_dt:
                                        if del_addr_fn(addr_id, channel=ch):
                                            orphan_deleted += 1
                        except Exception:
                            pass

                    d1_results.append({
                        "channel_id": cid,
                        "worker_domain": ch.get("worker_domain", ""),
                        "success": ch_clean_ok,
                        "orphan_d1_addresses_deleted": orphan_deleted,
                    })

        return {
            "default_ttl_hours": CF_TEMPMAIL_TTL_HOURS,
            "deleted_addresses_count": len(deleted_addresses),
            "deleted_addresses": deleted_addresses,
            "deleted_messages_count": deleted_messages,
            "d1_sweep": d1_results,
        }
    finally:
        _CF_TTL_LOCK.release()


def _scheduled_cloudflare_24h_ttl_job():
    with app.app_context():
        try:
            purge_expired_cloudflare_tempmails(run_remote_d1=True, force_remote_d1=False)
        except Exception:
            pass


@app.route("/api/temp-emails/ttl", methods=["POST"])
@login_required
def api_set_temp_email_custom_ttl():
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        data = {}
    emails = data.get("emails") or []
    if isinstance(emails, str):
        emails = [emails]
    single = str(data.get("email") or "").strip()
    if single:
        emails = list(emails) + [single]
    if not emails:
        return jsonify({"success": False, "error": "Alamat email belum dipilih"}), 400

    never_expires, bool_err = normalize_email_share_bool(data.get("never_expires"))
    if bool_err:
        return jsonify({"success": False, "error": "Parameter never_expires tidak valid"}), 400

    duration_minutes = None
    if not never_expires:
        duration_minutes = normalize_share_duration_minutes(data.get("duration_minutes", 1440))
        if duration_minutes is None:
            return jsonify({"success": False, "error": "Durasi tidak valid (1 menit – 5 tahun)"}), 400

    updated = apply_temp_email_custom_ttl(
        emails=emails,
        duration_minutes=duration_minutes,
        never_expires=bool(never_expires),
        only_extend=False,
    )
    return jsonify({
        "success": True,
        "updated_count": updated,
        "never_expires": bool(never_expires),
        "duration_minutes": duration_minutes,
    })


@app.route("/api/cloudflare/ttl-status", methods=["GET"])
@login_required
def api_get_cloudflare_ttl_status():
    try:
        last_ts = int(get_setting("cf_tempmail_last_d1_sweep_ts", "0") or 0)
    except (TypeError, ValueError):
        last_ts = 0
    return jsonify({
        "success": True,
        "ttl_hours": CF_TEMPMAIL_TTL_HOURS,
        "ttl_days": CF_TEMPMAIL_TTL_DAYS,
        "supports_custom_ttl": True,
        "delete_address_on_expire": True,
        "delete_messages_on_expire": True,
        "last_d1_sweep_ts": last_ts,
    })


@app.route("/api/cloudflare/ttl-cleanup", methods=["POST"])
@login_required
def api_run_cloudflare_ttl_cleanup():
    summary = purge_expired_cloudflare_tempmails(run_remote_d1=True, force_remote_d1=True)
    return jsonify({"success": True, "summary": summary})


# ------------------------------------------------------------------------------
# Temp Mail Share Links Integration (/api/email-shares & /share/email/<token>)
# ------------------------------------------------------------------------------
def _get_temp_share_row_by_id(share_id: int) -> Optional[Dict[str, Any]]:
    db = get_db()
    _ensure_temp_email_custom_ttl_and_share_schema(db)
    row = db.execute(
        """
        SELECT s.*, s.email_address AS email, te.provider AS temp_provider, te.id AS active_temp_id
        FROM temp_email_share_links s
        LEFT JOIN temp_emails te ON LOWER(te.email) = LOWER(s.email_address)
        WHERE s.id = ?
        LIMIT 1
        """,
        (int(share_id),),
    ).fetchone()
    return dict(row) if row else None


def _get_temp_share_row_by_token(token: str) -> Optional[Dict[str, Any]]:
    norm_tok = str(token or "").strip()
    if not norm_tok:
        return None
    db = get_db()
    _ensure_temp_email_custom_ttl_and_share_schema(db)
    row = db.execute(
        """
        SELECT s.*, s.email_address AS email, te.provider AS temp_provider, te.id AS active_temp_id
        FROM temp_email_share_links s
        LEFT JOIN temp_emails te ON LOWER(te.email) = LOWER(s.email_address)
        WHERE s.token_hash = ?
        LIMIT 1
        """,
        (hash_email_share_token(norm_tok),),
    ).fetchone()
    return dict(row) if row else None


def _get_temp_share_effective_status(share: Optional[Dict[str, Any]]) -> str:
    if not share:
        return EMAIL_SHARE_STATUS_INVALID
    base_status = get_email_share_status(share)
    if base_status != EMAIL_SHARE_STATUS_ACTIVE:
        return base_status
    if not share.get("active_temp_id"):
        return EMAIL_SHARE_STATUS_EXPIRED
    return EMAIL_SHARE_STATUS_ACTIVE


def _serialize_temp_share_row(row: Any) -> Dict[str, Any]:
    share = dict(row)
    status = _get_temp_share_effective_status(share)
    share_url = ""
    try:
        tok = decrypt_email_share_token(share)
        share_url = build_email_share_url(tok)
    except Exception:
        pass
    return {
        "id": share.get("id"),
        "account_id": share.get("temp_email_id"),
        "temp_email_id": share.get("temp_email_id"),
        "is_temp_email": True,
        "provider": share.get("temp_provider") or "",
        "email": share.get("email") or share.get("email_address") or "",
        "expires_at": share.get("expires_at"),
        "never_expires": bool(share.get("never_expires")),
        "max_email_count": get_email_share_max_email_count(share),
        "allow_actions": False,
        "revoked_at": share.get("revoked_at"),
        "last_accessed_at": share.get("last_accessed_at"),
        "created_at": share.get("created_at"),
        "updated_at": share.get("updated_at"),
        "status": status,
        "share_url": share_url,
        "requires_access_code": bool(share.get("access_code_hash")),
    }


def _query_all_temp_share_rows() -> List[Dict[str, Any]]:
    db = get_db()
    _ensure_temp_email_custom_ttl_and_share_schema(db)
    rows = db.execute(
        """
        SELECT s.*, s.email_address AS email, te.provider AS temp_provider, te.id AS active_temp_id
        FROM temp_email_share_links s
        LEFT JOIN temp_emails te ON LOWER(te.email) = LOWER(s.email_address)
        ORDER BY s.created_at DESC, s.id DESC
        """
    ).fetchall()
    return [_serialize_temp_share_row(r) for r in rows]


def _touch_temp_share_access(share: Dict[str, Any]) -> None:
    if not should_touch_email_share_access(share):
        return
    db = get_db()
    db.execute(
        "UPDATE temp_email_share_links SET last_accessed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        (int(share["id"]),),
    )
    db.commit()


def _resolve_active_temp_share(token: str) -> tuple[Optional[Dict[str, Any]], Optional[Dict[str, Any]], str]:
    share = _get_temp_share_row_by_token(token)
    if not share:
        return None, None, EMAIL_SHARE_STATUS_INVALID
    status = _get_temp_share_effective_status(share)
    if status != EMAIL_SHARE_STATUS_ACTIVE:
        return share, None, status
    if not has_email_share_access(share):
        return share, None, EMAIL_SHARE_STATUS_ACCESS_CODE_REQUIRED
    temp_email = get_temp_email_by_address(share.get("email_address") or "")
    if not temp_email:
        return share, None, EMAIL_SHARE_STATUS_EXPIRED
    _touch_temp_share_access(share)
    return share, temp_email, EMAIL_SHARE_STATUS_ACTIVE


def _epoch_or_str_to_iso(ts_val: Any, fallback_str: Any = "") -> str:
    try:
        ts_num = int(float(ts_val or 0))
        if ts_num > 1000000000000:
            ts_num = ts_num // 1000
        if ts_num > 946684800:
            return datetime.fromtimestamp(ts_num, tz=timezone.utc).isoformat()
    except (TypeError, ValueError):
        pass
    dt = _parse_utc_dt(fallback_str)
    if dt is not None:
        return dt.isoformat()
    return str(fallback_str or "")


_LOOKS_LIKE_HTML_RE = re.compile(
    r"<(?:!doctype|html|head|meta|title|style|script|body|table|tr|td|div|span|p|br|a|img|h[1-6]|center|section|article)\b",
    re.IGNORECASE,
)
_HTML_PREVIEW_MIGRATE_LOCK = threading.Lock()
_HTML_PREVIEW_MIGRATED = False


def _mail_html_to_plain_text(raw_html: Any, max_len: int = 16000) -> str:
    s = str(raw_html or "")
    if not s:
        return ""
    s = re.sub(r"<!--[\s\S]*?-->", " ", s)
    s = re.sub(r"<!DOCTYPE[^>]*>", " ", s, flags=re.IGNORECASE)
    s = re.sub(r"<(style|script|head|title|noscript|svg)\b[^>]*>[\s\S]*?</\1>", " ", s, flags=re.IGNORECASE)
    s = re.sub(r"<br\s*/?>", "\n", s, flags=re.IGNORECASE)
    s = re.sub(r"</(p|div|tr|li|h[1-6]|blockquote|section|article|header|footer|td)>", "\n", s, flags=re.IGNORECASE)
    s = re.sub(r"<[^>]+>", " ", s)
    s = _py_html.unescape(s)
    s = re.sub(r"[\u200b-\u200f\u2060\ufeff\u034f\u00ad]+", "", s)
    s = s.replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[ \t\u00a0]+", " ", ln).strip() for ln in s.split("\n")]
    cleaned = "\n".join(ln for ln in lines if ln)
    return cleaned[:max_len]


def _clean_mail_preview_text(raw_text: Any, fallback_html: Any = "", max_len: int = 200) -> str:
    s = str(raw_text or "")
    if s and _LOOKS_LIKE_HTML_RE.search(s):
        s = _mail_html_to_plain_text(s, max_len=max_len * 4)
    elif not s.strip() and fallback_html:
        s = _mail_html_to_plain_text(fallback_html, max_len=max_len * 4)
    else:
        s = re.sub(r"[\u200b-\u200f\u2060\ufeff\u034f\u00ad]+", "", s)
    flat = re.sub(r"\s+", " ", s).strip()
    return flat[:max_len]


def _repair_dirty_html_temp_messages(db=None) -> int:
    global _HTML_PREVIEW_MIGRATED
    if _HTML_PREVIEW_MIGRATED:
        return 0
    with _HTML_PREVIEW_MIGRATE_LOCK:
        if _HTML_PREVIEW_MIGRATED:
            return 0
        try:
            database = db or get_db()
            dirty_rows = database.execute(
                """
                SELECT id, content, html_content, has_html
                FROM temp_email_messages
                WHERE content LIKE '%<!DOCTYPE%'
                   OR content LIKE '%<!doctype%'
                   OR content LIKE '%<html%'
                   OR content LIKE '%<head%'
                   OR content LIKE '%<style%'
                   OR content LIKE '%<body%'
                   OR content LIKE '%<table%'
                   OR content LIKE '%<div%'
                   OR (TRIM(COALESCE(content, '')) = '' AND TRIM(COALESCE(html_content, '')) != '')
                """
            ).fetchall()
            repaired = 0
            for r in dirty_rows:
                rid = r["id"]
                raw_c = str(r["content"] or "")
                raw_h = str(r["html_content"] or "")
                has_h = int(r["has_html"] or 0)
                if raw_c and _LOOKS_LIKE_HTML_RE.search(raw_c):
                    if not raw_h.strip():
                        raw_h = raw_c
                    has_h = 1
                    new_c = _mail_html_to_plain_text(raw_c, max_len=16000)
                elif not raw_c.strip() and raw_h.strip():
                    new_c = _mail_html_to_plain_text(raw_h, max_len=16000)
                else:
                    continue
                database.execute(
                    "UPDATE temp_email_messages SET content = ?, html_content = ?, has_html = ? WHERE id = ?",
                    (new_c, raw_h, has_h, rid),
                )
                repaired += 1
            if repaired:
                database.commit()
            _HTML_PREVIEW_MIGRATED = True
            return repaired
        except Exception:
            return 0


def _fetch_unified_temp_messages_for_share(temp_email: Dict[str, Any]) -> tuple[List[Dict[str, Any]], str, Optional[str]]:
    email_addr = temp_email.get("email", "")
    provider = temp_email.get("provider", "gptmail")

    if provider == "cloudflare":
        fetch_res = fetch_cloudflare_temp_messages(email_addr, temp_email)
        if fetch_res.get("success"):
            save_temp_email_messages(email_addr, fetch_res.get("messages", []))
        method_label = "Domain Pribadi · Cloudflare"
    elif provider == "tempmail_org":
        res = fetch_tempmail_org_messages(email_addr, respect_cooldown=True)
        if res.get("success"):
            save_temp_email_messages(email_addr, res.get("messages", []))
        method_label = "Temp-Mail.org"
    elif provider == "duckmail":
        tok = get_duckmail_token_for_email(email_addr) or duckmail_refresh_token(email_addr)
        if tok:
            msgs = duckmail_get_messages(tok)
            if msgs is None:
                tok = duckmail_refresh_token(email_addr)
                if tok:
                    msgs = duckmail_get_messages(tok)
            if isinstance(msgs, list):
                unified = []
                for m in msgs:
                    fi = m.get("from", {})
                    fa = fi.get("address", "") if isinstance(fi, dict) else str(fi)
                    unified.append({
                        "id": m.get("id", ""),
                        "from_address": fa,
                        "subject": m.get("subject", "Tanpa Subjek"),
                        "content": m.get("text", ""),
                        "html_content": m.get("html", [""])[0] if isinstance(m.get("html"), list) else (m.get("html", "") or ""),
                        "has_html": bool(m.get("html")),
                        "timestamp": int(datetime.fromisoformat(m["createdAt"].replace("Z", "+00:00")).timestamp()) if m.get("createdAt") else 0,
                        "raw_content": "__duck_has_att__" if m.get("hasAttachments") else "",
                    })
                save_temp_email_messages(email_addr, unified)
        method_label = "DuckMail"
    else:
        api_msgs = get_temp_emails_from_api(email_addr)
        if api_msgs:
            save_temp_email_messages(email_addr, api_msgs)
        method_label = "GPTMail"

    _repair_dirty_html_temp_messages()
    rows = get_temp_email_messages(email_addr)
    formatted: List[Dict[str, Any]] = []
    for row in rows:
        mid = str(row.get("message_id") or "")
        if not mid:
            continue
        formatted.append({
            "id": mid,
            "from": row.get("from_address") or "Tidak diketahui",
            "subject": row.get("subject") or "Tanpa Subjek",
            "body_preview": _clean_mail_preview_text(row.get("content"), row.get("html_content"), 200),
            "date": _epoch_or_str_to_iso(row.get("timestamp"), row.get("created_at")),
            "is_read": False,
            "has_attachments": _temp_row_has_attachments(row),
            "folder": "inbox",
            "_row": row,
        })
    return formatted, method_label, None


# ------------------------------------------------------------------------------
# Temp Mail Attachments (MIME / Cloudflare / Catch-All / DuckMail) Helpers
# ------------------------------------------------------------------------------
_TEMP_RAW_MAX_CHARS = 15 * 1024 * 1024
_DUCK_ATTS_PREFIX = "__duck_atts__:"


def _safe_att_filename(raw_name: Any, fallback: str) -> str:
    fn = globals().get("sanitize_attachment_filename")
    if callable(fn):
        try:
            return fn(str(raw_name or ""), fallback)
        except Exception:
            pass
    cleaned = re.sub(r'[\\/\r\n\t\x00]+', "_", str(raw_name or "").strip())
    return cleaned[:180] or fallback


def _extract_temp_mime_attachments(raw_mime: Any, include_bytes: bool = False) -> List[Dict[str, Any]]:
    if not raw_mime:
        return []
    raw_str = raw_mime if isinstance(raw_mime, str) else raw_mime.decode("utf-8", "replace")
    if raw_str.startswith((_DUCK_ATTS_PREFIX, "__duck_has_att__")):
        return []
    try:
        msg = _py_email.message_from_string(raw_str)
    except Exception:
        return []

    dec_hdr = globals().get("decode_header_value")
    atts: List[Dict[str, Any]] = []
    att_idx = 0
    for part in msg.walk():
        if part.is_multipart():
            continue
        disp = str(part.get("Content-Disposition") or "").strip()
        disp_low = disp.lower()
        raw_fn = part.get_filename()
        decoded_fn = ""
        if raw_fn:
            decoded_fn = dec_hdr(raw_fn).strip() if callable(dec_hdr) else str(raw_fn).strip()

        ctype = str(part.get_content_type() or "application/octet-stream").strip().lower()
        maintype = str(part.get_content_maintype() or "").lower()
        is_att = (
            disp_low.startswith("attachment")
            or bool(decoded_fn)
            or (disp_low.startswith("inline") and maintype not in ("text", "multipart"))
        )
        if not is_att:
            continue

        try:
            payload = part.get_payload(decode=True)
        except Exception:
            payload = None
        if payload is None:
            raw_p = part.get_payload()
            payload = raw_p.encode("utf-8", "replace") if isinstance(raw_p, str) else b""

        ext = mimetypes.guess_extension(ctype) or ".bin"
        fallback_name = f"lampiran-{att_idx + 1}{ext}"
        safe_name = _safe_att_filename(decoded_fn, fallback_name)
        item: Dict[str, Any] = {
            "id": f"mime-{att_idx}",
            "name": safe_name,
            "size": len(payload),
            "content_type": ctype,
            "is_inline": disp_low.startswith("inline"),
        }
        if include_bytes:
            item["content"] = payload
        atts.append(item)
        att_idx += 1
    return atts


def _temp_row_has_attachments(row: Optional[Dict[str, Any]]) -> bool:
    if not row:
        return False
    rc = str(row.get("raw_content") or "")
    if not rc:
        return False
    if rc == "__duck_has_att__":
        return True
    if rc.startswith(_DUCK_ATTS_PREFIX):
        try:
            arr = json.loads(rc[len(_DUCK_ATTS_PREFIX):])
            return isinstance(arr, list) and len(arr) > 0
        except Exception:
            return False
    return len(_extract_temp_mime_attachments(rc, include_bytes=False)) > 0


def _encode_duckmail_atts_marker(detail: Dict[str, Any]) -> Tuple[str, List[Dict[str, Any]]]:
    raw_list = detail.get("attachments") if isinstance(detail, dict) else None
    if not isinstance(raw_list, list) or not raw_list:
        return "", []
    out: List[Dict[str, Any]] = []
    for idx, a in enumerate(raw_list):
        if not isinstance(a, dict):
            continue
        aid = str(a.get("id") or idx)
        out.append({
            "id": f"duck-{aid}",
            "raw_id": aid,
            "download_url": str(a.get("downloadUrl") or ""),
            "name": _safe_att_filename(a.get("filename") or a.get("name"), f"lampiran-{idx + 1}"),
            "size": int(a.get("size") or 0),
            "content_type": str(a.get("contentType") or "application/octet-stream"),
            "is_inline": False,
        })
    if not out:
        return "", []
    return _DUCK_ATTS_PREFIX + json.dumps(out, ensure_ascii=False), out


def _resolve_temp_message_attachments(
    email_addr: str,
    message_id: str,
    include_bytes: bool = False,
    target_att_id: Optional[str] = None,
) -> List[Dict[str, Any]]:
    addr = str(email_addr or "").strip()
    mid = str(message_id or "").strip()
    if not addr or not mid:
        return []

    # Case 1: Cloudflare Global Catch-All (__cloudflare_global_messages__ or __cloudflare_global_messages__:<cid>)
    if addr.startswith("__cloudflare_global_messages__"):
        cid = None
        if ":" in addr:
            try:
                cid = int(addr.split(":", 1)[1])
            except (TypeError, ValueError):
                cid = None
        ch = get_cloudflare_channel_by_id(cid) if cid else None
        if not ch:
            chans = list_cloudflare_channels(include_disabled=False)
            ch = chans[0] if chans else None
        if not ch:
            return []
        admin_res = cloudflare_get_admin_messages(limit=80, offset=0, address="", channel=ch)
        for idx, item in enumerate(admin_res.get("messages") or []):
            if not isinstance(item, dict):
                continue
            up_id = item.get("id") or item.get("mail_id")
            cand_ids = {str(up_id), f"cf-admin-{up_id}"} if up_id is not None else set()
            norm = normalize_cloudflare_admin_mail_item(item, idx, "")
            if norm and norm.get("id"):
                cand_ids.add(str(norm["id"]))
            if mid in cand_ids:
                raw_m = item.get("raw") or item.get("raw_content") or item.get("source_raw") or ""
                atts = _extract_temp_mime_attachments(raw_m, include_bytes=include_bytes)
                return [a for a in atts if not target_att_id or a["id"] == target_att_id]
        return []

    temp_row = get_temp_email_by_address(addr)
    provider = str((temp_row or {}).get("provider") or "gptmail").lower()
    msg_row = get_temp_email_message_by_id(mid)

    # Case 2: DuckMail attachments via Bearer token
    if provider == "duckmail":
        rc = str((msg_row or {}).get("raw_content") or "")
        atts_meta: List[Dict[str, Any]] = []
        if rc.startswith(_DUCK_ATTS_PREFIX):
            try:
                atts_meta = json.loads(rc[len(_DUCK_ATTS_PREFIX):]) or []
            except Exception:
                atts_meta = []
        tok = get_duckmail_token_for_email(addr) or duckmail_refresh_token(addr)
        if not atts_meta and tok:
            det = duckmail_get_message_detail(tok, mid)
            if det:
                marker, atts_meta = _encode_duckmail_atts_marker(det)
                if marker and msg_row:
                    db = get_db()
                    db.execute("UPDATE temp_email_messages SET raw_content = ? WHERE message_id = ?", (marker, mid))
                    db.commit()
        if not atts_meta:
            return []
        selected = [dict(a) for a in atts_meta if not target_att_id or a.get("id") == target_att_id]
        if include_bytes and tok:
            base_url = get_duckmail_base_url().rstrip("/")
            for a in selected:
                dl_path = str(a.get("download_url") or "").strip()
                if dl_path.startswith("http://") or dl_path.startswith("https://"):
                    full_url = dl_path
                elif dl_path.startswith("/"):
                    full_url = f"{base_url}{dl_path}"
                else:
                    full_url = f"{base_url}/messages/{_url_quote(mid)}/attachment/{_url_quote(str(a.get('raw_id') or ''))}"
                try:
                    r = requests.get(full_url, headers={"Authorization": f"Bearer {tok}"}, timeout=25)
                    a["content"] = r.content if r.status_code == 200 else b""
                except Exception:
                    a["content"] = b""
        return [
            {
                "id": a["id"],
                "name": a["name"],
                "size": a["size"],
                "content_type": a["content_type"],
                "is_inline": bool(a.get("is_inline")),
                **({"content": a.get("content", b"")} if include_bytes else {}),
            }
            for a in selected
        ]

    # Case 3: Cloudflare Temp Mail (& any raw MIME cached in temp_email_messages.raw_content)
    raw_content = str((msg_row or {}).get("raw_content") or "")
    if not raw_content and provider == "cloudflare" and temp_row:
        fetch_res = fetch_cloudflare_temp_messages(addr, temp_row)
        if fetch_res.get("success"):
            save_temp_email_messages(addr, fetch_res.get("messages", []))
            msg_row = get_temp_email_message_by_id(mid)
            raw_content = str((msg_row or {}).get("raw_content") or "")
    if not raw_content:
        return []
    atts = _extract_temp_mime_attachments(raw_content, include_bytes=include_bytes)
    return [a for a in atts if not target_att_id or a["id"] == target_att_id]


def _install_cloudflare_ttl_and_temp_share_routes():
    """Install per-address custom TTL hooks and full Temp Mail support on /api/email-shares & /share/email/<token>."""
    # 1. Wrap load_temp_emails to auto-purge expired Cloudflare mailboxes & inject TTL metadata
    orig_load = globals().get("load_temp_emails")
    if callable(orig_load) and not getattr(orig_load, "_cf_24h_ttl_wrapped", False):
        def wrapped_load_temp_emails(*args, **kwargs):
            try:
                purge_expired_cloudflare_tempmails(run_remote_d1=False)
            except Exception:
                pass
            items = orig_load(*args, **kwargs)
            if isinstance(items, list):
                for item in items:
                    if isinstance(item, dict) and item.get("provider") == "cloudflare":
                        meta = _compute_cf_ttl_meta(item)
                        item["never_expires"] = meta["never_expires"]
                        item["effective_expires_at"] = meta["expires_at"]
                        item["ttl_hours"] = meta["ttl_hours"]
                        if meta["remaining_seconds"] is not None:
                            item["remaining_seconds"] = meta["remaining_seconds"]
            return items

        wrapped_load_temp_emails._cf_24h_ttl_wrapped = True
        globals()["load_temp_emails"] = wrapped_load_temp_emails

    # 2. Wrap generate & generate-batch so custom ttl_minutes / never_expires apply atomically at creation
    orig_gen_single = app.view_functions.get("api_generate_temp_email")
    if orig_gen_single and not getattr(orig_gen_single, "_cf_ttl_gen_wrapped", False):
        def wrapped_gen_single(*args, **kwargs):
            payload = request.get_json(silent=True) or {}
            resp = orig_gen_single(*args, **kwargs)
            try:
                raw_resp = resp[0] if isinstance(resp, tuple) else resp
                data = raw_resp.get_json(silent=True) if hasattr(raw_resp, "get_json") else None
                if isinstance(data, dict) and data.get("success") and data.get("email"):
                    if "ttl_minutes" in payload or "never_expires" in payload:
                        nev = bool(payload.get("never_expires"))
                        dur = normalize_share_duration_minutes(payload.get("ttl_minutes", 1440)) or 1440
                        apply_temp_email_custom_ttl([data["email"]], duration_minutes=dur, never_expires=nev)
            except Exception:
                pass
            return resp

        wrapped_gen_single._cf_ttl_gen_wrapped = True
        app.view_functions["api_generate_temp_email"] = wrapped_gen_single

    orig_gen_batch = app.view_functions.get("api_generate_temp_emails_batch")
    if orig_gen_batch and not getattr(orig_gen_batch, "_cf_ttl_gen_wrapped", False):
        def wrapped_gen_batch(*args, **kwargs):
            payload = request.get_json(silent=True) or {}
            resp = orig_gen_batch(*args, **kwargs)
            try:
                raw_resp = resp[0] if isinstance(resp, tuple) else resp
                data = raw_resp.get_json(silent=True) if hasattr(raw_resp, "get_json") else None
                if isinstance(data, dict) and data.get("success") and isinstance(data.get("emails"), list):
                    if "ttl_minutes" in payload or "never_expires" in payload:
                        nev = bool(payload.get("never_expires"))
                        dur = normalize_share_duration_minutes(payload.get("ttl_minutes", 1440)) or 1440
                        apply_temp_email_custom_ttl(data["emails"], duration_minutes=dur, never_expires=nev)
            except Exception:
                pass
            return resp

        wrapped_gen_batch._cf_ttl_gen_wrapped = True
        app.view_functions["api_generate_temp_emails_batch"] = wrapped_gen_batch

    # 3. Wrap /api/email-shares CRUD for Temp Mail + Auto-Extend Cloudflare TTL
    orig_create_share = app.view_functions.get("api_create_email_share")
    if orig_create_share and not getattr(orig_create_share, "_temp_share_wrapped", False):
        @login_required
        def wrapped_create_email_share(*args, **kwargs):
            data = request.get_json(silent=True) or {}
            if not isinstance(data, dict):
                data = {}
            is_temp = bool(data.get("is_temp_email"))
            email_hint = str(data.get("email") or "").strip()
            temp_row = None

            if is_temp:
                if email_hint:
                    temp_row = get_temp_email_by_address(email_hint)
                if not temp_row and data.get("account_id"):
                    try:
                        temp_row = get_temp_email_by_id(int(data["account_id"]))
                    except (TypeError, ValueError):
                        temp_row = None
            elif email_hint and not get_account_by_email(email_hint):
                temp_row = get_temp_email_by_address(email_hint)

            if not temp_row:
                return orig_create_share(*args, **kwargs)

            duration_minutes, never_expires, max_email_count, payload_error = parse_email_share_create_payload(data)
            if payload_error:
                return jsonify({"success": False, "error": payload_error}), 400
            access_code, access_code_error = normalize_email_share_access_code(data.get("access_code"))
            if access_code_error:
                return jsonify({"success": False, "error": access_code_error}), 400

            db = get_db()
            _ensure_temp_email_custom_ttl_and_share_schema(db)
            tok = generate_email_share_token()
            expires_at = None if never_expires else utc_timestamp(duration_minutes)
            cur = db.execute(
                """
                INSERT INTO temp_email_share_links (
                    temp_email_id, email_address, token_hash, token_encrypted,
                    expires_at, never_expires, max_email_count, access_code_hash, allow_actions
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
                """,
                (
                    int(temp_row["id"]),
                    temp_row["email"],
                    hash_email_share_token(tok),
                    encrypt_data(tok),
                    expires_at,
                    1 if never_expires else 0,
                    max_email_count,
                    hash_password(access_code) if access_code else None,
                ),
            )
            db.commit()

            # Auto-extend Cloudflare mailbox TTL so it never self-destructs before the guest share link expires!
            if temp_row.get("provider") == "cloudflare":
                apply_temp_email_custom_ttl(
                    emails=[temp_row["email"]],
                    duration_minutes=duration_minutes,
                    never_expires=bool(never_expires),
                    only_extend=True,
                )

            created_share = _get_temp_share_row_by_id(int(cur.lastrowid))
            return jsonify({
                "success": True,
                "share": _serialize_temp_share_row(created_share),
            })

        wrapped_create_email_share._temp_share_wrapped = True
        app.view_functions["api_create_email_share"] = wrapped_create_email_share

    orig_list_shares = app.view_functions.get("api_list_email_shares")
    if orig_list_shares and not getattr(orig_list_shares, "_temp_share_wrapped", False):
        @login_required
        def wrapped_list_email_shares(*args, **kwargs):
            account_id = request.args.get("account_id")
            if account_id is not None and str(account_id).strip() != "":
                return orig_list_shares(*args, **kwargs)
            normal_shares = query_email_share_rows(None)
            temp_shares = _query_all_temp_share_rows()
            merged = list(normal_shares) + list(temp_shares)
            merged.sort(key=lambda s: (str(s.get("created_at") or ""), int(s.get("id") or 0)), reverse=True)
            return jsonify({"success": True, "shares": merged})

        wrapped_list_email_shares._temp_share_wrapped = True
        app.view_functions["api_list_email_shares"] = wrapped_list_email_shares

    orig_cancel_share = app.view_functions.get("api_cancel_email_share")
    if orig_cancel_share and not getattr(orig_cancel_share, "_temp_share_wrapped", False):
        @login_required
        def wrapped_cancel_email_share(share_id, *args, **kwargs):
            t_share = _get_temp_share_row_by_id(share_id)
            if not t_share:
                return orig_cancel_share(share_id, *args, **kwargs)
            db = get_db()
            db.execute(
                "UPDATE temp_email_share_links SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                (int(share_id),),
            )
            db.commit()
            return jsonify({"success": True, "share": _serialize_temp_share_row(_get_temp_share_row_by_id(share_id))})

        wrapped_cancel_email_share._temp_share_wrapped = True
        app.view_functions["api_cancel_email_share"] = wrapped_cancel_email_share

    orig_del_share = app.view_functions.get("api_delete_email_share")
    if orig_del_share and not getattr(orig_del_share, "_temp_share_wrapped", False):
        @login_required
        def wrapped_delete_email_share(share_id, *args, **kwargs):
            t_share = _get_temp_share_row_by_id(share_id)
            if not t_share:
                return orig_del_share(share_id, *args, **kwargs)
            db = get_db()
            db.execute("DELETE FROM temp_email_share_links WHERE id = ?", (int(share_id),))
            db.commit()
            return jsonify({"success": True})

        wrapped_delete_email_share._temp_share_wrapped = True
        app.view_functions["api_delete_email_share"] = wrapped_delete_email_share

    orig_allow_share = app.view_functions.get("api_set_email_share_allow_actions")
    if orig_allow_share and not getattr(orig_allow_share, "_temp_share_wrapped", False):
        @login_required
        def wrapped_allow_email_share(share_id, *args, **kwargs):
            t_share = _get_temp_share_row_by_id(share_id)
            if not t_share:
                return orig_allow_share(share_id, *args, **kwargs)
            return jsonify({"success": True, "share": _serialize_temp_share_row(t_share)})

        wrapped_allow_email_share._temp_share_wrapped = True
        app.view_functions["api_set_email_share_allow_actions"] = wrapped_allow_email_share

    orig_batch_cancel = app.view_functions.get("api_batch_cancel_email_shares")
    if orig_batch_cancel and not getattr(orig_batch_cancel, "_temp_share_wrapped", False):
        @login_required
        def wrapped_batch_cancel_shares(*args, **kwargs):
            data = request.get_json(silent=True) or {}
            raw_ids = data.get("share_ids") or []
            if isinstance(raw_ids, list) and raw_ids:
                try:
                    ids = [int(x) for x in raw_ids]
                except (TypeError, ValueError):
                    return orig_batch_cancel(*args, **kwargs)
                db = get_db()
                _ensure_temp_email_custom_ttl_and_share_schema(db)
                ph = ",".join(["?"] * len(ids))
                db.execute(
                    f"UPDATE temp_email_share_links SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP WHERE id IN ({ph})",
                    tuple(ids),
                )
                db.commit()
            return orig_batch_cancel(*args, **kwargs)

        wrapped_batch_cancel_shares._temp_share_wrapped = True
        app.view_functions["api_batch_cancel_email_shares"] = wrapped_batch_cancel_shares

    orig_batch_del = app.view_functions.get("api_batch_delete_email_shares")
    if orig_batch_del and not getattr(orig_batch_del, "_temp_share_wrapped", False):
        @login_required
        def wrapped_batch_delete_shares(*args, **kwargs):
            data = request.get_json(silent=True) or {}
            raw_ids = data.get("share_ids") or []
            if isinstance(raw_ids, list) and raw_ids:
                try:
                    ids = [int(x) for x in raw_ids]
                except (TypeError, ValueError):
                    return orig_batch_del(*args, **kwargs)
                db = get_db()
                _ensure_temp_email_custom_ttl_and_share_schema(db)
                ph = ",".join(["?"] * len(ids))
                db.execute(f"DELETE FROM temp_email_share_links WHERE id IN ({ph})", tuple(ids))
                db.commit()
            return orig_batch_del(*args, **kwargs)

        wrapped_batch_delete_shares._temp_share_wrapped = True
        app.view_functions["api_batch_delete_email_shares"] = wrapped_batch_delete_shares

    # 4. Wrap Public Guest Portal Routes (/share/email/<token> & /api/share/email/<token>/*)
    _SHARE_AGENT_OTP_RE = re.compile(
        r"(?:code|kode|otp|verifikasi|verification|pin|passcode|token|安全码|验证码)[^\d]{0,24}(\d{4,8})\b|\b(\d{6})\b",
        re.IGNORECASE,
    )
    _SHARE_BOT_UA_RE = re.compile(
        r"(chatgpt|claude|perplexity|gptbot|googleother|gemini|anthropic|jina|firecrawl|curl|wget|python|httpx|aiohttp|requests|axios|undici|node|go-http-client|okhttp|scrapy|headless|bot|spider|crawler|agent)",
        re.IGNORECASE,
    )

    def _html_to_readable_text(raw_html: Any) -> str:
        s = str(raw_html or "")
        if not s:
            return ""
        s = re.sub(r"<(style|script|head|noscript)\b[^>]*>.*?</\1>", " ", s, flags=re.IGNORECASE | re.DOTALL)
        s = re.sub(r"<br\s*/?>", "\n", s, flags=re.IGNORECASE)
        s = re.sub(r"</(p|div|tr|li|h[1-6]|blockquote|section|article)>", "\n", s, flags=re.IGNORECASE)
        s = re.sub(r"<[^>]+>", " ", s)
        s = _py_html.unescape(s).replace("\r\n", "\n").replace("\r", "\n")
        lines = [re.sub(r"[ \t\u00a0]+", " ", ln).strip() for ln in s.split("\n")]
        cleaned = "\n".join(ln for ln in lines if ln)
        return cleaned[:4000]

    def _extract_share_otp_code(subject: Any, body_text: Any) -> Optional[str]:
        hay = f"{subject or ''} {body_text or ''}"
        for m in _SHARE_AGENT_OTP_RE.finditer(hay):
            code = m.group(1) or m.group(2) or ""
            if not code:
                continue
            if len(code) == 4 and (code.startswith("202") or code.startswith("199")):
                continue
            return code
        return None

    def _wants_share_json() -> bool:
        if str(request.args.get("format") or "").strip().lower() == "json":
            return True
        accept = str(request.headers.get("Accept") or "").lower()
        return "application/json" in accept and "text/html" not in accept

    def _is_ai_or_non_js_share_reader() -> bool:
        if str(request.args.get("agent") or "").strip().lower() in ("1", "true", "yes"):
            return True
        ua = str(request.headers.get("User-Agent") or "")
        if not ua or _SHARE_BOT_UA_RE.search(ua):
            return True
        sec_mode = str(request.headers.get("Sec-Fetch-Mode") or "").strip().lower()
        return sec_mode != "navigate"

    def _build_active_share_agent_payload(token: str, is_temp: bool) -> Dict[str, Any]:
        messages_out: List[Dict[str, Any]] = []
        latest_otp: Optional[str] = None
        email_addr = ""
        expires_at = None
        never_expires = False
        max_cnt = None

        if is_temp:
            t_share, temp_email, status = _resolve_active_temp_share(token)
            if status != EMAIL_SHARE_STATUS_ACTIVE or not temp_email or not t_share:
                return {"success": False, "status": status}
            email_addr = temp_email.get("email") or ""
            expires_at = t_share.get("expires_at")
            never_expires = bool(t_share.get("never_expires"))
            max_cnt = get_email_share_max_email_count(t_share)
            all_msgs, _, _ = _fetch_unified_temp_messages_for_share(temp_email)
            visible = all_msgs[:max_cnt] if max_cnt is not None else all_msgs[:15]
            for m in visible:
                row = m.get("_row") or {}
                raw_text = str(row.get("content") or "").strip()
                raw_html = str(row.get("html_content") or "")
                clean_text = raw_text[:4000] if raw_text else _html_to_readable_text(raw_html)
                otp = _extract_share_otp_code(m.get("subject"), clean_text)
                if otp and not latest_otp:
                    latest_otp = otp
                messages_out.append({
                    "id": str(m.get("id") or ""),
                    "from": m.get("from") or "Tidak diketahui",
                    "subject": m.get("subject") or "Tanpa Subjek",
                    "date": m.get("date") or "",
                    "otp_code": otp,
                    "text_body": clean_text,
                })
        else:
            r_share, account, status = resolve_active_email_share(token)
            if status != EMAIL_SHARE_STATUS_ACTIVE or not account or not r_share:
                return {"success": False, "status": status}
            if reject_share_if_account_mismatch(account):
                return {"success": False, "status": EMAIL_SHARE_STATUS_INVALID}
            email_addr = account.get("email") or ""
            expires_at = r_share.get("expires_at")
            never_expires = bool(r_share.get("never_expires"))
            max_cnt = get_email_share_max_email_count(r_share)
            if max_cnt is not None:
                vis_res = resolve_email_share_visible_messages(account, max_cnt, "inbox")
                raw_list = (vis_res.get("emails") or [])[:max_cnt] if vis_res.get("success") else []
                fallback_req_method = "graph"
            else:
                list_res = fetch_account_emails(account, "inbox", 0, 10)
                raw_list = (list_res.get("emails") or [])[:10] if list_res.get("success") else []
                fallback_req_method = "imap" if "imap" in str(list_res.get("method") or "").lower() else "graph"

            for idx, m in enumerate(raw_list):
                mid = str(m.get("id") or "")
                id_mode = normalize_email_share_message_id_mode(m.get("id_mode")) or ("uid" if mid.startswith("imap:") else "")
                req_method = (
                    get_email_share_visible_message_method(m)
                    if max_cnt is not None
                    else ("imap" if mid.startswith("imap:") else fallback_req_method)
                )
                clean_text = str(m.get("body_preview") or "").strip()
                if idx < 3 and mid:
                    try:
                        det_res = fetch_email_detail_for_account(
                            account,
                            mid,
                            req_method,
                            "inbox",
                            id_mode,
                            strict_id_mode=max_cnt is not None,
                            force_method=max_cnt is not None,
                        )
                        det_mail = (det_res or {}).get("email") if isinstance(det_res, dict) else None
                        if isinstance(det_mail, dict):
                            body_raw = det_mail.get("body") or ""
                            if str(det_mail.get("body_type") or "").lower() == "html" or "<" in str(body_raw):
                                parsed_txt = _html_to_readable_text(body_raw)
                            else:
                                parsed_txt = str(body_raw).strip()[:4000]
                            if parsed_txt:
                                clean_text = parsed_txt
                    except Exception:
                        pass
                otp = _extract_share_otp_code(m.get("subject"), clean_text)
                if otp and not latest_otp:
                    latest_otp = otp
                messages_out.append({
                    "id": mid,
                    "id_mode": id_mode,
                    "from": m.get("from") or "Tidak diketahui",
                    "subject": m.get("subject") or "Tanpa Subjek",
                    "date": m.get("date") or "",
                    "otp_code": otp,
                    "text_body": clean_text,
                })

        return {
            "success": True,
            "status": "active",
            "requires_access_code": False,
            "email": email_addr,
            "expires_at": expires_at,
            "never_expires": never_expires,
            "max_email_count": max_cnt,
            "count": len(messages_out),
            "latest_otp": latest_otp,
            "emails": messages_out,
            "json_endpoint": f"/share/email/{token}?format=json",
        }

    def _render_agent_snapshot_html(token: str, payload: Dict[str, Any]) -> str:
        esc = _py_html.escape
        addr = esc(str(payload.get("email") or ""))
        otp = payload.get("latest_otp")
        emails = payload.get("emails") or []
        parts = [
            '<div class="agy-share-agent-snapshot" style="padding:20px;max-width:720px;margin:0 auto;line-height:1.55;">',
            f'<h2 style="margin:0 0 6px;font-size:17px;">Kotak Masuk Berbagi Aktif (Tanpa Kode Akses)</h2>',
            f'<p style="margin:0 0 12px;font-size:13px;opacity:0.8;">Alamat Email: <strong>{addr}</strong> · Status: <strong>Aktif (Publik tanpa kode akses)</strong></p>',
        ]
        if otp:
            parts.append(
                f'<div style="margin:0 0 14px;padding:10px 14px;border-radius:12px;background:rgba(0,122,255,0.12);font-size:14px;">'
                f'Kode Verifikasi / OTP Terbaru: <strong>{esc(str(otp))}</strong></div>'
            )
        if not emails:
            parts.append('<p style="font-size:13.5px;">Belum ada pesan masuk di kotak masuk ini.</p>')
        else:
            for idx, m in enumerate(emails, 1):
                m_otp = m.get("otp_code")
                otp_line = f" · OTP: <strong>{esc(str(m_otp))}</strong>" if m_otp else ""
                body_txt = esc(str(m.get("text_body") or "(Tidak ada isi teks)")[:2500])
                parts.append(
                    '<article style="margin:0 0 14px;padding:14px;border-radius:14px;border:1px solid rgba(120,120,128,0.2);">'
                    f'<h3 style="margin:0 0 4px;font-size:15px;">Pesan #{idx}: {esc(str(m.get("subject") or ""))}</h3>'
                    f'<div style="font-size:12.5px;opacity:0.78;margin-bottom:8px;">Dari: {esc(str(m.get("from") or ""))} · Waktu: {esc(str(m.get("date") or ""))}{otp_line}</div>'
                    f'<pre style="margin:0;white-space:pre-wrap;word-break:break-word;font-family:inherit;font-size:13.5px;">{body_txt}</pre>'
                    '</article>'
                )
        parts.append(
            f'<p style="margin:8px 0 0;font-size:12px;opacity:0.65;">Endpoint JSON untuk AI / otomasi: <code>/share/email/{esc(token)}?format=json</code></p>'
            '</div>'
        )
        return "\n".join(parts)

    orig_view_share = app.view_functions.get("view_email_share")
    if orig_view_share and not getattr(orig_view_share, "_temp_share_wrapped", False):
        def wrapped_view_email_share(token, *args, **kwargs):
            t_share = _get_temp_share_row_by_token(token)
            is_temp = t_share is not None
            if is_temp:
                status = _get_temp_share_effective_status(t_share)
                account_email = ""
                if status == EMAIL_SHARE_STATUS_ACTIVE:
                    if has_email_share_access(t_share):
                        account_email = t_share.get("email") or ""
                    else:
                        status = EMAIL_SHARE_STATUS_ACCESS_CODE_REQUIRED
            else:
                r_share = get_email_share_row_by_token(token)
                status = get_email_share_status(r_share or {})
                account_email = ""
                if status == EMAIL_SHARE_STATUS_ACTIVE:
                    if has_email_share_access(r_share):
                        account_email = r_share.get("email") or ""
                    else:
                        status = EMAIL_SHARE_STATUS_ACCESS_CODE_REQUIRED

            try:
                wait_sec = max(0, min(25, int(request.args.get("wait", 0))))
            except (TypeError, ValueError):
                wait_sec = 0
            wait_otp_only = str(request.args.get("otp_only") or "").strip().lower() in {"1", "true", "yes"}

            def _fetch_share_payload_with_optional_wait() -> Dict[str, Any]:
                if wait_sec <= 0:
                    return _build_active_share_agent_payload(token, is_temp=is_temp)
                t_prov = str((t_share or {}).get("temp_provider") or "").lower() if is_temp else ""
                step_sec = 20.0 if t_prov == "tempmail_org" else 4.0
                start_m = time.monotonic()
                deadline_m = start_m + float(wait_sec)
                last_payload: Dict[str, Any] = {}
                while True:
                    last_payload = _build_active_share_agent_payload(token, is_temp=is_temp)
                    if not last_payload.get("success"):
                        return last_payload
                    has_hit = bool(last_payload.get("latest_otp")) if wait_otp_only else (int(last_payload.get("count") or 0) > 0)
                    if has_hit:
                        last_payload["waited_seconds"] = round(time.monotonic() - start_m, 2)
                        return last_payload
                    rem_m = deadline_m - time.monotonic()
                    if rem_m <= 0.25:
                        last_payload["waited_seconds"] = round(time.monotonic() - start_m, 2)
                        return last_payload
                    time.sleep(min(step_sec, rem_m))

            if _wants_share_json():
                if status != EMAIL_SHARE_STATUS_ACTIVE:
                    return email_share_error_response(status)
                payload = _fetch_share_payload_with_optional_wait()
                if not payload.get("success"):
                    return email_share_error_response(payload.get("status") or EMAIL_SHARE_STATUS_INVALID)
                return jsonify(payload)

            agent_snapshot_html = ""
            if status == EMAIL_SHARE_STATUS_ACTIVE and (_is_ai_or_non_js_share_reader() or wait_sec > 0):
                try:
                    payload = _fetch_share_payload_with_optional_wait()
                    if payload.get("success"):
                        agent_snapshot_html = _render_agent_snapshot_html(token, payload)
                except Exception:
                    agent_snapshot_html = ""

            return render_template(
                "email_share.html",
                share_token=token,
                share_status=status,
                account_email=account_email,
                agent_snapshot_html=agent_snapshot_html,
                dompurify_asset_hash=get_dompurify_asset_hash(),
            )

        wrapped_view_email_share._temp_share_wrapped = True
        app.view_functions["view_email_share"] = wrapped_view_email_share

    orig_verify_share = app.view_functions.get("api_verify_email_share_access_code")
    if orig_verify_share and not getattr(orig_verify_share, "_temp_share_wrapped", False):
        def wrapped_verify_share(token, *args, **kwargs):
            t_share = _get_temp_share_row_by_token(token)
            if not t_share:
                return orig_verify_share(token, *args, **kwargs)
            status = _get_temp_share_effective_status(t_share)
            if status != EMAIL_SHARE_STATUS_ACTIVE:
                return email_share_error_response(status)
            if not t_share.get("access_code_hash"):
                return jsonify({"success": True})

            rate_key = f"email-share:{t_share['token_hash']}:{request.remote_addr}"
            locked_until = login_attempts.get(rate_key, {}).get("locked_until")
            if locked_until is not None and time.time() >= locked_until:
                reset_login_attempts(rate_key)
            allowed, retry_after = check_rate_limit(rate_key)
            if not allowed:
                resp = jsonify({"success": False, "error": "Terlalu banyak percobaan kode akses, coba lagi nanti"})
                resp.headers["Retry-After"] = str(max(1, retry_after))
                return resp, 429

            data = request.get_json(silent=True)
            code, err = normalize_email_share_access_code(data.get("access_code") if isinstance(data, dict) else None)
            if err or not code or not verify_password(code, t_share["access_code_hash"]):
                record_login_failure(rate_key)
                payload = email_share_error_payload(EMAIL_SHARE_STATUS_ACCESS_CODE_REQUIRED)
                payload["error"] = "Kode akses salah, silakan coba lagi"
                return jsonify(payload), 403

            reset_login_attempts(rate_key)
            grant = email_share_access_grant(t_share)
            grants = [v for v in session.get("email_share_access", []) if v != grant]
            session["email_share_access"] = (grants + [grant])[-EMAIL_SHARE_MAX_VERIFIED_LINKS:]
            return jsonify({"success": True})

        wrapped_verify_share._temp_share_wrapped = True
        app.view_functions["api_verify_email_share_access_code"] = wrapped_verify_share

    orig_status_share = app.view_functions.get("api_email_share_status")
    if orig_status_share and not getattr(orig_status_share, "_temp_share_wrapped", False):
        def wrapped_share_status(token, *args, **kwargs):
            if not _get_temp_share_row_by_token(token):
                return orig_status_share(token, *args, **kwargs)
            t_share, temp_email, status = _resolve_active_temp_share(token)
            if status != EMAIL_SHARE_STATUS_ACTIVE:
                return email_share_error_response(status)
            return jsonify({
                "success": True,
                "status": status,
                "email": temp_email.get("email", ""),
                "never_expires": bool(t_share.get("never_expires")),
                "expires_at": t_share.get("expires_at"),
                "max_email_count": get_email_share_max_email_count(t_share),
                "allow_actions": False,
            })

        wrapped_share_status._temp_share_wrapped = True
        app.view_functions["api_email_share_status"] = wrapped_share_status

    orig_emails_share = app.view_functions.get("api_email_share_get_emails")
    if orig_emails_share and not getattr(orig_emails_share, "_temp_share_wrapped", False):
        def wrapped_share_get_emails(token, *args, **kwargs):
            if not _get_temp_share_row_by_token(token):
                return orig_emails_share(token, *args, **kwargs)
            folder, folder_err = normalize_email_share_folder_response(request.args.get("folder", "inbox"))
            if folder_err:
                return folder_err
            t_share, temp_email, status = _resolve_active_temp_share(token)
            if status != EMAIL_SHARE_STATUS_ACTIVE:
                return email_share_error_response(status)
            if folder != "inbox":
                return jsonify({"success": True, "emails": [], "method": "Temp Mail", "has_more": False})

            skip = parse_non_negative_int(request.args.get("skip", 0), 0)
            top = parse_non_negative_int(request.args.get("top", 20), 20, 50)
            max_cnt = get_email_share_max_email_count(t_share)

            all_msgs, method_label, _ = _fetch_unified_temp_messages_for_share(temp_email)
            if max_cnt is not None:
                all_msgs = all_msgs[:max_cnt]
            page = [
                {k: v for k, v in item.items() if not k.startswith("_")}
                for item in all_msgs[skip:skip + top]
            ]
            return jsonify({
                "success": True,
                "emails": page,
                "method": method_label,
                "has_more": len(all_msgs) > skip + top,
            })

        wrapped_share_get_emails._temp_share_wrapped = True
        app.view_functions["api_email_share_get_emails"] = wrapped_share_get_emails

    orig_detail_share = app.view_functions.get("api_email_share_get_email_detail")
    if orig_detail_share and not getattr(orig_detail_share, "_temp_share_wrapped", False):
        def wrapped_share_get_detail(token, message_id, *args, **kwargs):
            if not _get_temp_share_row_by_token(token):
                # Auto-infer id_mode=uid & method=imap when an external script calls /email/imap:... without query string
                if str(message_id).startswith("imap:") and not request.args.get("id_mode"):
                    folder, folder_err = normalize_email_share_folder_response(request.args.get("folder", "inbox"))
                    if folder_err:
                        return folder_err
                    r_share, account, status = resolve_active_email_share(token)
                    if status != EMAIL_SHARE_STATUS_ACTIVE:
                        return email_share_error_response(status)
                    mismatch_resp = reject_share_if_account_mismatch(account)
                    if mismatch_resp:
                        return mismatch_resp
                    max_cnt = get_email_share_max_email_count(r_share)
                    if max_cnt is not None:
                        vis = resolve_email_share_visible_messages(account, max_cnt, folder)
                        if not vis.get("success"):
                            return jsonify(vis)
                        vis_mail = find_email_share_visible_message(vis["emails"], message_id, folder, "uid")
                        if not vis_mail:
                            return jsonify({"success": False, "error": "Pesan tidak ditemukan atau di luar batas akses"}), 404
                        req_m = get_email_share_visible_message_method(vis_mail)
                    else:
                        req_m = "imap"
                    return jsonify(fetch_email_detail_for_account(
                        account, message_id, req_m, folder, "uid",
                        strict_id_mode=max_cnt is not None, force_method=max_cnt is not None,
                    ))
                return orig_detail_share(token, message_id, *args, **kwargs)
            t_share, temp_email, status = _resolve_active_temp_share(token)
            if status != EMAIL_SHARE_STATUS_ACTIVE:
                return email_share_error_response(status)

            max_cnt = get_email_share_max_email_count(t_share)
            all_msgs, _, _ = _fetch_unified_temp_messages_for_share(temp_email)
            visible_msgs = all_msgs[:max_cnt] if max_cnt is not None else all_msgs
            matched = next((m for m in visible_msgs if str(m.get("id")) == str(message_id)), None)
            if not matched:
                return jsonify({"success": False, "error": "Pesan tidak ditemukan atau di luar batas akses"}), 404

            email_addr = temp_email.get("email", "")
            provider = temp_email.get("provider", "gptmail")
            msg = get_temp_email_message_by_id(message_id)

            # Backfill HTML body for DuckMail / GPTMail when list endpoint omitted full HTML
            if provider == "duckmail" and not (msg and msg.get("has_html") and msg.get("html_content")):
                tok = get_duckmail_token_for_email(email_addr)
                if tok:
                    det = duckmail_get_message_detail(tok, message_id)
                    if det:
                        fi = det.get("from", {})
                        fa = fi.get("address", "") if isinstance(fi, dict) else str(fi)
                        hc = det.get("html", [""])[0] if isinstance(det.get("html"), list) else (det.get("html", "") or "")
                        tc = det.get("text", "")
                        save_temp_email_messages(email_addr, [{
                            "id": det.get("id", message_id),
                            "from_address": fa,
                            "subject": det.get("subject", "Tanpa Subjek"),
                            "content": tc,
                            "html_content": hc,
                            "has_html": bool(hc),
                            "timestamp": int(datetime.fromisoformat(det["createdAt"].replace("Z", "+00:00")).timestamp()) if det.get("createdAt") else 0,
                        }])
                        msg = get_temp_email_message_by_id(message_id)
            elif provider == "gptmail" and not (msg and (not msg.get("has_html") or msg.get("html_content"))):
                api_msg = get_temp_email_detail_from_api(message_id, email_addr)
                if api_msg:
                    if msg:
                        update_temp_email_html_content(message_id, api_msg.get("html_content", ""))
                    else:
                        save_temp_email_messages(email_addr, [api_msg])
                    msg = get_temp_email_message_by_id(message_id)

            if not msg:
                return jsonify({"success": False, "error": "Pesan tidak ditemukan"}), 404

            has_html = bool(msg.get("html_content"))
            share_atts = _resolve_temp_message_attachments(email_addr, str(msg.get("message_id") or message_id), include_bytes=False)
            return jsonify({
                "success": True,
                "email": {
                    "id": str(msg.get("message_id") or message_id),
                    "from": msg.get("from_address") or "Tidak diketahui",
                    "to": email_addr,
                    "subject": msg.get("subject") or "Tanpa Subjek",
                    "body": msg.get("html_content") if has_html else (msg.get("content") or ""),
                    "body_type": "html" if has_html else "text",
                    "date": _epoch_or_str_to_iso(msg.get("timestamp"), msg.get("created_at")),
                    "has_attachments": bool(share_atts),
                    "attachments": share_atts,
                },
            })

        wrapped_share_get_detail._temp_share_wrapped = True
        app.view_functions["api_email_share_get_email_detail"] = wrapped_share_get_detail

    # 5. Enable Outbound SMTP Send / Reply for Gmail & Generic IMAP Accounts on POST /api/outlook/send-mail
    _SMTP_RECIPIENT_RE = re.compile(r"^[^\s@\r\n]+@[^\s@\r\n]+\.[^\s@\r\n]+$")

    def _resolve_smtp_endpoints_for_imap_account(account: Dict[str, Any]) -> List[Tuple[str, int, str]]:
        sender = str(account.get("email") or "").strip().lower()
        dom = sender.split("@", 1)[1] if "@" in sender else ""
        imap_h = str(account.get("imap_host") or "").strip().lower()

        if "gmail.com" in imap_h or dom in ("gmail.com", "googlemail.com"):
            return [("smtp.gmail.com", 465, "ssl"), ("smtp.gmail.com", 587, "starttls")]
        if "yahoo." in imap_h or dom.startswith("yahoo."):
            return [("smtp.mail.yahoo.com", 465, "ssl"), ("smtp.mail.yahoo.com", 587, "starttls")]
        if "qq.com" in imap_h or dom == "qq.com":
            return [("smtp.qq.com", 465, "ssl"), ("smtp.qq.com", 587, "starttls")]
        if "163.com" in imap_h or dom == "163.com":
            return [("smtp.163.com", 465, "ssl")]
        if "126.com" in imap_h or dom == "126.com":
            return [("smtp.126.com", 465, "ssl")]
        if "mail.me.com" in imap_h or dom in ("icloud.com", "me.com", "mac.com"):
            return [("smtp.mail.me.com", 587, "starttls")]
        if "office365" in imap_h or dom.startswith(("outlook.", "hotmail.", "live.")):
            return [("smtp.office365.com", 587, "starttls")]
        if imap_h.startswith("imap."):
            sub = imap_h[5:]
            return [(f"smtp.{sub}", 465, "ssl"), (f"smtp.{sub}", 587, "starttls")]
        if dom:
            return [(f"smtp.{dom}", 465, "ssl"), (f"smtp.{dom}", 587, "starttls")]
        return []

    orig_send_mail = app.view_functions.get("api_send_outlook_graph_mail")
    if orig_send_mail and not getattr(orig_send_mail, "_smtp_imap_wrapped", False):
        @login_required
        def wrapped_send_mail(*args, **kwargs):
            data = request.get_json(silent=True)
            if not isinstance(data, dict):
                return orig_send_mail(*args, **kwargs)
            try:
                acc_id = int(data.get("account_id") or 0)
            except (TypeError, ValueError):
                acc_id = 0
            account = get_account_by_id(acc_id) if acc_id > 0 else None
            if not account or str(account.get("account_type") or "").strip().lower() != "imap":
                return orig_send_mail(*args, **kwargs)

            def _smtp_err(code: str, msg: str, status_code: int = 400):
                return jsonify({
                    "success": False,
                    "submitted": False,
                    "error": {"code": code, "message": msg, "status": status_code},
                }), status_code

            if str(account.get("status") or "").strip().lower() != "active":
                return _smtp_err("ACCOUNT_INACTIVE", "Akun IMAP sedang dinonaktifkan.", 403)

            sender_email = str(account.get("email") or "").strip()
            secret = str(account.get("imap_password") or account.get("password") or "").strip()
            if secret.startswith("gAAAAA"):
                try:
                    secret = decrypt_data(secret)
                except Exception:
                    pass
            if sender_email.lower().endswith(("@gmail.com", "@googlemail.com")):
                secret = secret.replace(" ", "")
            if not sender_email or not secret:
                return _smtp_err("SMTP_CREDENTIAL_MISSING", "Sandi aplikasi (App Password) akun ini belum tersimpan.", 400)

            raw_rcpts = data.get("recipients")
            if not isinstance(raw_rcpts, list) or not raw_rcpts:
                return _smtp_err("SMTP_INVALID_RECIPIENTS", "Masukkan minimal satu alamat email penerima.", 400)

            rcpts: List[str] = []
            for r in raw_rcpts[:20]:
                rs = str(r or "").strip()
                if not rs or not _SMTP_RECIPIENT_RE.match(rs):
                    return _smtp_err("SMTP_INVALID_RECIPIENTS", f"Alamat penerima tidak valid: {rs}", 400)
                if rs.lower() not in [x.lower() for x in rcpts]:
                    rcpts.append(rs)

            subject = str(data.get("subject") or "")
            body = str(data.get("body") or "")
            if "\r" in subject or "\n" in subject:
                return _smtp_err("SMTP_INVALID_SUBJECT", "Subjek email tidak boleh mengandung baris baru.", 400)
            if not subject.strip() and not body.strip():
                return _smtp_err("SMTP_EMPTY_CONTENT", "Subjek dan isi email tidak boleh sama-sama kosong.", 400)

            endpoints = _resolve_smtp_endpoints_for_imap_account(account)
            if not endpoints:
                return _smtp_err("SMTP_HOST_UNKNOWN", "Host SMTP tidak dapat ditentukan untuk akun IMAP ini.", 400)

            sender_dom = sender_email.split("@", 1)[1] if "@" in sender_email else "birrulabs.my.id"
            msg = EmailMessage()
            msg["From"] = sender_email
            msg["To"] = ", ".join(rcpts)
            msg["Subject"] = subject
            msg["Date"] = formatdate(localtime=True)
            msg["Message-ID"] = make_msgid(domain=sender_dom)
            msg.set_content(body, subtype="plain", charset="utf-8")

            ssl_ctx = ssl.create_default_context()
            last_exc: Optional[Exception] = None
            for host, port, mode in endpoints:
                try:
                    if mode == "ssl":
                        with smtplib.SMTP_SSL(host, port, timeout=20, context=ssl_ctx) as srv:
                            srv.login(sender_email, secret)
                            srv.send_message(msg)
                    else:
                        with smtplib.SMTP(host, port, timeout=20) as srv:
                            srv.ehlo()
                            srv.starttls(context=ssl_ctx)
                            srv.ehlo()
                            srv.login(sender_email, secret)
                            srv.send_message(msg)
                    return jsonify({"success": True, "submitted": True, "transport": "smtp", "smtp_host": host}), 202
                except smtplib.SMTPAuthenticationError as auth_err:
                    return _smtp_err(
                        "SMTP_AUTH_FAILED",
                        "Autentikasi SMTP ditolak oleh server. Pastikan Sandi Aplikasi (App Password) masih aktif.",
                        403,
                    )
                except Exception as exc:
                    last_exc = exc

            return _smtp_err(
                "SMTP_SEND_FAILED",
                f"Gagal mengirim email melalui SMTP ({type(last_exc).__name__ if last_exc else 'Unknown'}).",
                502,
            )

        wrapped_send_mail._smtp_imap_wrapped = True
        app.view_functions["api_send_outlook_graph_mail"] = wrapped_send_mail

    # 6. Install Temp Mail Attachment Persistence, Plain-Text Preview Sanitizer & Binary Download Routes
    orig_get_email_body = globals().get("get_email_body")
    if callable(orig_get_email_body) and not getattr(orig_get_email_body, "_plain_sanitized", False):
        def wrapped_get_email_body(msg):
            raw_body = orig_get_email_body(msg)
            if raw_body and _LOOKS_LIKE_HTML_RE.search(str(raw_body)):
                return _mail_html_to_plain_text(raw_body, max_len=16000)
            return raw_body

        wrapped_get_email_body._plain_sanitized = True
        globals()["get_email_body"] = wrapped_get_email_body

    orig_save_temp_msgs = globals().get("save_temp_email_messages")
    if callable(orig_save_temp_msgs) and not getattr(orig_save_temp_msgs, "_att_raw_wrapped", False):
        def wrapped_save_temp_email_messages(email_addr: str, messages: List[Dict]) -> int:
            db = get_db()
            saved = 0
            for msg in (messages or []):
                try:
                    mid = msg.get("id")
                    raw_c = str(msg.get("raw_content") or "")
                    if len(raw_c) > _TEMP_RAW_MAX_CHARS:
                        raw_c = ""
                    existing_raw = ""
                    if not raw_c and mid:
                        er = db.execute("SELECT raw_content FROM temp_email_messages WHERE message_id = ?", (mid,)).fetchone()
                        if er and er[0]:
                            existing_raw = str(er[0])
                    txt_body = str(msg.get("content") or "")
                    html_body = str(msg.get("html_content") or "")
                    has_html_flag = bool(msg.get("has_html")) or bool(html_body.strip())
                    if txt_body and _LOOKS_LIKE_HTML_RE.search(txt_body):
                        if not html_body.strip():
                            html_body = txt_body
                        has_html_flag = True
                        txt_body = _mail_html_to_plain_text(txt_body, max_len=16000)
                    elif not txt_body.strip() and html_body.strip():
                        txt_body = _mail_html_to_plain_text(html_body, max_len=16000)
                    db.execute(
                        """
                        INSERT OR REPLACE INTO temp_email_messages
                        (message_id, email_address, from_address, subject, content, html_content, has_html, timestamp, raw_content)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            mid,
                            email_addr,
                            msg.get("from_address", ""),
                            msg.get("subject", ""),
                            txt_body,
                            html_body,
                            1 if has_html_flag else 0,
                            msg.get("timestamp", 0),
                            raw_c or existing_raw,
                        ),
                    )
                    saved += 1
                except Exception:
                    continue
            db.commit()
            return saved

        wrapped_save_temp_email_messages._att_raw_wrapped = True
        globals()["save_temp_email_messages"] = wrapped_save_temp_email_messages

    orig_norm_cf_admin = globals().get("normalize_cloudflare_admin_mail_item")
    if callable(orig_norm_cf_admin) and not getattr(orig_norm_cf_admin, "_att_wrapped", False):
        def wrapped_norm_cf_admin(item: Dict[str, Any], index: int, fallback_address: str = "") -> Optional[Dict[str, Any]]:
            res = orig_norm_cf_admin(item, index, fallback_address)
            if isinstance(res, dict):
                raw_m = item.get("raw") or item.get("raw_content") or item.get("source_raw") or ""
                atts = _extract_temp_mime_attachments(raw_m, include_bytes=False)
                res["has_attachments"] = len(atts) > 0
                res["attachments"] = atts
                res["body_preview"] = _clean_mail_preview_text(
                    res.get("body_preview"),
                    res.get("body") if res.get("body_type") == "html" else "",
                    200,
                )
            return res

        wrapped_norm_cf_admin._att_wrapped = True
        globals()["normalize_cloudflare_admin_mail_item"] = wrapped_norm_cf_admin

    def _enrich_temp_list_response_with_attachments(email_addr: str, resp: Any) -> Any:
        try:
            _repair_dirty_html_temp_messages()
            raw_resp = resp[0] if isinstance(resp, tuple) else resp
            data = raw_resp.get_json(silent=True) if hasattr(raw_resp, "get_json") else None
            if not isinstance(data, dict) or not data.get("success") or not isinstance(data.get("emails"), list):
                return resp
            rows_by_id = {str(r.get("message_id") or ""): r for r in get_temp_email_messages(email_addr)}
            changed = False
            for item in data["emails"]:
                if not isinstance(item, dict):
                    continue
                mid = str(item.get("id") or "")
                row = rows_by_id.get(mid)
                has_att = bool(item.get("has_attachments")) or _temp_row_has_attachments(row)
                if item.get("has_attachments") != has_att:
                    item["has_attachments"] = has_att
                    changed = True
                clean_prev = _clean_mail_preview_text(
                    item.get("body_preview") or (row or {}).get("content"),
                    (row or {}).get("html_content"),
                    200,
                )
                if item.get("body_preview") != clean_prev:
                    item["body_preview"] = clean_prev
                    changed = True
            if changed:
                out = jsonify(data)
                return (out, resp[1]) if isinstance(resp, tuple) else out
        except Exception:
            pass
        return resp

    for list_ep in ("api_get_temp_email_messages", "api_refresh_temp_email_messages"):
        cur_fn = app.view_functions.get(list_ep)
        if cur_fn and not getattr(cur_fn, "_att_list_wrapped", False):
            def _make_list_wrapper(fn):
                @login_required
                def _wrapped(email_addr, *a, **kw):
                    r = fn(email_addr, *a, **kw)
                    return _enrich_temp_list_response_with_attachments(email_addr, r)
                _wrapped._att_list_wrapped = True
                return _wrapped
            app.view_functions[list_ep] = _make_list_wrapper(cur_fn)

    cur_temp_det = app.view_functions.get("api_get_temp_email_message_detail")
    if cur_temp_det and not getattr(cur_temp_det, "_att_det_wrapped", False):
        @login_required
        def wrapped_temp_detail_with_atts(email_addr, message_id, *a, **kw):
            r = cur_temp_det(email_addr, message_id, *a, **kw)
            try:
                raw_resp = r[0] if isinstance(r, tuple) else r
                data = raw_resp.get_json(silent=True) if hasattr(raw_resp, "get_json") else None
                if isinstance(data, dict) and data.get("success") and isinstance(data.get("email"), dict):
                    atts = _resolve_temp_message_attachments(email_addr, message_id, include_bytes=False)
                    data["email"]["attachments"] = atts
                    data["email"]["has_attachments"] = len(atts) > 0
                    out = jsonify(data)
                    return (out, r[1]) if isinstance(r, tuple) else out
            except Exception:
                pass
            return r

        wrapped_temp_detail_with_atts._att_det_wrapped = True
        app.view_functions["api_get_temp_email_message_detail"] = wrapped_temp_detail_with_atts

    orig_dl_single = app.view_functions.get("api_download_email_attachment")
    if orig_dl_single and not getattr(orig_dl_single, "_temp_att_wrapped", False):
        @login_required
        def wrapped_download_attachment(email_addr, message_id, attachment_id, *a, **kw):
            if get_account_by_email(email_addr):
                return orig_dl_single(email_addr, message_id, attachment_id, *a, **kw)
            atts = _resolve_temp_message_attachments(
                email_addr, message_id, include_bytes=True, target_att_id=str(attachment_id)
            )
            if not atts:
                return jsonify({"success": False, "error": "Lampiran tidak ditemukan pada pesan Temp Mail ini"}), 404
            att = atts[0]
            enc_name = _url_quote(_safe_att_filename(att.get("name"), "attachment"))
            resp = Response(att.get("content") or b"", mimetype=att.get("content_type") or "application/octet-stream")
            resp.headers["Content-Disposition"] = f"attachment; filename*=UTF-8''{enc_name}"
            resp.headers["Cache-Control"] = "no-store"
            return resp

        wrapped_download_attachment._temp_att_wrapped = True
        app.view_functions["api_download_email_attachment"] = wrapped_download_attachment

    orig_dl_all = app.view_functions.get("api_download_all_email_attachments")
    if orig_dl_all and not getattr(orig_dl_all, "_temp_att_wrapped", False):
        @login_required
        def wrapped_download_all_attachments(email_addr, message_id, *a, **kw):
            if get_account_by_email(email_addr):
                return orig_dl_all(email_addr, message_id, *a, **kw)
            atts = _resolve_temp_message_attachments(email_addr, message_id, include_bytes=True)
            if not atts:
                return jsonify({"success": False, "error": "Tidak ada lampiran yang dapat diunduh"}), 404
            buf = io.BytesIO()
            used_names: Dict[str, int] = {}
            with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
                for att in atts:
                    base_n = _safe_att_filename(att.get("name"), "attachment")
                    cnt = used_names.get(base_n.lower(), 0)
                    used_names[base_n.lower()] = cnt + 1
                    if cnt > 0:
                        stem, dot, ext = base_n.rpartition(".")
                        final_n = f"{stem}_{cnt}.{ext}" if dot else f"{base_n}_{cnt}"
                    else:
                        final_n = base_n
                    zf.writestr(final_n, att.get("content") or b"")
            resp = Response(buf.getvalue(), mimetype="application/zip")
            resp.headers["Content-Disposition"] = "attachment; filename*=UTF-8''lampiran-tempmail.zip"
            resp.headers["Cache-Control"] = "no-store"
            return resp

        wrapped_download_all_attachments._temp_att_wrapped = True
        app.view_functions["api_download_all_email_attachments"] = wrapped_download_all_attachments

    # 7. Cross-Account Unified Search & Recent Inbox (GET /api/unified-inbox/search)
    _UNIFIED_INDEX_LOCK = threading.Lock()
    _UNIFIED_INDEX_SCHEMA_READY = False

    def _ensure_unified_search_index_schema(db=None):
        nonlocal _UNIFIED_INDEX_SCHEMA_READY
        if _UNIFIED_INDEX_SCHEMA_READY:
            return
        database = db or get_db()
        with _UNIFIED_INDEX_LOCK:
            if _UNIFIED_INDEX_SCHEMA_READY:
                return
            database.execute(
                """
                CREATE TABLE IF NOT EXISTS birru_unified_mail_index (
                    mailbox_email TEXT NOT NULL,
                    message_id TEXT NOT NULL,
                    account_id INTEGER DEFAULT 0,
                    is_temp INTEGER NOT NULL DEFAULT 0,
                    provider_badge TEXT DEFAULT 'Outlook',
                    id_mode TEXT DEFAULT '',
                    folder TEXT DEFAULT 'inbox',
                    sender TEXT DEFAULT '',
                    subject TEXT DEFAULT '',
                    body_preview TEXT DEFAULT '',
                    date_str TEXT DEFAULT '',
                    sort_ts REAL DEFAULT 0,
                    has_attachments INTEGER DEFAULT 0,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (mailbox_email, message_id)
                )
                """
            )
            database.execute(
                "CREATE INDEX IF NOT EXISTS idx_birru_unified_sort ON birru_unified_mail_index(sort_ts DESC)"
            )
            database.commit()
            _UNIFIED_INDEX_SCHEMA_READY = True

    def _guess_sort_timestamp(date_val: Any) -> float:
        if isinstance(date_val, (int, float)):
            v = float(date_val)
            return v / 1000.0 if v > 1000000000000 else v
        s = str(date_val or "").strip()
        if not s:
            return 0.0
        if s.isdigit():
            v = float(s)
            return v / 1000.0 if v > 1000000000000 else v
        pm = globals().get("parse_mail_datetime")
        if callable(pm):
            try:
                dt = pm(s)
                if dt is not None:
                    return float(dt.timestamp())
            except Exception:
                pass
        try:
            iso = s.replace("Z", "+00:00")
            return float(datetime.fromisoformat(iso).timestamp())
        except Exception:
            pass
        try:
            return float(_py_email.utils.parsedate_to_datetime(s).timestamp())
        except Exception:
            pass
        dt_utc = _parse_utc_dt(s)
        return float(dt_utc.timestamp()) if dt_utc else 0.0

    def _provider_badge_for_account(acc: Dict[str, Any]) -> str:
        em = str(acc.get("email") or "").lower()
        if em.endswith(("@gmail.com", "@googlemail.com")) or str(acc.get("provider") or "").lower() == "gmail":
            return "Gmail"
        if str(acc.get("account_type") or "").lower() == "imap":
            return "IMAP"
        return "Outlook"

    def _index_regular_account_emails(acc: Dict[str, Any], emails_list: List[Dict[str, Any]], db=None) -> None:
        if not acc or not isinstance(emails_list, list) or not emails_list:
            return
        database = db or get_db()
        _ensure_unified_search_index_schema(database)
        mb_email = str(acc.get("email") or "").strip()
        if not mb_email:
            return
        acc_id = int(acc.get("id") or 0)
        badge = _provider_badge_for_account(acc)
        rows_to_upsert = []
        for m in emails_list[:40]:
            if not isinstance(m, dict) or not m.get("id"):
                continue
            d_str = str(m.get("date") or "")
            rows_to_upsert.append((
                mb_email,
                str(m["id"]),
                acc_id,
                0,
                badge,
                str(m.get("id_mode") or ""),
                str(m.get("folder") or "inbox"),
                str(m.get("from") or ""),
                str(m.get("subject") or ""),
                str(m.get("body_preview") or "")[:300],
                d_str,
                _guess_sort_timestamp(d_str),
                1 if m.get("has_attachments") else 0,
            ))
        if rows_to_upsert:
            with _UNIFIED_INDEX_LOCK:
                database.executemany(
                    """
                    INSERT OR REPLACE INTO birru_unified_mail_index (
                        mailbox_email, message_id, account_id, is_temp, provider_badge,
                        id_mode, folder, sender, subject, body_preview, date_str, sort_ts, has_attachments, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                    """,
                    rows_to_upsert,
                )
                database.commit()

    # Auto-index regular account inbox whenever opened normally in the UI
    orig_api_get_emails = app.view_functions.get("api_get_emails")
    if orig_api_get_emails and not getattr(orig_api_get_emails, "_unified_idx_wrapped", False):
        @login_required
        def wrapped_api_get_emails(email_addr, *a, **kw):
            r = orig_api_get_emails(email_addr, *a, **kw)
            try:
                raw_r = r[0] if isinstance(r, tuple) else r
                data = raw_r.get_json(silent=True) if hasattr(raw_r, "get_json") else None
                if isinstance(data, dict) and data.get("success") and isinstance(data.get("emails"), list):
                    acc = get_account_by_email(email_addr)
                    if acc:
                        _index_regular_account_emails(acc, data["emails"])
            except Exception:
                pass
            return r

        wrapped_api_get_emails._unified_idx_wrapped = True
        app.view_functions["api_get_emails"] = wrapped_api_get_emails

    @app.route("/api/unified-inbox/search", methods=["GET"])
    @login_required
    def api_unified_inbox_search():
        q = str(request.args.get("q") or "").strip().lower()
        scope = str(request.args.get("scope") or "all").strip().lower()
        if scope not in ("all", "regular", "temp"):
            scope = "all"
        live = str(request.args.get("live") or "0").strip().lower() in ("1", "true", "yes")
        try:
            limit = max(1, min(100, int(request.args.get("limit", 50))))
        except (TypeError, ValueError):
            limit = 50

        db = get_db()
        _ensure_unified_search_index_schema(db)
        _repair_dirty_html_temp_messages(db)
        scanned_accounts = 0

        if live:
            if scope in ("all", "regular"):
                acc_rows = db.execute(
                    "SELECT * FROM accounts WHERE LOWER(COALESCE(status, 'active')) = 'active' ORDER BY id ASC"
                ).fetchall()
                active_accs = [resolve_account_record(r) for r in acc_rows]

                def _pull_one_regular(acc_obj: Dict[str, Any]) -> Tuple[Dict[str, Any], List[Dict[str, Any]]]:
                    with app.app_context():
                        try:
                            res = fetch_account_emails(acc_obj, "inbox", 0, 8)
                            if isinstance(res, dict) and res.get("success") and isinstance(res.get("emails"), list):
                                return acc_obj, res["emails"]
                        except Exception:
                            pass
                        return acc_obj, []

                if active_accs:
                    with ThreadPoolExecutor(max_workers=6) as pool:
                        futs = [pool.submit(_pull_one_regular, acc) for acc in active_accs]
                        for fut in as_completed(futs):
                            acc_obj, fetched = fut.result()
                            scanned_accounts += 1
                            if fetched:
                                _index_regular_account_emails(acc_obj, fetched, db=db)

            if scope in ("all", "temp"):
                # Refresh Cloudflare Temp Mails & DuckMail/GPTMail (skipping Temp-Mail.org so $0 quota is untouched!)
                temp_rows = [dict(r) for r in db.execute("SELECT * FROM temp_emails ORDER BY id DESC LIMIT 25").fetchall()]
                for tr in temp_rows:
                    prov = str(tr.get("provider") or "").lower()
                    if prov == "tempmail_org":
                        continue
                    try:
                        _fetch_unified_temp_messages_for_share(tr)
                        scanned_accounts += 1
                    except Exception:
                        pass

        # Collect unified items from SQLite indexes
        combined: List[Dict[str, Any]] = []
        seen_keys = set()

        if scope in ("all", "regular"):
            # 1) birru_unified_mail_index joined with active accounts
            idx_rows = db.execute(
                """
                SELECT u.*, a.id AS real_acc_id, a.group_id AS real_group_id, a.account_type, a.provider
                FROM birru_unified_mail_index u
                INNER JOIN accounts a ON LOWER(a.email) = LOWER(u.mailbox_email)
                WHERE u.is_temp = 0
                ORDER BY u.sort_ts DESC
                LIMIT 400
                """
            ).fetchall()
            for r in idx_rows:
                d = dict(r)
                k = (str(d["mailbox_email"]).lower(), str(d["message_id"]))
                if k in seen_keys:
                    continue
                seen_keys.add(k)
                subj = str(d.get("subject") or "Tanpa Subjek")
                prev = str(d.get("body_preview") or "")
                otp = _extract_share_otp_code(subj, prev)
                combined.append({
                    "mailbox_email": d["mailbox_email"],
                    "account_id": int(d.get("real_acc_id") or d.get("account_id") or 0),
                    "group_id": int(d.get("real_group_id") or 0),
                    "is_temp": False,
                    "provider_badge": d.get("provider_badge") or "Outlook",
                    "id": d["message_id"],
                    "id_mode": d.get("id_mode") or "",
                    "folder": d.get("folder") or "inbox",
                    "from": d.get("sender") or "Tidak diketahui",
                    "subject": subj,
                    "body_preview": prev,
                    "date": d.get("date_str") or "",
                    "sort_ts": float(d.get("sort_ts") or 0),
                    "has_attachments": bool(d.get("has_attachments")),
                    "otp_code": otp,
                })

            # 2) Also include any rows already in upstream retained_normal_mail_messages
            try:
                ret_rows = db.execute(
                    """
                    SELECT r.*, a.email AS acc_email, a.group_id AS real_group_id, a.account_type, a.provider
                    FROM retained_normal_mail_messages r
                    INNER JOIN accounts a ON a.id = r.account_id
                    ORDER BY r.received_at_sort DESC
                    LIMIT 300
                    """
                ).fetchall()
                for r in ret_rows:
                    d = dict(r)
                    k = (str(d["acc_email"]).lower(), str(d["provider_message_id"]))
                    if k in seen_keys:
                        continue
                    seen_keys.add(k)
                    subj = str(d.get("subject") or "Tanpa Subjek")
                    prev = str(d.get("body_preview") or "")
                    otp = _extract_share_otp_code(subj, prev)
                    combined.append({
                        "mailbox_email": d["acc_email"],
                        "account_id": int(d["account_id"]),
                        "group_id": int(d.get("real_group_id") or 0),
                        "is_temp": False,
                        "provider_badge": _provider_badge_for_account({"email": d["acc_email"], "account_type": d.get("account_type"), "provider": d.get("provider")}),
                        "id": d["provider_message_id"],
                        "id_mode": d.get("id_mode") or "",
                        "folder": d.get("folder") or "inbox",
                        "from": d.get("sender") or "Tidak diketahui",
                        "subject": subj,
                        "body_preview": prev,
                        "date": d.get("received_at") or "",
                        "sort_ts": float(d.get("received_at_sort") or _guess_sort_timestamp(d.get("received_at"))),
                        "has_attachments": bool(d.get("has_attachments")),
                        "otp_code": otp,
                    })
            except Exception:
                pass

        if scope in ("all", "temp"):
            prov_labels = {
                "cloudflare": "Domain Sendiri",
                "tempmail_org": "Temp-Mail.org",
                "duckmail": "DuckMail",
                "gptmail": "GPTMail",
            }
            t_rows = db.execute(
                """
                SELECT m.*, t.id AS temp_id, t.provider AS temp_provider
                FROM temp_email_messages m
                INNER JOIN temp_emails t ON LOWER(t.email) = LOWER(m.email_address)
                ORDER BY m.timestamp DESC, m.id DESC
                LIMIT 300
                """
            ).fetchall()
            for r in t_rows:
                d = dict(r)
                k = (str(d["email_address"]).lower(), str(d["message_id"]))
                if k in seen_keys:
                    continue
                seen_keys.add(k)
                subj = str(d.get("subject") or "Tanpa Subjek")
                prev = _clean_mail_preview_text(d.get("content"), d.get("html_content"), 240)
                otp = _extract_share_otp_code(subj, f"{prev} {_mail_html_to_plain_text(d.get('html_content'), 1200)}")
                ts_val = float(d.get("timestamp") or 0) or _guess_sort_timestamp(d.get("created_at"))
                combined.append({
                    "mailbox_email": d["email_address"],
                    "account_id": int(d.get("temp_id") or 0),
                    "is_temp": True,
                    "provider_badge": prov_labels.get(str(d.get("temp_provider") or "").lower(), "Temp Mail"),
                    "id": d["message_id"],
                    "id_mode": "",
                    "folder": "inbox",
                    "from": d.get("from_address") or "Tidak diketahui",
                    "subject": subj,
                    "body_preview": prev,
                    "date": _epoch_or_str_to_iso(d.get("timestamp"), d.get("created_at")),
                    "sort_ts": ts_val,
                    "has_attachments": _temp_row_has_attachments(d),
                    "otp_code": otp,
                })

        if q:
            filtered = []
            for item in combined:
                hay = f"{item['mailbox_email']} {item['from']} {item['subject']} {item['body_preview']} {item.get('otp_code') or ''} {item['provider_badge']}".lower()
                if q in hay:
                    filtered.append(item)
            combined = filtered

        combined.sort(key=lambda x: float(x.get("sort_ts") or 0), reverse=True)
        total_indexed = db.execute("SELECT COUNT(*) FROM birru_unified_mail_index").fetchone()[0] + db.execute("SELECT COUNT(*) FROM temp_email_messages").fetchone()[0]

        return jsonify({
            "success": True,
            "query": q,
            "scope": scope,
            "live_scanned": live,
            "scanned_accounts": scanned_accounts,
            "total_indexed": int(total_indexed),
            "total_matches": len(combined),
            "emails": combined[:limit],
        })

    sched = globals().get("scheduler")
    if sched is not None and hasattr(sched, "add_job"):
        try:
            sched.add_job(
                func=_scheduled_cloudflare_24h_ttl_job,
                trigger="interval",
                minutes=15,
                id="cloudflare_tempmail_24h_ttl",
                replace_existing=True,
                next_run_time=datetime.now(timezone.utc) + timedelta(seconds=12),
            )
        except Exception:
            pass


_install_birrulabs_favicon()
_install_tempik_global_name_generators()
_install_tempmail_org_route_wrappers()
_install_cloudflare_ttl_and_temp_share_routes()
