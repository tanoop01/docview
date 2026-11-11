import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const viewerPublicDir = path.join(rootDir, 'apps', 'viewer', 'public');
const flutterAssetsDir = path.join(rootDir, 'packages', 'flutter-sdk', 'assets', 'viewer');

console.log('[DocView] Bundling embedded viewer assets for Flutter SDK...');

if (!fs.existsSync(flutterAssetsDir)) {
  fs.mkdirSync(flutterAssetsDir, { recursive: true });
}

// Minimal, standalone, zero-network embedded HTML shell containing PDF.js & Bridge
const embeddedHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=3.0, user-scalable=yes">
  <title>DocView Embedded Reader</title>
  <style>
    :root {
      --bg: #1e1e1e;
      --card-bg: #2d2d2d;
      --text: #f3f4f6;
      --accent: #3b82f6;
    }
    .light {
      --bg: #f3f4f6;
      --card-bg: #ffffff;
      --text: #1f2937;
      --accent: #2563eb;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background-color: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      overflow-x: hidden;
      overflow-y: auto;
      user-select: none;
      -webkit-user-select: none;
    }
    #toolbar {
      position: sticky;
      top: 0;
      z-index: 50;
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 48px;
      padding: 0 12px;
      background: var(--card-bg);
      border-bottom: 1px solid rgba(120,120,120,0.2);
      font-size: 13px;
    }
    .btn {
      background: rgba(120,120,120,0.15);
      border: none;
      color: var(--text);
      padding: 6px 10px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 12px;
    }
    .btn:disabled { opacity: 0.3; }
    #container {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 16px 8px;
      gap: 16px;
      min-height: calc(100vh - 48px);
    }
    .page-container {
      position: relative;
      background: #ffffff;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      max-width: 100%;
    }
    canvas {
      display: block;
      width: 100%;
      height: auto;
    }
    #loading {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      position: fixed;
      inset: 0;
      background: var(--bg);
      z-index: 100;
    }
    .spinner {
      width: 32px;
      height: 32px;
      border: 3px solid rgba(120,120,120,0.3);
      border-top-color: var(--accent);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
</head>
<body class="dark">
  <div id="loading">
    <div class="spinner"></div>
    <p style="margin-top: 12px; font-size: 13px; color: #9ca3af;">Loading document...</p>
  </div>

  <header id="toolbar">
    <span id="doc-title" style="max-width: 35%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">DocView</span>
    <div style="display: flex; align-items: center; gap: 8px;">
      <button class="btn" id="prev-btn" onclick="goToPage(currentPage - 1)">◀</button>
      <span><span id="page-num">1</span> / <span id="page-count">1</span></span>
      <button class="btn" id="next-btn" onclick="goToPage(currentPage + 1)">▶</button>
    </div>
    <div style="display: flex; align-items: center; gap: 6px;">
      <button class="btn" onclick="setZoom(zoom - 0.2)">−</button>
      <span id="zoom-text" style="font-size: 11px;">100%</span>
      <button class="btn" onclick="setZoom(zoom + 0.2)">+</button>
    </div>
  </header>

  <main id="container"></main>

  <script>
    let pdfDoc = null;
    let currentPage = 1;
    let totalPages = 1;
    let zoom = 1.0;
    let isContinuous = true;

    // Configure PDF.js worker
    if (window.pdfjsLib) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }

    function postToFlutter(type, payload) {
      const msg = JSON.stringify({ type, payload, timestamp: Date.now() });
      if (window.DocViewChannel && window.DocViewChannel.postMessage) {
        window.DocViewChannel.postMessage(msg);
      }
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type, payload }, '*');
      }
    }

    async function loadPdf(source) {
      document.getElementById('loading').style.display = 'flex';
      try {
        let loadingTask;
        if (source.data) {
          const raw = atob(source.data);
          const uint8 = new Uint8Array(raw.length);
          for (let i = 0; i < raw.length; i++) uint8[i] = raw.charCodeAt(i);
          loadingTask = pdfjsLib.getDocument({ data: uint8 });
        } else if (source.url) {
          loadingTask = pdfjsLib.getDocument({ url: source.url });
        } else {
          throw new Error('No valid document URL or byte data');
        }

        pdfDoc = await loadingTask.promise;
        totalPages = pdfDoc.numPages;
        document.getElementById('page-count').innerText = totalPages;
        document.getElementById('doc-title').innerText = source.filename || 'Document';

        document.getElementById('loading').style.display = 'none';
        postToFlutter('DOCUMENT_LOADED', { totalPages, filename: source.filename });
        renderPages();
      } catch (err) {
        document.getElementById('loading').style.display = 'none';
        postToFlutter('DOCUMENT_ERROR', { code: 'LOAD_ERROR', message: err.message });
      }
    }

    async function renderPages() {
      const container = document.getElementById('container');
      container.innerHTML = '';

      for (let i = 1; i <= totalPages; i++) {
        const page = await pdfDoc.getPage(i);
        const viewport = page.getViewport({ scale: zoom * (window.devicePixelRatio || 1) });

        const pageDiv = document.createElement('div');
        pageDiv.className = 'page-container';
        pageDiv.id = 'page-' + i;

        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = (viewport.width / (window.devicePixelRatio || 1)) + 'px';

        const ctx = canvas.getContext('2d');
        await page.render({ canvasContext: ctx, viewport }).promise;

        pageDiv.appendChild(canvas);
        container.appendChild(pageDiv);
      }
      updatePaginationControls();
    }

    function goToPage(pageNum) {
      if (!pdfDoc || pageNum < 1 || pageNum > totalPages) return;
      currentPage = pageNum;
      const el = document.getElementById('page-' + pageNum);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
      document.getElementById('page-num').innerText = currentPage;
      postToFlutter('PAGE_CHANGED', { currentPage, totalPages });
      updatePaginationControls();
    }

    function setZoom(val) {
      zoom = Math.max(0.4, Math.min(val, 3.0));
      document.getElementById('zoom-text').innerText = Math.round(zoom * 100) + '%';
      if (pdfDoc) renderPages();
      postToFlutter('ZOOM_CHANGED', { zoom });
    }

    function updatePaginationControls() {
      document.getElementById('page-num').innerText = currentPage;
      document.getElementById('prev-btn').disabled = currentPage <= 1;
      document.getElementById('next-btn').disabled = currentPage >= totalPages;
    }

    // Inbound bridge entry point for Flutter WebView evaluateJavascript
    window.__docview_dispatchInbound__ = function(jsonStrOrObj) {
      const msg = typeof jsonStrOrObj === 'string' ? JSON.parse(jsonStrOrObj) : jsonStrOrObj;
      if (msg.type === 'OPEN_DOCUMENT' && msg.payload && msg.payload.source) {
        loadPdf(msg.payload.source);
      } else if (msg.type === 'GO_TO_PAGE') {
        goToPage(msg.payload.pageNumber);
      } else if (msg.type === 'SET_ZOOM') {
        setZoom(msg.payload.zoom);
      } else if (msg.type === 'SET_THEME') {
        document.body.className = msg.payload.theme;
      }
    };

    window.onload = function() {
      postToFlutter('VIEWER_READY', { version: '1.0.0' });
    };
  </script>
</body>
</html>`;

fs.writeFileSync(path.join(flutterAssetsDir, 'index.html'), embeddedHtml, 'utf8');
console.log('[DocView] Embedded viewer asset bundled to:', path.join(flutterAssetsDir, 'index.html'));
