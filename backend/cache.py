"""Browser caching for assets served by Flask."""
from hashlib import sha256
from pathlib import Path

from flask import request, send_from_directory, session
from werkzeug.utils import safe_join


def register_cache_policy(app):
    def asset_digest(filename):
        path = safe_join(app.static_folder, filename)
        if path is None:
            return None
        try:
            return sha256(Path(path).read_bytes()).hexdigest()
        except (FileNotFoundError, IsADirectoryError):
            return None

    @app.url_defaults
    def version_static_url(endpoint, values):
        if endpoint == "static" and "filename" in values:
            digest = asset_digest(values["filename"])
            if digest:
                values["asset_version"] = digest

    def serve_static(filename):
        digest = asset_digest(filename)
        response = send_from_directory(
            app.static_folder, filename, conditional=True, etag=digest, max_age=0,
            mimetype="font/woff2" if filename.lower().endswith(".woff2") else None,
        )
        if digest and request.args.get("asset_version") == digest:
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        else:
            response.headers["Cache-Control"] = "public, no-cache"
        return response

    app.view_functions["static"] = serve_static

    @app.after_request
    def cache_html(response):
        if request.endpoint == "booking_page" or request.method not in ("GET", "HEAD"):
            response.headers["Cache-Control"] = "private, no-store"
        elif response.mimetype == "text/html":
            if session or response.headers.get("Set-Cookie") or request.headers.get("Authorization"):
                response.headers["Cache-Control"] = "private, no-store"
            else:
                response.headers["Cache-Control"] = "no-cache"
        return response
