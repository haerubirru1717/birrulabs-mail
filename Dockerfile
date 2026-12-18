FROM ghcr.io/assast/outlookemail:v3.0.38

ENV TZ=Asia/Jakarta \
    APP_TIMEZONE=Asia/Jakarta \
    GUNICORN_THREADS=16 \
    SESSION_COOKIE_SECURE=true

COPY agy-patches/tempmail-org/15_routes_tempmail_org.py /app/outlook_web/segments/15_routes_tempmail_org.py
COPY agy-patches/tempmail-api/16_routes_tempmail_api.py /app/outlook_web/segments/16_routes_tempmail_api.py
COPY agy-patches/lang-id/lang-id.js /app/static/js/lang-id.js
COPY agy-patches/mobile-ui/mobile-ui.css /app/static/css/mobile-ui.css
COPY agy-patches/mobile-ui/mobile-ui.js /app/static/js/mobile-ui.js
COPY agy-patches/docker-build/bake_image_patches.py /tmp/bake_image_patches.py

RUN chmod 644 \
      /app/outlook_web/segments/15_routes_tempmail_org.py \
      /app/outlook_web/segments/16_routes_tempmail_api.py \
      /app/static/js/lang-id.js \
      /app/static/css/mobile-ui.css \
      /app/static/js/mobile-ui.js \
    && python3 /tmp/bake_image_patches.py \
    && rm -f /tmp/bake_image_patches.py

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:5000/api/health', timeout=4).read()" || exit 1
