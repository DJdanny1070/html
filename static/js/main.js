/**
 * Personal File Download Website – Frontend Logic
 * ------------------------------------------------
 * Fetches the file list from /api/files, renders cards,
 * and handles per-file downloads via /download/<filename>.
 */

// ── DOM refs ────────────────────────────────────────────────────────────────
const fileGrid    = document.getElementById("fileGrid");
const loadingWrap = document.getElementById("loadingWrap");
const emptyState  = document.getElementById("emptyState");
const alertBox    = document.getElementById("alertBox");
const alertMsg    = document.getElementById("alertMsg");
const fileCount   = document.getElementById("fileCount");
const refreshBtn  = document.getElementById("refreshBtn");

// ── Icon map: file extension → Font Awesome icon class ──────────────────────
const EXT_ICONS = {
  // Documents
  pdf:  "fa-solid fa-file-pdf",
  doc:  "fa-solid fa-file-word",   docx: "fa-solid fa-file-word",
  xls:  "fa-solid fa-file-excel",  xlsx: "fa-solid fa-file-excel",
  ppt:  "fa-solid fa-file-powerpoint", pptx: "fa-solid fa-file-powerpoint",
  txt:  "fa-solid fa-file-lines",  csv: "fa-solid fa-file-csv",
  // Archives
  zip:  "fa-solid fa-file-zipper", rar: "fa-solid fa-file-zipper",
  "7z": "fa-solid fa-file-zipper", gz: "fa-solid fa-file-zipper",
  tar:  "fa-solid fa-file-zipper",
  // Images
  jpg:  "fa-solid fa-file-image",  jpeg: "fa-solid fa-file-image",
  png:  "fa-solid fa-file-image",  gif: "fa-solid fa-file-image",
  bmp:  "fa-solid fa-file-image",  svg: "fa-solid fa-file-image",
  webp: "fa-solid fa-file-image",
  // Audio
  mp3:  "fa-solid fa-file-audio",  wav: "fa-solid fa-file-audio",
  ogg:  "fa-solid fa-file-audio",  flac: "fa-solid fa-file-audio",
  // Video
  mp4:  "fa-solid fa-file-video",  mkv: "fa-solid fa-file-video",
  avi:  "fa-solid fa-file-video",  mov: "fa-solid fa-file-video",
  // Code / data
  py:   "fa-brands fa-python",     js: "fa-brands fa-js",
  html: "fa-brands fa-html5",      css: "fa-brands fa-css3-alt",
  json: "fa-solid fa-file-code",   xml: "fa-solid fa-file-code",
  sql:  "fa-solid fa-database",
  // Executables / disk images
  exe:  "fa-solid fa-gears",       msi: "fa-solid fa-gears",
  iso:  "fa-solid fa-compact-disc",
};

function getIcon(ext) {
  return EXT_ICONS[ext.toLowerCase()] || "fa-solid fa-file";
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function showAlert(msg) {
  alertMsg.textContent = msg;
  alertBox.classList.remove("hidden");
}

function hideAlert() { alertBox.classList.add("hidden"); }

function setLoading(visible) {
  loadingWrap.style.display = visible ? "flex" : "none";
}

// ── Render a single file card ─────────────────────────────────────────────────

function buildCard(file) {
  const ext      = file.ext || "FILE";
  const iconCls  = getIcon(ext);
  const encodedName = encodeURIComponent(file.name);

  // Sanitise displayed strings
  const safeName = escapeHtml(file.name);
  const safeSize = escapeHtml(file.size);
  const safeExt  = escapeHtml(ext);

  const card = document.createElement("article");
  card.className = "file-card";
  card.dataset.ext = safeExt;

  card.innerHTML = `
    <div class="card-header">
      <div class="file-icon-wrap">
        <i class="${iconCls} file-icon" aria-hidden="true"></i>
      </div>
      <span class="ext-badge">${safeExt}</span>
    </div>

    <p class="file-name" title="${safeName}">${safeName}</p>

    <div class="card-meta">
      <span class="meta-item">
        <i class="fa-solid fa-weight-hanging" aria-hidden="true"></i>
        ${safeSize}
      </span>
      <span class="meta-item">
        <i class="fa-solid fa-tag" aria-hidden="true"></i>
        ${safeExt}
      </span>
    </div>

    <button
      class="btn btn-download"
      data-filename="${escapeAttr(file.name)}"
      aria-label="Download ${safeName}"
    >
      <i class="fa-solid fa-download" aria-hidden="true"></i>
      Download File
    </button>
  `;

  // Attach download handler
  card.querySelector(".btn-download").addEventListener("click", handleDownload);

  return card;
}

// ── Download handler ──────────────────────────────────────────────────────────

async function handleDownload(evt) {
  const btn      = evt.currentTarget;
  const filename = btn.dataset.filename;

  // Visual feedback
  btn.disabled = true;
  btn.classList.add("downloading");
  btn.innerHTML = `<i class="fa-solid fa-download" aria-hidden="true"></i> Downloading…`;

  try {
    const url      = `/download/${encodeURIComponent(filename)}`;
    const response = await fetch(url);

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || `Server returned ${response.status}`);
    }

    // Stream the blob and trigger a browser download
    const blob   = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const anchor  = document.createElement("a");
    anchor.href     = blobUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(blobUrl);

  } catch (err) {
    showAlert(`Download failed: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.classList.remove("downloading");
    btn.innerHTML = `<i class="fa-solid fa-download" aria-hidden="true"></i> Download File`;
  }
}

// ── Load & render file list ───────────────────────────────────────────────────

async function loadFiles() {
  hideAlert();
  setLoading(true);
  emptyState.classList.add("hidden");
  fileGrid.innerHTML = "";
  fileCount.textContent = "Loading files…";

  // Spin the refresh icon
  const icon = refreshBtn.querySelector("i");
  icon.classList.add("fa-spin");
  refreshBtn.disabled = true;

  try {
    const res  = await fetch("/api/files");
    const data = await res.json();

    if (!res.ok || data.status !== "ok") {
      throw new Error(data.message || "Failed to fetch file list.");
    }

    const files = data.files || [];

    if (files.length === 0) {
      emptyState.classList.remove("hidden");
      fileCount.textContent = "No files found.";
    } else {
      const fragment = document.createDocumentFragment();
      files.forEach(f => fragment.appendChild(buildCard(f)));
      fileGrid.appendChild(fragment);
      fileCount.textContent =
        `${files.length} file${files.length !== 1 ? "s" : ""} available`;
    }

  } catch (err) {
    showAlert(`Error loading files: ${err.message}`);
    fileCount.textContent = "Could not load files.";
  } finally {
    setLoading(false);
    icon.classList.remove("fa-spin");
    refreshBtn.disabled = false;
  }
}

// ── Security helpers ──────────────────────────────────────────────────────────

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(str) {
  return String(str).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// ── Wire up refresh button ────────────────────────────────────────────────────
refreshBtn.addEventListener("click", loadFiles);

// ── Initial load ──────────────────────────────────────────────────────────────
loadFiles();
