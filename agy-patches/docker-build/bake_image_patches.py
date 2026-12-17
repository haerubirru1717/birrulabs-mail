#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Bake Birrulabs Mail backend segments, Anti-FOUC boot gate, PWA tags, and Bahasa Indonesia SSR into /app at docker build time."""

import hashlib
from pathlib import Path
import py_compile
import re
import shutil

# 1. Register segments 15 & 16 in /app/web_outlook_app.py
app_file = Path("/app/web_outlook_app.py")
app_orig = app_file.with_suffix(".py.orig")
if not app_orig.exists():
    shutil.copy2(app_file, app_orig)

app_content = app_file.read_text(encoding="utf-8")
if '"15_routes_tempmail_org.py"' not in app_content:
    target = '    "14_routes_refresh_strategy.py",\n)'
    if target not in app_content:
        raise RuntimeError("Target SEGMENT_FILES not found in web_outlook_app.py")
    app_content = app_content.replace(target, '    "14_routes_refresh_strategy.py",\n    "15_routes_tempmail_org.py",\n)', 1)

if '"16_routes_tempmail_api.py"' not in app_content:
    target = '    "15_routes_tempmail_org.py",\n)'
    if target not in app_content:
        raise RuntimeError("Target 15_routes_tempmail_org.py not found in web_outlook_app.py")
    app_content = app_content.replace(target, '    "15_routes_tempmail_org.py",\n    "16_routes_tempmail_api.py",\n)', 1)

app_file.write_text(app_content, encoding="utf-8")
print("[bake] Registered segments 15 & 16 in /app/web_outlook_app.py")

# 2. Patch HTML templates with Pre-Paint Anti-FOUC Gate, PWA tags, head i18n, and cache-busted CSS/JS
css_hash = hashlib.sha256(Path("/app/static/css/mobile-ui.css").read_bytes()).hexdigest()[:8]
js_hash = hashlib.sha256(Path("/app/static/js/mobile-ui.js").read_bytes()).hexdigest()[:8]
lang_hash = hashlib.sha256(Path("/app/static/js/lang-id.js").read_bytes()).hexdigest()[:8]

BOOT_INIT_TAG = (
    '    <script id="agy-boot-init">'
    '(function(){var d=document.documentElement;'
    'try{var t=localStorage.getItem("agy_ios_theme")||localStorage.getItem("theme")||"light";'
    't=t==="dark"?"dark":"light";d.setAttribute("data-agy-theme",t);d.setAttribute("data-theme",t);d.style.colorScheme=t;}catch(e){}'
    'setTimeout(function(){d.setAttribute("data-agy-ready","1");},1800);})();'
    '</script>'
)
BOOT_CLOAK_TAG = (
    '    <style id="agy-boot-cloak">'
    'html{background-color:#eaf0fa}'
    'html[data-agy-theme="dark"]{background-color:#070b14}'
    'html:not([data-agy-ready="1"]) body{opacity:0!important;visibility:hidden!important;pointer-events:none!important}'
    '</style>\n'
    '    <noscript><style>body{opacity:1!important;visibility:visible!important;pointer-events:auto!important}</style></noscript>'
)
FAVICON_TAG = '    <link rel="icon" href="/favicon.ico?v=birru1" type="image/svg+xml">'
PWA_HEAD_BLOCK = (
    '    <link rel="manifest" href="/manifest.webmanifest">\n'
    '    <link rel="apple-touch-icon" href="/apple-touch-icon.png">\n'
    '    <meta name="theme-color" content="#eaf0fa">\n'
    '    <meta name="mobile-web-app-capable" content="yes">\n'
    '    <meta name="apple-mobile-web-app-capable" content="yes">\n'
    '    <meta name="apple-mobile-web-app-status-bar-style" content="default">\n'
    '    <meta name="apple-mobile-web-app-title" content="Birrulabs Mail">'
)
CSS_TAG = f'    <link rel="stylesheet" href="/static/css/mobile-ui.css?v={css_hash}">'
LANG_TAG = f'    <script src="/static/js/lang-id.js?v={lang_hash}"></script>'
JS_TAG = f'    <script src="/static/js/mobile-ui.js?v={js_hash}"></script>'

TEMPLATES = [
    (Path("/app/templates/index.html"), "Birrulabs Mail"),
    (Path("/app/templates/login.html"), "Masuk · Birrulabs Mail"),
    (Path("/app/templates/email_share.html"), "Birrulabs Mail · Berbagi"),
]

for tpl, id_title in TEMPLATES:
    if not tpl.exists():
        raise FileNotFoundError(f"Template missing: {tpl}")
    orig = tpl.with_suffix(tpl.suffix + ".orig")
    if not orig.exists():
        shutil.copy2(tpl, orig)

    content = tpl.read_text(encoding="utf-8")
    content = re.sub(r'<html\s+lang="[^"]*"', '<html lang="id"', content, count=1)
    content = re.sub(r'<title>[^<]*</title>', f'<title>{id_title}</title>', content, count=1)

    content = re.sub(r'[ \t]*<script id="agy-boot-init">.*?</script>\r?\n?', '', content, flags=re.DOTALL)
    content = re.sub(r'[ \t]*<style id="agy-boot-cloak">.*?</style>\r?\n?', '', content, flags=re.DOTALL)
    content = re.sub(r'[ \t]*<noscript><style>body\{opacity:1!important;visibility:visible!important;pointer-events:auto!important\}</style></noscript>\r?\n?', '', content)
    vp_match = re.search(r'<meta[^>]*name="viewport"[^>]*>\r?\n?', content)
    boot_block = BOOT_INIT_TAG + "\n" + BOOT_CLOAK_TAG + "\n"
    if vp_match:
        insert_at = vp_match.end()
        content = content[:insert_at] + boot_block + content[insert_at:]

    if 'rel="icon"' not in content:
        h_idx = content.rfind("</head>")
        content = content[:h_idx] + FAVICON_TAG + "\n" + content[h_idx:]
    else:
        content = content.replace("{{ url_for('favicon') }}", "/favicon.ico?v=birru1")
        content = re.sub(r'href="/favicon\.ico(?:\?v=[^"]*)?"', 'href="/favicon.ico?v=birru1"', content)

    for pwa_pat in (
        r'[ \t]*<link rel="manifest" href="/manifest\.webmanifest">\r?\n?',
        r'[ \t]*<link rel="apple-touch-icon" href="/apple-touch-icon\.png">\r?\n?',
        r'[ \t]*<meta name="theme-color"[^>]*>\r?\n?',
        r'[ \t]*<meta name="mobile-web-app-capable"[^>]*>\r?\n?',
        r'[ \t]*<meta name="apple-mobile-web-app-[^"]*"[^>]*>\r?\n?',
    ):
        content = re.sub(pwa_pat, '', content)

    content = re.sub(r'[ \t]*<link[^>]*href="/static/css/mobile-ui\.css(?:\?v=[^"]*)?"[^>]*>\r?\n?', '', content)
    content = re.sub(r'[ \t]*<script[^>]*src="/static/js/lang-id\.js(?:\?v=[^"]*)?"[^>]*></script>\r?\n?', '', content)
    content = re.sub(r'[ \t]*<script[^>]*src="/static/js/mobile-ui\.js(?:\?v=[^"]*)?"[^>]*></script>\r?\n?', '', content)

    h_idx = content.rfind("</head>")
    content = content[:h_idx] + PWA_HEAD_BLOCK + "\n" + CSS_TAG + "\n" + LANG_TAG + "\n" + content[h_idx:]

    b_idx = content.rfind("</body>")
    content = content[:b_idx] + JS_TAG + "\n" + content[b_idx:]
    tpl.write_text(content, encoding="utf-8")
    print(f"[bake] Patched {tpl} (css={css_hash}, lang={lang_hash}, js={js_hash})")

layout_tpl = Path("/app/templates/partials/index/layout.html")
if layout_tpl.exists():
    lc = layout_tpl.read_text(encoding="utf-8").replace(
        '<span class="navbar-brand-title">Outlook 邮件</span>',
        '<span class="navbar-brand-title">Birrulabs Mail</span>',
    )
    layout_tpl.write_text(lc, encoding="utf-8")

share_tpl = Path("/app/templates/email_share.html")
if share_tpl.exists():
    sc = share_tpl.read_text(encoding="utf-8")
    alt_tag = '    <link rel="alternate" type="application/json" href="/share/email/{{ share_token }}?format=json">'
    if 'rel="alternate" type="application/json"' not in sc:
        h_idx = sc.rfind("</head>")
        sc = sc[:h_idx] + alt_tag + "\n" + sc[h_idx:]
    sc = re.sub(r'[ \t]*<a class="github-link" href="https://github\.com/assast/outlookEmail".*?</a>\r?\n?', '', sc, flags=re.DOTALL)
    sc = sc.replace('Outlook <span class="badge share-badge">共享链接</span>', 'Birrulabs Mail <span class="badge share-badge">Berbagi</span>')
    sc = sc.replace("{{ account_email or '分享链接' }}", "{{ account_email or 'Berbagi Email' }}")
    sc = sc.replace('>检查中<', '>Aktif<')
    sc = sc.replace('>文件夹<', '>Folder<')
    sc = sc.replace('>收件箱<', '>Kotak Masuk<')
    sc = sc.replace('>垃圾邮件<', '>Spam<')
    sc = sc.replace('placeholder="搜索主题、发件人或内容..."', 'placeholder="Cari subjek, pengirim, atau isi..."')
    sc = sc.replace('aria-label="搜索邮件"', 'aria-label="Cari email"')
    sc = sc.replace('aria-label="清空搜索"', 'aria-label="Hapus pencarian"')
    sc = sc.replace('>加载更多<', '>Muat lainnya<')
    sc = sc.replace('>返回邮件列表<', '>Kembali ke daftar<')
    sc = re.sub(
        r'<div class="detail-container" id="shareEmailDetail">.*?</main>',
        (
            '<div class="detail-container" id="shareEmailDetail">\n'
            '                    {% if agent_snapshot_html is defined and agent_snapshot_html %}\n'
            '                    {{ agent_snapshot_html | safe }}\n'
            '                    {% else %}\n'
            '                    <div class="empty-state">\n'
            '                        <div class="empty-icon-wrapper">\n'
            '                            <i data-lucide="mail-open" class="empty-icon"></i>\n'
            '                        </div>\n'
            '                        <h3>Pilih satu email</h3>\n'
            '                        <p>Ketuk email di daftar untuk membaca isi lengkap dan kode verifikasi.</p>\n'
            '                    </div>\n'
            '                    {% endif %}\n'
            '                </div>\n'
            '            </main>'
        ),
        sc,
        count=1,
        flags=re.DOTALL,
    )
    sc = re.sub(
        r'([ \t]*\{%\s*if share_status == \'access_code_required\'\s*%\}\r?\n)?[ \t]*<div class="overlay-screen" id="shareAccessCodeState"[^>]*>.*?</div>\s*</div>\s*(?=<script\b)',
        (
            "        {% if share_status == 'access_code_required' %}\n"
            '        <div class="overlay-screen" id="shareAccessCodeState">\n'
            '            <div class="error-card">\n'
            '                <div class="error-icon-wrapper">\n'
            '                    <i data-lucide="lock-keyhole" class="error-icon"></i>\n'
            '                </div>\n'
            '                <h2>Masukkan Kode Akses</h2>\n'
            '                <p>Tautan berbagi ini dilindungi kode akses. Masukkan kode dari pemilik email.</p>\n'
            '                <form class="share-access-form" id="shareAccessCodeForm">\n'
            '                    <label for="shareAccessCodeInput">Kode Akses</label>\n'
            '                    <input id="shareAccessCodeInput" type="text" minlength="4" maxlength="32" pattern="[A-Za-z0-9]{4,32}" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Masukkan kode akses" aria-describedby="shareAccessCodeError" required>\n'
            '                    <p id="shareAccessCodeError" role="alert" hidden></p>\n'
            '                    <button id="shareAccessCodeSubmit" type="submit">Buka Kotak Masuk</button>\n'
            '                </form>\n'
            '            </div>\n'
            '        </div>\n'
            "        {% endif %}\n\n"
            '        <!-- Invalid Link Screen Overlay -->\n'
            "        <div class=\"overlay-screen\" id=\"shareInvalidState\"{% if share_status in ('active', 'access_code_required') %} hidden{% endif %}>\n"
            '            <div class="error-card">\n'
            '                <div class="error-icon-wrapper">\n'
            '                    <i data-lucide="link-2-off" class="error-icon"></i>\n'
            '                </div>\n'
            "                <h2 id=\"shareInvalidTitle\">{% if share_status not in ('active', 'access_code_required') %}Tautan Berbagi Tidak Tersedia{% endif %}</h2>\n"
            "                <p id=\"shareInvalidDesc\">{% if share_status not in ('active', 'access_code_required') %}Tautan berbagi ini mungkin sudah kedaluwarsa, dicabut, atau alamat email sudah tidak aktif.{% endif %}</p>\n"
            '            </div>\n'
            '        </div>\n'
            '    </div>\n\n    '
        ),
        sc,
        count=1,
        flags=re.DOTALL,
    )
    share_tpl.write_text(sc, encoding="utf-8")
    print("[bake] Patched /app/templates/email_share.html (AI-agent & Bahasa Indonesia SSR)")

# 3. Compile-check all Python files at build time
py_compile.compile("/app/web_outlook_app.py", doraise=True)
for seg in sorted(Path("/app/outlook_web/segments").glob("*.py")):
    py_compile.compile(str(seg), doraise=True)
print("[bake] All Python segments compiled cleanly!")
