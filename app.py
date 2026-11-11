"""
Personal File Download Website - Flask Backend
==============================================
Drop any files you want to share into the `shared_files/` folder,
then run this server. Visitors can list and download those files.
"""

import os
import mimetypes
from pathlib import Path

from flask import (
    Flask,
    abort,
    jsonify,
    render_template,
    send_from_directory,
    request,
)

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

# Folder whose contents are exposed for download.
# Edit this path if you want to serve files from a different location.
BASE_DIR = Path(__file__).resolve().parent
SHARED_FOLDER = BASE_DIR / "shared_files"

# Make sure the folder exists (creates it on first run if absent)
SHARED_FOLDER.mkdir(parents=True, exist_ok=True)

app = Flask(__name__)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

UNITS = ["B", "KB", "MB", "GB", "TB"]


def human_readable_size(num_bytes: int) -> str:
    """Convert a byte count to a human-readable string (e.g. '3.2 MB')."""
    size = float(num_bytes)
    for unit in UNITS[:-1]:
        if abs(size) < 1024.0:
            return f"{size:,.1f} {unit}"
        size /= 1024.0
    return f"{size:,.1f} {UNITS[-1]}"


def get_file_info(filepath: Path) -> dict:
    """Return a dict with display metadata for a single file."""
    stat = filepath.stat()
    mime, _ = mimetypes.guess_type(str(filepath))
    ext = filepath.suffix.lstrip(".").upper() or "FILE"
    return {
        "name": filepath.name,
        "size": human_readable_size(stat.st_size),
        "size_bytes": stat.st_size,
        "type": mime or "application/octet-stream",
        "ext": ext,
        "modified": stat.st_mtime,
    }


def safe_path(filename: str) -> Path:
    """
    Resolve *filename* inside SHARED_FOLDER and ensure the result stays
    within that folder (prevents path-traversal attacks).
    Raises ValueError if the resolved path escapes the shared folder.
    """
    target = (SHARED_FOLDER / filename).resolve()
    if not target.is_relative_to(SHARED_FOLDER.resolve()):
        raise ValueError("Path traversal detected")
    return target


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@app.route("/")
def index():
    """Serve the main HTML page."""
    return render_template("index.html")


@app.route("/api/files")
def list_files():
    """
    Return a JSON array of file metadata objects for every *file*
    (not subdirectory) directly inside SHARED_FOLDER.
    """
    try:
        entries = []
        for item in sorted(SHARED_FOLDER.iterdir(), key=lambda p: p.name.lower()):
            if item.is_file():
                entries.append(get_file_info(item))
        return jsonify({"status": "ok", "files": entries, "count": len(entries)})
    except Exception as exc:  # pylint: disable=broad-except
        app.logger.error("Error listing files: %s", exc)
        return jsonify({"status": "error", "message": str(exc)}), 500


@app.route("/download/<path:filename>")
def download_file(filename: str):
    """
    Securely send a single file from SHARED_FOLDER for download.
    Uses Flask's send_from_directory which prevents directory traversal.
    """
    # Extra safety: validate the filename ourselves before passing to Flask.
    try:
        target = safe_path(filename)
    except ValueError:
        abort(400, description="Invalid file path.")

    if not target.exists() or not target.is_file():
        abort(404, description=f"File '{filename}' not found.")

    return send_from_directory(
        directory=str(SHARED_FOLDER),
        path=filename,
        as_attachment=True,
    )


# ---------------------------------------------------------------------------
# Error handlers
# ---------------------------------------------------------------------------


@app.errorhandler(400)
def bad_request(e):
    if request.path.startswith("/api/"):
        return jsonify({"status": "error", "message": str(e)}), 400
    return render_template("error.html", code=400, message=str(e.description)), 400


@app.errorhandler(404)
def not_found(e):
    if request.path.startswith("/api/"):
        return jsonify({"status": "error", "message": str(e)}), 404
    return render_template("error.html", code=404, message=str(e.description)), 404


@app.errorhandler(500)
def server_error(e):
    if request.path.startswith("/api/"):
        return jsonify({"status": "error", "message": "Internal server error"}), 500
    return render_template("error.html", code=500, message="Internal server error"), 500


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    print("=" * 60)
    print("  Personal File Download Server")
    print(f"  Serving files from: {SHARED_FOLDER}")
    print("  Open http://localhost:5000  in your browser")
    print("=" * 60)
    app.run(host="0.0.0.0", port=5000, debug=False)
