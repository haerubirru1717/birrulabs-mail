# -*- coding: utf-8 -*-
"""Extension segment 16: Secure External Temp Mail Developer REST API (/api/v1/tempmail/*).

Implements 7-layer defense-in-depth security:
1. Header-only auth (Authorization: Bearer brm_live_... or X-TempMail-Key); rejects URL query keys.
2. Trusted-proxy CF-Connecting-IP extraction + brute-force lockout (5 auth failures / 10m -> 15m IP block).
3. One-way SHA-256 hashed keys (raw brm_live_... token shown only once on creation) + constant-time verify.
4. Zero-Trust isolation from regular Outlook/IMAP accounts + per-key mailbox ownership (own_only vs all_temp).
5. Per-key provider & domain whitelists, max TTL cap, and reserved business username blocklist (admin, support, etc.).
6. Sliding-window per-key rate limits (reads/min, creates/min, persistent daily create quota) + RapidAPI $0 guard.
7. Strict no-store cache headers, nosniff, and no wildcard browser CORS.
"""

from collections import deque
from datetime import datetime, timedelta, timezone
from functools import wraps
import hashlib
import hmac
import ipaddress
import os
import re
import secrets
import threading
import time
from typing import Any, Dict, List, Optional, Tuple


BRM_KEY_PREFIX_TAG = "brm_live_"
VALID_API_PROVIDERS = ("cloudflare", "gptmail", "duckmail", "tempmail_org")
DEFAULT_API_PROVIDERS = ("cloudflare", "gptmail", "duckmail")  # tempmail_org OFF by default to protect $0 quota

# Block impersonation of official business addresses on custom domains via external API
RESERVED_LOCAL_PARTS = frozenset({
    "admin", "administrator", "sysadmin", "webadmin", "superadmin",
    "root", "owner", "founder", "ceo", "cto", "cfo",
    "support", "help", "helpdesk", "cs", "customerservice", "care",
    "security", "secops", "cert", "abuse", "dmca", "privacy", "legal", "compliance",
    "postmaster", "hostmaster", "webmaster", "mailerdaemon", "mailer-daemon",
    "billing", "payment", "payments", "invoice", "invoices", "finance", "accounting",
    "hr", "careers", "jobs", "press", "media", "pr",
    "info", "contact", "sales", "marketing", "team", "office", "hello", "official",
    "mail", "email", "webmail", "smtp", "imap", "pop", "pop3", "mx",
    "noreply", "no-reply", "donotreply", "do-not-reply", "bounce", "bounces",
    "system", "api", "www", "ftp", "ssh", "vpn", "dns", "ns1", "ns2",
    "auth", "oauth", "sso", "login", "signin", "signup", "register", "verify", "verification",
    "status", "monitor", "alerts", "alert", "notification", "notifications",
})

_API_OTP_RE = re.compile(
    r"\b(?:code|kode|otp|verifikasi|verification|pin|passcode|token|安全码|验证码)[^\d]{0,20}(\d{4,8})\b|\b(\d{6})\b",
    re.IGNORECASE,
)
_CUSTOM_USER_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$")

# In-memory brute-force & sliding-window rate trackers (protected by _API_SEC_LOCK)
_API_SEC_LOCK = threading.Lock()
_AUTH_FAILURES_BY_IP: Dict[str, Dict[str, Any]] = {}
_KEY_READ_WINDOWS: Dict[int, deque] = {}
_KEY_CREATE_WINDOWS: Dict[int, deque] = {}
_API_SCHEMA_READY = False

AUTH_MAX_FAILS = 5
AUTH_FAIL_WINDOW_SEC = 600      # 10 minutes
AUTH_LOCKOUT_SEC = 900          # 15 minutes


def _ensure_tempmail_api_schema(db=None) -> None:
    global _API_SCHEMA_READY
    database = db or get_db()
    if _API_SCHEMA_READY:
        return

    database.execute(
        """
        CREATE TABLE IF NOT EXISTS temp_mail_api_keys (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            key_prefix TEXT NOT NULL,
            key_hash TEXT UNIQUE NOT NULL,
            permission TEXT NOT NULL DEFAULT 'readwrite',
            scope_mode TEXT NOT NULL DEFAULT 'own_only',
            allowed_providers TEXT NOT NULL DEFAULT 'cloudflare,gptmail,duckmail',
            allowed_domains TEXT NOT NULL DEFAULT '*',
            max_ttl_minutes INTEGER NOT NULL DEFAULT 1440,
            rate_limit_read_per_min INTEGER NOT NULL DEFAULT 30,
            rate_limit_create_per_min INTEGER NOT NULL DEFAULT 10,
            daily_create_limit INTEGER NOT NULL DEFAULT 100,
            expires_at TIMESTAMP,
            revoked_at TIMESTAMP,
            last_used_at TIMESTAMP,
            last_used_ip TEXT,
            created_count INTEGER NOT NULL DEFAULT 0,
            read_count INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """
    )
    database.execute(
        """
        CREATE TABLE IF NOT EXISTS temp_mail_api_create_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            api_key_id INTEGER NOT NULL,
            email_address TEXT NOT NULL,
            provider TEXT NOT NULL,
            client_ip TEXT,
            created_at INTEGER NOT NULL
        )
        """
    )
    database.execute(
        "CREATE INDEX IF NOT EXISTS idx_tempmail_api_create_log_key_ts ON temp_mail_api_create_log(api_key_id, created_at)"
    )

    te_cols = {row[1] for row in database.execute("PRAGMA table_info(temp_emails)").fetchall()}
    if "created_by_api_key_id" not in te_cols:
        database.execute("ALTER TABLE temp_emails ADD COLUMN created_by_api_key_id INTEGER")

    database.commit()
    _API_SCHEMA_READY = True


def _hash_brm_api_key(raw_key: str) -> str:
    return hashlib.sha256(str(raw_key or "").encode("utf-8")).hexdigest()


def _extract_trusted_client_ip() -> str:
    """Read CF-Connecting-IP only when immediate TCP peer is local/private tunnel proxy."""
    orig_env = request.environ.get("werkzeug.proxy_fix.orig") or {}
    raw_peer = str(orig_env.get("REMOTE_ADDR") or request.remote_addr or "").strip()
    is_trusted_proxy = False
    if raw_peer:
        try:
            ip_obj = ipaddress.ip_address(raw_peer)
            is_trusted_proxy = bool(ip_obj.is_loopback or ip_obj.is_private)
        except ValueError:
            is_trusted_proxy = raw_peer in ("127.0.0.1", "::1", "localhost")

    if is_trusted_proxy:
        cf_ip = str(request.headers.get("CF-Connecting-IP") or "").strip()
        if cf_ip:
            try:
                ipaddress.ip_address(cf_ip)
                return cf_ip
            except ValueError:
                pass
    return str(request.remote_addr or raw_peer or "unknown").strip()


def _check_ip_brute_force_lock(client_ip: str) -> Tuple[bool, int]:
    now = time.time()
    with _API_SEC_LOCK:
        entry = _AUTH_FAILURES_BY_IP.get(client_ip)
        if not entry:
            return True, 0
        locked_until = float(entry.get("locked_until") or 0)
        if locked_until > now:
            return False, max(1, int(locked_until - now))
        if locked_until > 0 and now >= locked_until:
            _AUTH_FAILURES_BY_IP.pop(client_ip, None)
            return True, 0
        if now - float(entry.get("first_ts") or now) > AUTH_FAIL_WINDOW_SEC:
            _AUTH_FAILURES_BY_IP.pop(client_ip, None)
            return True, 0
        return True, 0


def _record_ip_auth_failure(client_ip: str) -> None:
    now = time.time()
    with _API_SEC_LOCK:
        entry = _AUTH_FAILURES_BY_IP.get(client_ip)
        if not entry or (now - float(entry.get("first_ts") or now) > AUTH_FAIL_WINDOW_SEC):
            entry = {"count": 1, "first_ts": now, "locked_until": 0.0}
            _AUTH_FAILURES_BY_IP[client_ip] = entry
        else:
            entry["count"] = int(entry.get("count") or 0) + 1
            if entry["count"] >= AUTH_MAX_FAILS:
                entry["locked_until"] = now + AUTH_LOCKOUT_SEC


def _clear_ip_auth_failures(client_ip: str) -> None:
    with _API_SEC_LOCK:
        _AUTH_FAILURES_BY_IP.pop(client_ip, None)


def _check_sliding_rate_limit(bucket_map: Dict[int, deque], key_id: int, limit_per_min: int) -> Tuple[bool, int, int]:
    now = time.time()
    cutoff = now - 60.0
    cap = max(1, int(limit_per_min or 30))
    with _API_SEC_LOCK:
        dq = bucket_map.get(key_id)
        if dq is None:
            dq = deque()
            bucket_map[key_id] = dq
        while dq and dq[0] <= cutoff:
            dq.popleft()
        if len(dq) >= cap:
            retry_after = max(1, int(60.0 - (now - dq[0])) + 1)
            return False, 0, retry_after
        dq.append(now)
        return True, max(0, cap - len(dq)), 0


def _get_daily_create_usage(db, key_id: int) -> int:
    cutoff_ts = int(time.time()) - 86400
    row = db.execute(
        "SELECT COUNT(*) FROM temp_mail_api_create_log WHERE api_key_id = ? AND created_at >= ?",
        (int(key_id), cutoff_ts),
    ).fetchone()
    return int(row[0] or 0) if row else 0


def _is_reserved_business_username(username: str) -> bool:
    u = str(username or "").strip().lower()
    if not u:
        return True
    base = u.split("+", 1)[0]
    if base in RESERVED_LOCAL_PARTS:
        return True
    collapsed = re.sub(r"[._-]+", "", base)
    if collapsed in RESERVED_LOCAL_PARTS:
        return True
    first_seg = re.split(r"[._-]+", base)[0]
    if first_seg in {"admin", "administrator", "root", "postmaster", "hostmaster", "webmaster", "abuse", "security", "billing", "support", "noreply"}:
        return True
    return False


def _extract_otp_from_text(subject: Any, text_body: Any, html_body: Any = "") -> Optional[str]:
    plain_html = re.sub(r"<[^>]+>", " ", str(html_body or ""))
    haystack = f"{subject or ''} {text_body or ''} {plain_html}"
    for m in _API_OTP_RE.finditer(haystack):
        code = m.group(1) or m.group(2) or ""
        if not code:
            continue
        if len(code) == 4 and (code.startswith("202") or code.startswith("199")):
            continue
        return code
    return None


def _parse_csv_set(raw: Any) -> List[str]:
    if not raw or str(raw).strip() == "*":
        return []
    return [x.strip().lower() for x in str(raw).split(",") if x.strip()]


def _key_allows_provider(key_row: Dict[str, Any], provider: str) -> bool:
    allowed = _parse_csv_set(key_row.get("allowed_providers"))
    return provider.lower() in allowed


def _key_allows_domain(key_row: Dict[str, Any], domain: str) -> bool:
    raw = str(key_row.get("allowed_domains") or "*").strip()
    if not raw or raw == "*":
        return True
    allowed = set(_parse_csv_set(raw))
    return domain.strip().lower() in allowed


def _key_can_access_mailbox(key_row: Dict[str, Any], temp_row: Optional[Dict[str, Any]]) -> bool:
    if not temp_row:
        return False
    scope_mode = str(key_row.get("scope_mode") or "own_only").strip().lower()
    if scope_mode == "all_temp":
        return True
    owner_id = temp_row.get("created_by_api_key_id")
    try:
        return owner_id is not None and int(owner_id) == int(key_row["id"])
    except (TypeError, ValueError):
        return False


# Security & Session Hardening for HTTPS / Cloudflare Tunnel Production
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
if str(os.getenv("SESSION_COOKIE_SECURE", "true")).strip().lower() not in {"0", "false", "no"}:
    app.config["SESSION_COOKIE_SECURE"] = True


def _is_loopback_or_private_peer(ip_str: str) -> bool:
    s = str(ip_str or "").strip()
    return (
        not s
        or s == "127.0.0.1"
        or s == "::1"
        or s.startswith("10.")
        or s.startswith("192.168.")
        or bool(re.match(r"^172\.(1[6-9]|2\d|3[0-1])\.", s))
    )


@app.before_request
def _birrulabs_global_security_gate():
    # 1. Propagate real visitor IP from Cloudflare Tunnel so /login & /share rate limits never lock out 127.0.0.1
    cf_ip = str(request.headers.get("CF-Connecting-IP") or "").strip()
    if cf_ip and _is_loopback_or_private_peer(request.environ.get("REMOTE_ADDR", "")):
        request.environ["REMOTE_ADDR"] = cf_ip[:64]

    # 2. Completely disable upstream legacy /api/external/* routes (which exposed normal Outlook/Gmail accounts + wildcard CORS)
    if request.path == "/api/external" or request.path.startswith("/api/external/"):
        return jsonify({
            "success": False,
            "code": "LEGACY_EXTERNAL_API_DISABLED",
            "error": "Endpoint bawaan /api/external/* dinonaktifkan demi keamanan akun utama. Gunakan /api/v1/tempmail/* dengan Kunci API Temp Mail terisolasi.",
        }), 403

    # 3. Protect Birrulabs Mail custom Docker image from accidental overwrite by upstream Watchtower/online self-updater
    if request.path in ("/api/docker-update", "/api/windows-update") and request.method != "OPTIONS":
        return jsonify({
            "success": False,
            "code": "CUSTOM_BUILD_PROTECTED",
            "error": "Pembaruan otomatis bawaan dinonaktifkan agar kustomisasi Birrulabs Mail tidak tertimpa. Gunakan docker compose build di VPS.",
        }), 403


def _lock_upstream_version_and_updater_routes():
    if "api_get_version_status" in app.view_functions:
        @login_required
        def _locked_version_status(*_a, **_kw):
            ver = str(globals().get("APP_VERSION") or "3.0.38").strip()
            return jsonify({
                "success": True,
                "version_status": {
                    "status": "up_to_date",
                    "current_version": ver,
                    "latest_version": ver,
                    "update_available": False,
                    "has_update": False,
                    "message": "Birrulabs Mail · Build Kustom Terkunci",
                },
            })
        app.view_functions["api_get_version_status"] = _locked_version_status

    if "api_get_docker_update_status" in app.view_functions:
        @login_required
        def _locked_docker_update_status(*_a, **_kw):
            return jsonify({
                "success": True,
                "docker_update": {
                    "enabled": False,
                    "available": False,
                    "reason": "Build kustom Birrulabs Mail dikelola melalui Docker Compose.",
                    "state": {"status": "idle"},
                },
            })
        app.view_functions["api_get_docker_update_status"] = _locked_docker_update_status

    if "api_get_windows_update_status" in app.view_functions:
        @login_required
        def _locked_windows_update_status(*_a, **_kw):
            return jsonify({
                "success": True,
                "windows_update": {
                    "enabled": False,
                    "available": False,
                    "reason": "Nonaktif pada Linux Docker.",
                    "state": {"status": "idle"},
                },
            })
        app.view_functions["api_get_windows_update_status"] = _locked_windows_update_status


_lock_upstream_version_and_updater_routes()


def _install_sqlite_wal_tuning():
    """Enable SQLite WAL mode and RAM-backed page cache for fast concurrent reads/writes."""
    try:
        from outlook_web import database as _ow_db
    except Exception:
        return
    orig_connect = getattr(_ow_db, "connect_database", None)
    if not callable(orig_connect) or getattr(orig_connect, "_birru_wal_tuned", False):
        return

    _wal_initialized = {"done": False}
    _wal_lock = threading.RLock()

    def tuned_connect_database(path, *args, **kwargs):
        db = orig_connect(path, *args, **kwargs)
        if not getattr(_ow_db, "is_postgres", lambda _x: False)(db):
            try:
                if not _wal_initialized["done"]:
                    with _wal_lock:
                        if not _wal_initialized["done"]:
                            db.execute("PRAGMA journal_mode = WAL")
                            _wal_initialized["done"] = True
                db.execute("PRAGMA synchronous = NORMAL")
                db.execute("PRAGMA cache_size = -16000")
                db.execute("PRAGMA temp_store = MEMORY")
                db.execute("PRAGMA mmap_size = 67108864")
            except Exception:
                pass
        return db

    tuned_connect_database._birru_wal_tuned = True
    _ow_db.connect_database = tuned_connect_database
    if "connect_database" in globals():
        globals()["connect_database"] = tuned_connect_database

    # Apply WAL immediately to the active DB file on boot
    try:
        db_path = globals().get("DATABASE") or globals().get("DB_PATH")
        if db_path and os.path.exists(str(db_path)):
            _c = tuned_connect_database(str(db_path), timeout=5, busy_timeout=5000, rows=False)
            _c.close()
    except Exception:
        pass


_install_sqlite_wal_tuning()


@app.route("/api/health", methods=["GET"])
def birrulabs_health_check():
    try:
        db = get_db()
        db.execute("SELECT 1").fetchone()
        resp = jsonify({"status": "ok", "db": "ok"})
        resp.status_code = 200
    except Exception:
        resp = jsonify({"status": "error", "db": "unreachable"})
        resp.status_code = 503
    resp.headers["Cache-Control"] = "no-store"
    return resp


def _install_strict_robots_txt():
    def _birru_robots():
        from flask import make_response
        resp = make_response("User-agent: *\nDisallow: /\n")
        resp.headers["Content-Type"] = "text/plain; charset=utf-8"
        resp.headers["Cache-Control"] = "public, max-age=86400"
        return resp

    for rule in list(app.url_map.iter_rules()):
        if rule.rule == "/robots.txt":
            app.view_functions[rule.endpoint] = _birru_robots
            return
    app.add_url_rule("/robots.txt", endpoint="birrulabs_robots_txt", view_func=_birru_robots, methods=["GET"])


_install_strict_robots_txt()


@app.after_request
def _harden_tempmail_v1_api_headers(response):
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    response.headers.setdefault("X-Robots-Tag", "noindex, nofollow, noarchive")

    proto = str(request.headers.get("X-Forwarded-Proto") or "").strip().lower()
    if request.is_secure or proto == "https":
        response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")

    # Immutable long-lived cache for content-hash versioned static assets (?v=...)
    if request.path.startswith("/static/") and request.args.get("v") and response.status_code == 200:
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable"

    if request.path == "/api/external" or request.path.startswith("/api/external/"):
        response.headers.pop("Access-Control-Allow-Origin", None)
        response.headers.pop("Access-Control-Allow-Methods", None)
        response.headers.pop("Access-Control-Allow-Headers", None)

    if request.path.startswith("/api/v1/tempmail"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
        response.headers["Pragma"] = "no-cache"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers.pop("Access-Control-Allow-Origin", None)
    return response


def _tempmail_api_auth(require_write: bool = False):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            # Layer 1: Reject URL query string tokens to prevent log/history leakage
            for forbidden_q in ("api_key", "apikey", "key", "token", "access_token"):
                if forbidden_q in request.args:
                    return jsonify({
                        "success": False,
                        "code": "API_KEY_IN_QUERY_FORBIDDEN",
                        "error": "Demi keamanan, jangan kirim API Key di parameter URL. Gunakan header 'Authorization: Bearer brm_live_...' atau 'X-TempMail-Key'.",
                    }), 400

            client_ip = _extract_trusted_client_ip()

            # Layer 2: Brute-force IP lockout check
            ip_ok, retry_lock = _check_ip_brute_force_lock(client_ip)
            if not ip_ok:
                resp = jsonify({
                    "success": False,
                    "code": "IP_RATE_LIMITED",
                    "error": f"Terlalu banyak percobaan API Key gagal. Coba lagi dalam {retry_lock} detik.",
                })
                resp.headers["Retry-After"] = str(retry_lock)
                return resp, 429

            auth_hdr = str(request.headers.get("Authorization") or "").strip()
            raw_key = ""
            if auth_hdr.lower().startswith("bearer "):
                raw_key = auth_hdr[7:].strip()
            if not raw_key:
                raw_key = str(request.headers.get("X-TempMail-Key") or "").strip()

            if not raw_key:
                return jsonify({
                    "success": False,
                    "code": "API_KEY_MISSING",
                    "error": "Header autentikasi tidak ditemukan. Sertakan 'Authorization: Bearer brm_live_...'",
                }), 401

            if not raw_key.startswith(BRM_KEY_PREFIX_TAG) or len(raw_key) < 32:
                _record_ip_auth_failure(client_ip)
                return jsonify({
                    "success": False,
                    "code": "API_KEY_INVALID",
                    "error": "Format Kunci API Temp Mail tidak valid.",
                }), 401

            # Layer 3: Constant-time SHA-256 hash lookup
            db = get_db()
            _ensure_tempmail_api_schema(db)
            candidate_hash = _hash_brm_api_key(raw_key)
            prefix = raw_key[:16]
            rows = db.execute(
                "SELECT * FROM temp_mail_api_keys WHERE key_prefix = ?",
                (prefix,),
            ).fetchall()

            matched_row: Optional[Dict[str, Any]] = None
            for r in rows:
                d = dict(r)
                if hmac.compare_digest(str(d.get("key_hash") or ""), candidate_hash):
                    matched_row = d
                    break

            if not matched_row:
                _record_ip_auth_failure(client_ip)
                return jsonify({
                    "success": False,
                    "code": "API_KEY_INVALID",
                    "error": "Kunci API Temp Mail tidak valid.",
                }), 401

            if matched_row.get("revoked_at"):
                return jsonify({
                    "success": False,
                    "code": "API_KEY_REVOKED",
                    "error": "Kunci API ini telah dicabut (revoked).",
                }), 403

            exp_dt = _parse_utc_dt(matched_row.get("expires_at"))
            if exp_dt is not None and exp_dt <= datetime.now(timezone.utc):
                return jsonify({
                    "success": False,
                    "code": "API_KEY_EXPIRED",
                    "error": "Masa berlaku Kunci API ini telah habis.",
                }), 403

            _clear_ip_auth_failures(client_ip)

            # Layer 4: Permission check (read vs write)
            if require_write and str(matched_row.get("permission") or "readonly").lower() != "readwrite":
                return jsonify({
                    "success": False,
                    "code": "API_KEY_READONLY",
                    "error": "Kunci API ini diset Baca-Saja (readonly), tidak diizinkan membuat atau menghapus email.",
                }), 403

            # Layer 6: Sliding-window per-key rate limit
            key_id = int(matched_row["id"])
            if require_write and request.method == "POST":
                rl_ok, rl_rem, rl_retry = _check_sliding_rate_limit(
                    _KEY_CREATE_WINDOWS, key_id, int(matched_row.get("rate_limit_create_per_min") or 10)
                )
            else:
                rl_ok, rl_rem, rl_retry = _check_sliding_rate_limit(
                    _KEY_READ_WINDOWS, key_id, int(matched_row.get("rate_limit_read_per_min") or 30)
                )

            if not rl_ok:
                resp = jsonify({
                    "success": False,
                    "code": "KEY_RATE_LIMITED",
                    "error": f"Batas laju request per menit terlampaui. Coba lagi dalam {rl_retry} detik.",
                })
                resp.headers["Retry-After"] = str(rl_retry)
                return resp, 429

            # Update lightweight usage audit (read_count updated on GET, last_used_at/ip always updated)
            try:
                if not require_write:
                    db.execute(
                        "UPDATE temp_mail_api_keys SET read_count = read_count + 1, last_used_at = CURRENT_TIMESTAMP, last_used_ip = ? WHERE id = ?",
                        (client_ip[:64], key_id),
                    )
                else:
                    db.execute(
                        "UPDATE temp_mail_api_keys SET last_used_at = CURRENT_TIMESTAMP, last_used_ip = ? WHERE id = ?",
                        (client_ip[:64], key_id),
                    )
                db.commit()
            except Exception:
                pass

            request._brm_api_key = matched_row
            request._brm_client_ip = client_ip
            result = fn(*args, **kwargs)
            resp_obj = make_response(result)
            resp_obj.headers["X-RateLimit-Remaining"] = str(rl_rem)
            return resp_obj

        return wrapper
    return decorator


def _is_tmorg_ready() -> bool:
    cfg_fn = globals().get("get_tempmail_org_config")
    if not callable(cfg_fn):
        return False
    try:
        _, api_key, _ = cfg_fn()
        return bool(api_key)
    except Exception:
        return False


def _list_tmorg_domains() -> List[str]:
    fn = globals().get("tempmail_org_fetch_domains")
    if callable(fn):
        try:
            doms, _ = fn(force_refresh=False)
            return list(doms or [])
        except Exception:
            pass
    return list(globals().get("TEMPMAIL_ORG_FALLBACK_DOMAINS") or [])


def _collect_available_domains_for_key(key_row: Dict[str, Any]) -> Dict[str, List[str]]:
    out: Dict[str, List[str]] = {}
    if _key_allows_provider(key_row, "cloudflare"):
        cf_doms: List[str] = []
        for ch in list_cloudflare_channels(include_disabled=False):
            for d in (ch.get("email_domains") or []):
                ds = str(d or "").strip().lower()
                if ds and _key_allows_domain(key_row, ds) and ds not in cf_doms:
                    cf_doms.append(ds)
        if cf_doms:
            out["cloudflare"] = cf_doms

    if _key_allows_provider(key_row, "tempmail_org") and _is_tmorg_ready():
        tm_doms = [
            d for d in _list_tmorg_domains()
            if _key_allows_domain(key_row, d)
        ]
        if tm_doms:
            out["tempmail_org"] = tm_doms

    if _key_allows_provider(key_row, "duckmail"):
        try:
            dk_raw = duckmail_get_domains() or []
            dk_doms = []
            for item in dk_raw:
                dn = str(item.get("domain") if isinstance(item, dict) else item or "").strip().lower()
                if dn and _key_allows_domain(key_row, dn) and dn not in dk_doms:
                    dk_doms.append(dn)
            if dk_doms:
                out["duckmail"] = dk_doms
        except Exception:
            pass

    if _key_allows_provider(key_row, "gptmail"):
        out["gptmail"] = ["auto (server-assigned)"]

    return out


# ==============================================================================
# Public Developer REST API (/api/v1/tempmail/*)
# ==============================================================================

@app.route("/api/v1/tempmail/domains", methods=["GET"])
@csrf_exempt
@_tempmail_api_auth(require_write=False)
def api_v1_tempmail_domains():
    key_row = request._brm_api_key
    db = get_db()
    used_today = _get_daily_create_usage(db, int(key_row["id"]))
    daily_cap = int(key_row.get("daily_create_limit") or 100)
    domains_by_provider = _collect_available_domains_for_key(key_row)
    flat_domains = [
        {"provider": prov, "domain": dom}
        for prov, doms in domains_by_provider.items()
        for dom in doms
        if not dom.startswith("auto ")
    ]
    return jsonify({
        "success": True,
        "providers": list(domains_by_provider.keys()),
        "domains_by_provider": domains_by_provider,
        "domains": flat_domains,
        "policy": {
            "key_name": key_row.get("name"),
            "permission": key_row.get("permission"),
            "scope_mode": key_row.get("scope_mode"),
            "max_ttl_minutes": int(key_row.get("max_ttl_minutes") or 1440),
            "daily_create_limit": daily_cap,
            "remaining_daily_creates": max(0, daily_cap - used_today),
        },
    })


@app.route("/api/v1/tempmail/emails", methods=["POST"])
@csrf_exempt
@_tempmail_api_auth(require_write=True)
def api_v1_tempmail_create_email():
    key_row = request._brm_api_key
    key_id = int(key_row["id"])
    db = get_db()

    # Check persistent 24h creation quota for this API key
    daily_cap = int(key_row.get("daily_create_limit") or 100)
    used_today = _get_daily_create_usage(db, key_id)
    if used_today >= daily_cap:
        return jsonify({
            "success": False,
            "code": "DAILY_CREATE_LIMIT_REACHED",
            "error": f"Kuota pembuatan harian Kunci API ini telah habis ({used_today}/{daily_cap} per 24 jam).",
        }), 429

    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        data = {}

    # Resolve provider
    allowed_provs = [p for p in _parse_csv_set(key_row.get("allowed_providers")) if p in VALID_API_PROVIDERS]
    if not allowed_provs:
        return jsonify({"success": False, "error": "Tidak ada provider yang diizinkan pada Kunci API ini."}), 403

    req_provider = str(data.get("provider") or "").strip().lower()
    if req_provider:
        if req_provider not in allowed_provs:
            return jsonify({
                "success": False,
                "code": "PROVIDER_FORBIDDEN",
                "error": f"Provider '{req_provider}' tidak diizinkan untuk Kunci API ini. Diizinkan: {', '.join(allowed_provs)}",
            }), 403
        provider = req_provider
    else:
        provider = "cloudflare" if "cloudflare" in allowed_provs else allowed_provs[0]

    # Resolve & cap TTL
    max_ttl = int(key_row.get("max_ttl_minutes") or 1440)  # 0 means unlimited/permanent allowed
    req_never = bool(data.get("never_expires"))
    if req_never and max_ttl != 0:
        return jsonify({
            "success": False,
            "code": "TTL_EXCEEDS_POLICY",
            "error": f"Kunci API ini tidak diizinkan membuat email permanen (maksimum {max_ttl} menit).",
        }), 403

    if req_never:
        ttl_minutes = None
        never_expires = True
    else:
        default_ttl = 1440 if max_ttl == 0 else min(1440, max_ttl)
        raw_ttl = data.get("ttl_minutes", default_ttl)
        try:
            ttl_minutes = int(raw_ttl)
        except (TypeError, ValueError):
            return jsonify({"success": False, "error": "ttl_minutes harus berupa angka bulat positif."}), 400
        if ttl_minutes < 1:
            return jsonify({"success": False, "error": "ttl_minutes minimal 1 menit."}), 400
        if max_ttl > 0 and ttl_minutes > max_ttl:
            return jsonify({
                "success": False,
                "code": "TTL_EXCEEDS_POLICY",
                "error": f"ttl_minutes ({ttl_minutes}) melebihi batas maksimum Kunci API ini ({max_ttl} menit).",
            }), 403
        never_expires = False

    # Validate optional custom username against format & Reserved Business Names blocklist
    raw_username = str(data.get("username") or "").strip().lower()
    if raw_username:
        if not _CUSTOM_USER_RE.fullmatch(raw_username):
            return jsonify({
                "success": False,
                "code": "INVALID_USERNAME",
                "error": "username harus 3–30 karakter (huruf kecil a-z, angka 0-9, titik, garis bawah, atau strip).",
            }), 400
        if _is_reserved_business_username(raw_username):
            return jsonify({
                "success": False,
                "code": "RESERVED_USERNAME_BLOCKED",
                "error": f"Nama '{raw_username}' dilindungi dan tidak dapat dibuat melalui API eksternal.",
            }), 403

    req_domain = str(data.get("domain") or "").strip().lower()
    if req_domain and not _key_allows_domain(key_row, req_domain):
        return jsonify({
            "success": False,
            "code": "DOMAIN_FORBIDDEN",
            "error": f"Domain '{req_domain}' tidak termasuk dalam daftar domain yang diizinkan untuk Kunci API ini.",
        }), 403

    created_email = ""
    chosen_domain = ""

    if provider == "cloudflare":
        channels = list_cloudflare_channels(include_disabled=False)
        if not channels:
            return jsonify({"success": False, "error": "Channel Cloudflare belum dikonfigurasi."}), 503

        selected_ch = None
        for ch in channels:
            ch_doms = [str(d).strip().lower() for d in (ch.get("email_domains") or []) if str(d).strip()]
            allowed_ch_doms = [d for d in ch_doms if _key_allows_domain(key_row, d)]
            if not allowed_ch_doms:
                continue
            if req_domain:
                if req_domain in allowed_ch_doms:
                    selected_ch = ch
                    chosen_domain = req_domain
                    break
            else:
                selected_ch = ch
                chosen_domain = allowed_ch_doms[0]
                break

        if not selected_ch or not chosen_domain:
            return jsonify({"success": False, "error": "Domain Cloudflare tidak tersedia atau tidak diizinkan."}), 400

        username = raw_username or tempik_unique_local_part_for_domain(chosen_domain)
        if _is_reserved_business_username(username):
            username = tempik_unique_local_part_for_domain(chosen_domain)

        cf_res = cloudflare_create_address(username=username, domain=chosen_domain, channel=selected_ch)
        created_email = str((cf_res or {}).get("address") or "").strip().lower()
        addr_id = (cf_res or {}).get("id") or (cf_res or {}).get("address_id")
        if not created_email:
            return jsonify({"success": False, "error": (cf_res or {}).get("error") or "Gagal membuat alamat Cloudflare."}), 502

        if not add_temp_email(
            created_email,
            provider="cloudflare",
            cloudflare_address_id=addr_id,
            cloudflare_channel_id=selected_ch.get("id"),
        ):
            return jsonify({"success": False, "error": "Alamat email tersebut sudah terdaftar."}), 409

    elif provider == "tempmail_org":
        if not _is_tmorg_ready():
            return jsonify({"success": False, "error": "Provider Temp-Mail.org belum dikonfigurasi."}), 503
        avail = [d for d in _list_tmorg_domains() if _key_allows_domain(key_row, d)]
        if not avail:
            return jsonify({"success": False, "error": "Tidak ada domain Temp-Mail.org yang diizinkan."}), 400
        chosen_domain = req_domain if (req_domain and req_domain in avail) else avail[0]
        if req_domain and req_domain not in avail:
            return jsonify({"success": False, "error": f"Domain '{req_domain}' tidak valid untuk Temp-Mail.org."}), 400
        username = raw_username or tempik_unique_local_part_for_domain(chosen_domain)
        created_email = f"{username}@{chosen_domain}"
        if get_temp_email_by_address(created_email) or not add_temp_email(created_email, provider="tempmail_org"):
            return jsonify({"success": False, "error": "Alamat email tersebut sudah terdaftar."}), 409

    elif provider == "duckmail":
        dk_raw = duckmail_get_domains() or []
        avail = []
        for item in dk_raw:
            dn = str(item.get("domain") if isinstance(item, dict) else item or "").strip().lower()
            if dn and _key_allows_domain(key_row, dn):
                avail.append(dn)
        if not avail:
            return jsonify({"success": False, "error": "Tidak ada domain DuckMail yang tersedia."}), 503
        chosen_domain = req_domain if (req_domain and req_domain in avail) else avail[0]
        username = raw_username or tempik_unique_local_part_for_domain(chosen_domain)
        created_email = f"{username}@{chosen_domain}"
        if get_temp_email_by_address(created_email):
            return jsonify({"success": False, "error": "Alamat email tersebut sudah terdaftar."}), 409
        auto_pw = secrets.token_urlsafe(12)
        acc_res = duckmail_create_account(created_email, auto_pw)
        if not acc_res or not acc_res.get("id"):
            return jsonify({"success": False, "error": (acc_res or {}).get("error") or "Gagal membuat akun DuckMail."}), 502
        tok_res = duckmail_get_token(created_email, auto_pw)
        if not add_temp_email(
            created_email,
            provider="duckmail",
            duckmail_token=(tok_res or {}).get("token"),
            duckmail_account_id=acc_res.get("id"),
            duckmail_password=auto_pw,
        ):
            return jsonify({"success": False, "error": "Gagal menyimpan alamat DuckMail."}), 500

    else:  # gptmail
        username = raw_username or tempik_random_local_part()
        created_email = str(generate_temp_email(username, req_domain or None) or "").strip().lower()
        if not created_email:
            return jsonify({"success": False, "error": "Gagal membuat alamat GPTMail."}), 502
        chosen_domain = created_email.split("@", 1)[1] if "@" in created_email else ""
        if not _key_allows_domain(key_row, chosen_domain):
            return jsonify({"success": False, "error": f"Domain '{chosen_domain}' tidak diizinkan."}), 403
        if not add_temp_email(created_email, provider="gptmail"):
            return jsonify({"success": False, "error": "Alamat email tersebut sudah terdaftar."}), 409

    # Bind ownership to this API Key + apply custom TTL
    db.execute(
        "UPDATE temp_emails SET created_by_api_key_id = ? WHERE LOWER(email) = LOWER(?)",
        (key_id, created_email),
    )
    db.execute(
        "INSERT INTO temp_mail_api_create_log (api_key_id, email_address, provider, client_ip, created_at) VALUES (?, ?, ?, ?, ?)",
        (key_id, created_email, provider, request._brm_client_ip[:64], int(time.time())),
    )
    db.execute(
        "UPDATE temp_mail_api_keys SET created_count = created_count + 1 WHERE id = ?",
        (key_id,),
    )
    db.commit()

    if provider == "cloudflare":
        apply_temp_email_custom_ttl(
            emails=[created_email],
            duration_minutes=ttl_minutes,
            never_expires=never_expires,
            only_extend=False,
        )

    temp_row = get_temp_email_by_address(created_email) or {"email": created_email, "provider": provider}
    ttl_meta = _compute_cf_ttl_meta(temp_row) if provider == "cloudflare" else {
        "never_expires": False,
        "expires_at": None,
        "remaining_seconds": None,
    }

    resp_payload: Dict[str, Any] = {
        "success": True,
        "email": created_email,
        "provider": provider,
        "domain": chosen_domain or (created_email.split("@", 1)[1] if "@" in created_email else ""),
        "never_expires": ttl_meta["never_expires"],
        "expires_at": _epoch_or_str_to_iso(0, ttl_meta["expires_at"]) if ttl_meta.get("expires_at") else None,
        "remaining_seconds": ttl_meta.get("remaining_seconds"),
    }

    # Optional 1-step guest share link generation
    if bool(data.get("create_share_link")) and temp_row.get("id"):
        access_code, code_err = normalize_email_share_access_code(data.get("share_access_code"))
        if code_err:
            return jsonify({"success": False, "error": code_err}), 400
        max_cnt, cnt_err = normalize_email_share_max_email_count(data.get("share_max_email_count"))
        if cnt_err:
            return jsonify({"success": False, "error": cnt_err}), 400
        _ensure_temp_email_custom_ttl_and_share_schema(db)
        tok = generate_email_share_token()
        sh_exp = None if never_expires else utc_timestamp(ttl_minutes or 1440)
        cur_s = db.execute(
            """
            INSERT INTO temp_email_share_links (
                temp_email_id, email_address, token_hash, token_encrypted,
                expires_at, never_expires, max_email_count, access_code_hash, allow_actions
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
            """,
            (
                int(temp_row["id"]),
                created_email,
                hash_email_share_token(tok),
                encrypt_data(tok),
                sh_exp,
                1 if never_expires else 0,
                max_cnt,
                hash_password(access_code) if access_code else None,
            ),
        )
        db.commit()
        sh_row = _get_temp_share_row_by_id(int(cur_s.lastrowid))
        resp_payload["share"] = _serialize_temp_share_row(sh_row)

    return jsonify(resp_payload), 201


@app.route("/api/v1/tempmail/emails", methods=["GET"])
@csrf_exempt
@_tempmail_api_auth(require_write=False)
def api_v1_tempmail_list_emails():
    key_row = request._brm_api_key
    all_items = load_temp_emails()
    visible = []
    for item in all_items:
        if not _key_can_access_mailbox(key_row, item):
            continue
        prov = item.get("provider", "gptmail")
        visible.append({
            "id": item.get("id"),
            "email": item.get("email"),
            "provider": prov,
            "created_at": _epoch_or_str_to_iso(0, item.get("created_at")),
            "never_expires": bool(item.get("never_expires")) if prov == "cloudflare" else False,
            "expires_at": _epoch_or_str_to_iso(0, item.get("effective_expires_at")) if item.get("effective_expires_at") else None,
            "remaining_seconds": item.get("remaining_seconds") if prov == "cloudflare" else None,
        })
    return jsonify({
        "success": True,
        "count": len(visible),
        "emails": visible,
    })


@app.route("/api/v1/tempmail/emails/<path:email_addr>/messages", methods=["GET"])
@csrf_exempt
@_tempmail_api_auth(require_write=False)
def api_v1_tempmail_get_messages(email_addr):
    key_row = request._brm_api_key
    norm_addr = str(email_addr or "").strip().lower()
    try:
        purge_expired_cloudflare_tempmails(run_remote_d1=False)
    except Exception:
        pass

    temp_row = get_temp_email_by_address(norm_addr)
    if not _key_can_access_mailbox(key_row, temp_row):
        return jsonify({
            "success": False,
            "code": "MAILBOX_NOT_FOUND",
            "error": "Alamat Temp Mail tidak ditemukan atau bukan milik Kunci API ini.",
        }), 404

    if not _key_allows_provider(key_row, temp_row.get("provider", "")):
        return jsonify({
            "success": False,
            "code": "PROVIDER_FORBIDDEN",
            "error": "Provider pada alamat ini tidak diizinkan untuk Kunci API ini.",
        }), 403

    sender_filter = str(request.args.get("sender") or "").strip().lower()
    subject_filter = str(request.args.get("subject") or "").strip().lower()
    otp_only = str(request.args.get("otp_only") or "").strip().lower() in {"1", "true", "yes"}
    include_body = str(request.args.get("include_body") or "").strip().lower() in {"1", "true", "yes"}
    limit = parse_non_negative_int(request.args.get("limit", 20), 20, 50) or 20

    raw_items, method_label, _ = _fetch_unified_temp_messages_for_share(temp_row)
    messages: List[Dict[str, Any]] = []
    latest_otp: Optional[str] = None

    for item in raw_items:
        row = item.get("_row") or {}
        from_val = str(item.get("from") or "")
        subj_val = str(item.get("subject") or "")
        text_val = str(row.get("content") or "")
        html_val = str(row.get("html_content") or "")
        otp = _extract_otp_from_text(subj_val, text_val, html_val)

        if sender_filter and sender_filter not in from_val.lower():
            continue
        if subject_filter and subject_filter not in subj_val.lower():
            continue
        if otp_only and not otp:
            continue

        if latest_otp is None and otp:
            latest_otp = otp

        att_resolver = globals().get("_resolve_temp_message_attachments")
        has_att_helper = globals().get("_temp_row_has_attachments")
        entry: Dict[str, Any] = {
            "id": item.get("id"),
            "from": from_val,
            "to": norm_addr,
            "subject": subj_val,
            "preview": item.get("body_preview") or "",
            "otp_code": otp,
            "has_html": bool(row.get("has_html") or html_val),
            "has_attachments": bool(item.get("has_attachments")) or (callable(has_att_helper) and has_att_helper(row)),
            "date": item.get("date"),
            "timestamp": int(row.get("timestamp") or 0),
        }
        if include_body:
            entry["text"] = text_val
            entry["html"] = html_val
        messages.append(entry)
        if len(messages) >= limit:
            break

    return jsonify({
        "success": True,
        "email": norm_addr,
        "provider": temp_row.get("provider"),
        "method": method_label,
        "count": len(messages),
        "latest_otp": latest_otp,
        "messages": messages,
    })


@app.route("/api/v1/tempmail/emails/<path:email_addr>/messages/<path:message_id>", methods=["GET"])
@csrf_exempt
@_tempmail_api_auth(require_write=False)
def api_v1_tempmail_get_message_detail(email_addr, message_id):
    key_row = request._brm_api_key
    norm_addr = str(email_addr or "").strip().lower()
    temp_row = get_temp_email_by_address(norm_addr)
    if not _key_can_access_mailbox(key_row, temp_row):
        return jsonify({
            "success": False,
            "code": "MAILBOX_NOT_FOUND",
            "error": "Alamat Temp Mail tidak ditemukan atau bukan milik Kunci API ini.",
        }), 404

    provider = temp_row.get("provider", "gptmail")
    msg = get_temp_email_message_by_id(message_id)
    if not msg or str(msg.get("email_address") or "").strip().lower() != norm_addr:
        _fetch_unified_temp_messages_for_share(temp_row)
        msg = get_temp_email_message_by_id(message_id)

    if not msg or str(msg.get("email_address") or "").strip().lower() != norm_addr:
        return jsonify({"success": False, "code": "MESSAGE_NOT_FOUND", "error": "Pesan tidak ditemukan."}), 404

    # Backfill full HTML for DuckMail / GPTMail if needed
    if provider == "duckmail" and not (msg.get("has_html") and msg.get("html_content")):
        tok = get_duckmail_token_for_email(norm_addr)
        if tok:
            det = duckmail_get_message_detail(tok, message_id)
            if det:
                fi = det.get("from", {})
                fa = fi.get("address", "") if isinstance(fi, dict) else str(fi)
                hc = det.get("html", [""])[0] if isinstance(det.get("html"), list) else (det.get("html", "") or "")
                tc = det.get("text", "")
                save_temp_email_messages(norm_addr, [{
                    "id": det.get("id", message_id),
                    "from_address": fa,
                    "subject": det.get("subject", "Tanpa Subjek"),
                    "content": tc,
                    "html_content": hc,
                    "has_html": bool(hc),
                    "timestamp": int(datetime.fromisoformat(det["createdAt"].replace("Z", "+00:00")).timestamp()) if det.get("createdAt") else 0,
                }])
                msg = get_temp_email_message_by_id(message_id) or msg
    elif provider == "gptmail" and not (not msg.get("has_html") or msg.get("html_content")):
        api_msg = get_temp_email_detail_from_api(message_id, norm_addr)
        if api_msg:
            update_temp_email_html_content(message_id, api_msg.get("html_content", ""))
            msg = get_temp_email_message_by_id(message_id) or msg

    text_val = str(msg.get("content") or "")
    html_val = str(msg.get("html_content") or "")
    subj_val = str(msg.get("subject") or "Tanpa Subjek")
    otp = _extract_otp_from_text(subj_val, text_val, html_val)
    att_resolver = globals().get("_resolve_temp_message_attachments")
    atts = att_resolver(norm_addr, str(msg.get("message_id") or message_id), include_bytes=False) if callable(att_resolver) else []

    return jsonify({
        "success": True,
        "message": {
            "id": str(msg.get("message_id") or message_id),
            "from": msg.get("from_address") or "Tidak diketahui",
            "to": norm_addr,
            "subject": subj_val,
            "text": text_val,
            "html": html_val,
            "body_type": "html" if html_val else "text",
            "otp_code": otp,
            "has_attachments": len(atts) > 0,
            "attachments": atts,
            "date": _epoch_or_str_to_iso(msg.get("timestamp"), msg.get("created_at")),
            "timestamp": int(msg.get("timestamp") or 0),
        },
    })


@app.route("/api/v1/tempmail/emails/<path:email_addr>/wait", methods=["GET"])
@csrf_exempt
@_tempmail_api_auth(require_write=False)
def api_v1_tempmail_wait_for_message(email_addr):
    """Long-polling endpoint for bots & AI agents: waits until a matching email / OTP arrives."""
    key_row = request._brm_api_key
    norm_addr = str(email_addr or "").strip().lower()
    temp_row = get_temp_email_by_address(norm_addr)
    if not _key_can_access_mailbox(key_row, temp_row):
        return jsonify({
            "success": False,
            "code": "MAILBOX_NOT_FOUND",
            "error": "Alamat Temp Mail tidak ditemukan atau bukan milik Kunci API ini.",
        }), 404

    provider = str(temp_row.get("provider") or "gptmail").lower()
    if not _key_allows_provider(key_row, provider):
        return jsonify({
            "success": False,
            "code": "PROVIDER_FORBIDDEN",
            "error": "Provider pada alamat ini tidak diizinkan untuk Kunci API ini.",
        }), 403

    try:
        timeout_sec = max(1, min(30, int(request.args.get("timeout", 20))))
    except (TypeError, ValueError):
        timeout_sec = 20

    try:
        interval_sec = max(3, min(15, int(request.args.get("interval", 4))))
    except (TypeError, ValueError):
        interval_sec = 4
    if provider == "tempmail_org":
        interval_sec = max(20, interval_sec)

    sender_filter = str(request.args.get("sender") or "").strip().lower()
    subject_filter = str(request.args.get("subject") or "").strip().lower()
    since_id = str(request.args.get("since_id") or "").strip()
    otp_only = str(request.args.get("otp_only") or "").strip().lower() in {"1", "true", "yes"}

    start_mono = time.monotonic()
    deadline = start_mono + float(timeout_sec)

    while True:
        raw_items, method_label, _ = _fetch_unified_temp_messages_for_share(temp_row)
        matched_entries: List[Dict[str, Any]] = []
        latest_otp: Optional[str] = None

        for item in raw_items:
            mid = str(item.get("id") or "")
            if since_id and mid == since_id:
                break
            row = item.get("_row") or {}
            from_val = str(item.get("from") or "")
            subj_val = str(item.get("subject") or "")
            text_val = str(row.get("content") or "")
            html_val = str(row.get("html_content") or "")
            otp = _extract_otp_from_text(subj_val, text_val, html_val)

            if sender_filter and sender_filter not in from_val.lower():
                continue
            if subject_filter and subject_filter not in subj_val.lower():
                continue
            if otp_only and not otp:
                continue

            # Backfill HTML/text on newest match if needed for DuckMail / GPTMail
            if not matched_entries and mid:
                if provider == "duckmail" and not (row.get("has_html") and html_val):
                    tok = get_duckmail_token_for_email(norm_addr)
                    if tok:
                        det = duckmail_get_message_detail(tok, mid)
                        if det:
                            fi = det.get("from", {})
                            fa = fi.get("address", "") if isinstance(fi, dict) else str(fi)
                            hc = det.get("html", [""])[0] if isinstance(det.get("html"), list) else (det.get("html", "") or "")
                            tc = det.get("text", "")
                            save_temp_email_messages(norm_addr, [{
                                "id": det.get("id", mid),
                                "from_address": fa,
                                "subject": det.get("subject", "Tanpa Subjek"),
                                "content": tc,
                                "html_content": hc,
                                "has_html": bool(hc),
                                "timestamp": int(datetime.fromisoformat(det["createdAt"].replace("Z", "+00:00")).timestamp()) if det.get("createdAt") else 0,
                            }])
                            text_val = tc or text_val
                            html_val = hc or html_val
                            otp = otp or _extract_otp_from_text(subj_val, text_val, html_val)
                elif provider == "gptmail" and not (not row.get("has_html") or html_val):
                    api_msg = get_temp_email_detail_from_api(mid, norm_addr)
                    if api_msg:
                        hc = api_msg.get("html_content", "")
                        update_temp_email_html_content(mid, hc)
                        html_val = hc or html_val
                        otp = otp or _extract_otp_from_text(subj_val, text_val, html_val)

            if latest_otp is None and otp:
                latest_otp = otp

            matched_entries.append({
                "id": mid,
                "from": from_val,
                "to": norm_addr,
                "subject": subj_val,
                "text": text_val,
                "html": html_val,
                "otp_code": otp,
                "date": item.get("date"),
                "timestamp": int(row.get("timestamp") or 0),
            })

        if matched_entries:
            waited = round(time.monotonic() - start_mono, 2)
            return jsonify({
                "success": True,
                "found": True,
                "waited_seconds": waited,
                "email": norm_addr,
                "provider": provider,
                "method": method_label,
                "latest_otp": latest_otp,
                "count": len(matched_entries),
                "message": matched_entries[0],
                "messages": matched_entries[:10],
            })

        remaining = deadline - time.monotonic()
        if remaining <= 0.25:
            break
        time.sleep(min(float(interval_sec), remaining))

    return jsonify({
        "success": True,
        "found": False,
        "waited_seconds": round(time.monotonic() - start_mono, 2),
        "email": norm_addr,
        "provider": provider,
        "latest_otp": None,
        "count": 0,
        "message": None,
        "messages": [],
    })


@app.route("/api/v1/tempmail/emails/<path:email_addr>", methods=["DELETE"])
@csrf_exempt
@_tempmail_api_auth(require_write=True)
def api_v1_tempmail_delete_email(email_addr):
    key_row = request._brm_api_key
    norm_addr = str(email_addr or "").strip().lower()
    temp_row = get_temp_email_by_address(norm_addr)
    if not _key_can_access_mailbox(key_row, temp_row):
        return jsonify({
            "success": False,
            "code": "MAILBOX_NOT_FOUND",
            "error": "Alamat Temp Mail tidak ditemukan atau bukan milik Kunci API ini.",
        }), 404

    cleanup_fn = globals().get("cleanup_temp_email_provider_resource")
    if callable(cleanup_fn):
        try:
            cleanup_fn(temp_row)
        except Exception:
            pass

    db = get_db()
    row_id = temp_row.get("id")
    if row_id is not None:
        try:
            db.execute("DELETE FROM temp_email_tags WHERE temp_email_id = ?", (row_id,))
        except Exception:
            pass
        try:
            db.execute("DELETE FROM temp_email_share_links WHERE temp_email_id = ?", (row_id,))
        except Exception:
            pass
    delete_temp_email(temp_row["email"])
    return jsonify({"success": True, "deleted": temp_row["email"]})


# ==============================================================================
# Admin Dashboard Management Endpoints (/api/tempmail-api/keys, @login_required)
# ==============================================================================

def _serialize_api_key_admin_row(row: Any, db) -> Dict[str, Any]:
    d = dict(row)
    kid = int(d["id"])
    exp_dt = _parse_utc_dt(d.get("expires_at"))
    now_dt = datetime.now(timezone.utc)
    if d.get("revoked_at"):
        status = "revoked"
    elif exp_dt is not None and exp_dt <= now_dt:
        status = "expired"
    else:
        status = "active"

    return {
        "id": kid,
        "name": d.get("name") or f"API Key #{kid}",
        "key_prefix": d.get("key_prefix") or "",
        "permission": d.get("permission") or "readwrite",
        "scope_mode": d.get("scope_mode") or "own_only",
        "allowed_providers": _parse_csv_set(d.get("allowed_providers")),
        "allowed_domains": d.get("allowed_domains") or "*",
        "max_ttl_minutes": int(d.get("max_ttl_minutes") if d.get("max_ttl_minutes") is not None else 1440),
        "rate_limit_read_per_min": int(d.get("rate_limit_read_per_min") or 30),
        "rate_limit_create_per_min": int(d.get("rate_limit_create_per_min") or 10),
        "daily_create_limit": int(d.get("daily_create_limit") or 100),
        "used_daily_creates": _get_daily_create_usage(db, kid),
        "created_count": int(d.get("created_count") or 0),
        "read_count": int(d.get("read_count") or 0),
        "last_used_at": d.get("last_used_at"),
        "last_used_ip": d.get("last_used_ip") or "",
        "expires_at": d.get("expires_at"),
        "revoked_at": d.get("revoked_at"),
        "created_at": d.get("created_at"),
        "status": status,
    }


@app.route("/api/tempmail-api/keys", methods=["GET"])
@login_required
def api_admin_list_tempmail_api_keys():
    db = get_db()
    _ensure_tempmail_api_schema(db)
    rows = db.execute("SELECT * FROM temp_mail_api_keys ORDER BY created_at DESC, id DESC").fetchall()
    cf_domains: List[str] = []
    for ch in list_cloudflare_channels(include_disabled=False):
        for dom in (ch.get("email_domains") or []):
            ds = str(dom or "").strip().lower()
            if ds and ds not in cf_domains:
                cf_domains.append(ds)
    return jsonify({
        "success": True,
        "keys": [_serialize_api_key_admin_row(r, db) for r in rows],
        "cloudflare_domains": cf_domains,
        "tempmail_org_configured": _is_tmorg_ready(),
    })


@app.route("/api/tempmail-api/keys", methods=["POST"])
@login_required
def api_admin_create_tempmail_api_key():
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        data = {}

    name = str(data.get("name") or "").strip()[:64]
    if not name:
        return jsonify({"success": False, "error": "Nama Kunci API wajib diisi."}), 400

    permission = str(data.get("permission") or "readwrite").strip().lower()
    if permission not in ("readwrite", "readonly"):
        return jsonify({"success": False, "error": "Izin harus 'readwrite' atau 'readonly'."}), 400

    scope_mode = str(data.get("scope_mode") or "own_only").strip().lower()
    if scope_mode not in ("own_only", "all_temp"):
        return jsonify({"success": False, "error": "Mode isolasi harus 'own_only' atau 'all_temp'."}), 400

    raw_provs = data.get("allowed_providers")
    if isinstance(raw_provs, list):
        provs = [str(p).strip().lower() for p in raw_provs if str(p).strip().lower() in VALID_API_PROVIDERS]
    else:
        provs = [p for p in _parse_csv_set(raw_provs) if p in VALID_API_PROVIDERS]
    if not provs:
        provs = list(DEFAULT_API_PROVIDERS)

    raw_doms = data.get("allowed_domains", "*")
    if isinstance(raw_doms, list):
        clean_doms = [str(d).strip().lower() for d in raw_doms if str(d).strip() and str(d).strip() != "*"]
        allowed_domains_str = ",".join(clean_doms) if clean_doms else "*"
    else:
        s_doms = str(raw_doms or "*").strip().lower()
        allowed_domains_str = "*" if (not s_doms or s_doms == "*") else ",".join([d.strip() for d in s_doms.split(",") if d.strip()])

    try:
        max_ttl = int(data.get("max_ttl_minutes", 1440))
        if max_ttl < 0 or max_ttl > 60 * 24 * 365 * 5:
            max_ttl = 1440
    except (TypeError, ValueError):
        max_ttl = 1440

    try:
        daily_cap = max(1, min(5000, int(data.get("daily_create_limit", 100))))
    except (TypeError, ValueError):
        daily_cap = 100

    try:
        read_rpm = max(5, min(600, int(data.get("rate_limit_read_per_min", 30))))
    except (TypeError, ValueError):
        read_rpm = 30

    try:
        create_rpm = max(1, min(120, int(data.get("rate_limit_create_per_min", 10))))
    except (TypeError, ValueError):
        create_rpm = 10

    expires_at_sql = None
    key_exp_days = data.get("key_expires_days")
    if key_exp_days not in (None, "", 0, "0", "never"):
        try:
            days_int = int(key_exp_days)
            if days_int > 0:
                expires_at_sql = _format_utc_sql(datetime.now(timezone.utc) + timedelta(days=days_int))
        except (TypeError, ValueError):
            pass

    raw_token = BRM_KEY_PREFIX_TAG + secrets.token_urlsafe(32)
    key_prefix = raw_token[:16]
    key_hash = _hash_brm_api_key(raw_token)

    db = get_db()
    _ensure_tempmail_api_schema(db)
    cur = db.execute(
        """
        INSERT INTO temp_mail_api_keys (
            name, key_prefix, key_hash, permission, scope_mode,
            allowed_providers, allowed_domains, max_ttl_minutes,
            rate_limit_read_per_min, rate_limit_create_per_min, daily_create_limit, expires_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            name,
            key_prefix,
            key_hash,
            permission,
            scope_mode,
            ",".join(provs),
            allowed_domains_str,
            max_ttl,
            read_rpm,
            create_rpm,
            daily_cap,
            expires_at_sql,
        ),
    )
    db.commit()
    created_row = db.execute("SELECT * FROM temp_mail_api_keys WHERE id = ?", (int(cur.lastrowid),)).fetchone()

    return jsonify({
        "success": True,
        "api_key": raw_token,  # Shown ONCE, never persisted in plaintext!
        "key": _serialize_api_key_admin_row(created_row, db),
    }), 201


@app.route("/api/tempmail-api/keys/<int:key_id>/revoke", methods=["POST"])
@login_required
def api_admin_revoke_tempmail_api_key(key_id):
    db = get_db()
    _ensure_tempmail_api_schema(db)
    row = db.execute("SELECT * FROM temp_mail_api_keys WHERE id = ?", (int(key_id),)).fetchone()
    if not row:
        return jsonify({"success": False, "error": "Kunci API tidak ditemukan."}), 404
    db.execute(
        "UPDATE temp_mail_api_keys SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP) WHERE id = ?",
        (int(key_id),),
    )
    db.commit()
    updated = db.execute("SELECT * FROM temp_mail_api_keys WHERE id = ?", (int(key_id),)).fetchone()
    return jsonify({"success": True, "key": _serialize_api_key_admin_row(updated, db)})


@app.route("/api/tempmail-api/keys/<int:key_id>", methods=["DELETE"])
@login_required
def api_admin_delete_tempmail_api_key(key_id):
    db = get_db()
    _ensure_tempmail_api_schema(db)
    row = db.execute("SELECT id FROM temp_mail_api_keys WHERE id = ?", (int(key_id),)).fetchone()
    if not row:
        return jsonify({"success": False, "error": "Kunci API tidak ditemukan."}), 404
    db.execute("DELETE FROM temp_mail_api_create_log WHERE api_key_id = ?", (int(key_id),))
    db.execute("DELETE FROM temp_mail_api_keys WHERE id = ?", (int(key_id),))
    db.commit()
    return jsonify({"success": True})
