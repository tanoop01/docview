# DocView — System Architecture Document
**Universal, Reusable, Cross-Platform Document Viewing Infrastructure**

---

## 1. Executive Summary & Vision

DocView is an enterprise-ready, cross-platform document viewing infrastructure engineered to decouple the complexity of document rendering (PDFs, images, and Office documents) from host consumer applications (Next.js, React, Flutter iOS/Android, and other web/mobile apps).

### Core Principle
> **"DocView owns the document-viewing experience, not the documents themselves."**

Documents remain in their origin storage (AWS S3, Cloudflare R2, Supabase, Firebase, or local device storage). DocView renders documents directly in-memory or via range-request streaming without mandatory server uploads or document duplication.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph HostApps["Consumer / Host Applications"]
        NextApp["Next.js / React Apps\n(@docview/react)"]
        FlutterApp["Flutter Mobile Apps\n(docview_flutter)"]
        ThirdParty["External Systems / Webhooks"]
    end

    subgraph DocViewInfra["DocView Infrastructure"]
        subgraph FrontendLayer["Viewer Layer (Next.js / Static Export)"]
            HostedViewer["Hosted Viewer Web App\n(docview.example.com)"]
            EmbeddedAssets["Bundled Static Viewer Assets\n(inside docview_flutter assets)"]
        end

        subgraph CorePackages["Shared Core Packages"]
            ViewerCore["@docview/viewer-core\n(PDF.js, Renderers, State, TextLayer)"]
            ViewerBridge["@docview/viewer-bridge\n(Message Protocol: PostMessage & JSChannel)"]
        end

        subgraph BackendLayer["Backend API & Storage Layer"]
            API["DocView API (Express + TS)\n(api.docview.example.com)"]
            MongoDB[("MongoDB\n(Sessions & Conversion Metadata)")]
            Redis[("Redis\n(BullMQ & Caching)")]
        end

        subgraph WorkerLayer["Conversion Worker"]
            Worker["Conversion Worker\n(Docker + LibreOffice Headless)"]
        end
    end

    subgraph StorageSources["Document Storage (Decoupled)"]
        LocalDevice["Local Device Storage\n(Android/iOS/Browser File)"]
        CloudStorage["Cloud Buckets (S3/R2/Supabase/Firebase)"]
        ExternalWeb["Authorized HTTPS Web URLs"]
    end

    NextApp -->|Hosted Iframe or Embedded React| HostedViewer
    FlutterApp -->|WebView Asset / Local HTTP| EmbeddedAssets
    HostedViewer --> ViewerCore
    EmbeddedAssets --> ViewerCore
    ViewerCore --> ViewerBridge
    
    HostedViewer -.->|Fetch Session / Fallback Proxy| API
    API --> MongoDB
    API --> Redis
    Redis --> Worker
    
    ViewerCore -->|Direct Range Requests| CloudStorage
    ViewerCore -->|Local Bridge / HTTP Range| LocalDevice
    API -->|Protected SSRF Fetch / Proxy| ExternalWeb
    Worker -->|Temporary Convert DOCX/PPTX/XLSX| CloudStorage
```

---

## 3. Monorepo Structure & Package Boundaries

The workspace is organized as a clean PNPM monorepo governed by Turborepo:

```text
docview/
├── apps/
│   ├── viewer/               # Next.js 14+ viewer application (deployed hosted or exported)
│   ├── api/                  # Express + TypeScript REST API (session mgmt, proxy, SSRF guard)
│   └── worker/               # Isolated LibreOffice container worker (DOC/PPT/XLS to PDF)
├── packages/
│   ├── viewer-core/          # Shared rendering logic, PDF.js manager, state machine, hooks
│   ├── viewer-bridge/        # Typesafe bidirectional protocol (Flutter <-> JS, React <-> Iframe)
│   ├── react-sdk/            # @docview/react library for React/Next.js developers
│   └── flutter-sdk/          # docview_flutter Dart package for Flutter iOS & Android
├── examples/
│   ├── nextjs-demo/          # Sample Next.js app showcasing hosted & embedded React SDK
│   └── flutter_demo/         # Sample Flutter app showcasing offline & remote viewing
├── infrastructure/
│   ├── docker/               # Dockerfiles for API, Worker, and Viewer
│   └── docker-compose.yml    # Full local multi-container development environment
└── docs/                     # Specifications, guides, API reference, and security manuals
```

---

## 4. Document Sourcing & Loading Modes

### A. Local Documents (Device Storage & In-Memory Blobs)
- **Web**: Supports browser `File` and `Blob` references directly without server uploads, utilizing `URL.createObjectURL` and typed `Uint8Array` chunks.
- **Flutter**: Supports local files via two pathways:
  1. *Small files (< 10 MB)*: In-memory ArrayBuffer transfer over the evaluated JavaScript Bridge.
  2. *Large files (≥ 10 MB)*: An embedded ephemeral Dart `HttpServer` bound to loopback `127.0.0.1` on a random high port, with strict HTTP Range request handling (`206 Partial Content`).

### B. Cloud Storage Documents
- Direct loading via Presigned URLs (S3, Cloudflare R2, Supabase Storage, Firebase Storage).
- Streaming byte ranges (`Range: bytes=start-end`) supported natively by PDF.js without intermediate storage copying.
- Expired URLs trigger a graceful `DOCUMENT_EXPIRED` event back to the host application to request a renewed signed URL.

### C. External & Proxied Documents
- When third-party CORS blocks direct browser access, the DocView API provides an optional SSRF-hardened Proxy endpoint:
  - Resolves DNS before fetching.
  - Denies private IPv4/IPv6 ranges (RFC 1918, RFC 4193, loopback, link-local, AWS metadata `169.254.169.254`).
  - Follows redirects only through strict re-validation of each redirect target.
  - Streams response with appropriate `Content-Type` and Range headers.

---

## 5. Bidirectional Bridge Protocol (`viewer-bridge`)

Communication between host applications and the viewer is mediated by a strict, JSON-schema validated message protocol:

### Direction: Host -> Viewer (`ViewerInboundMessage`)
| Type | Payload | Description |
|---|---|---|
| `OPEN_DOCUMENT` | `{ source, filename, config }` | Instructs the viewer to mount and render a document |
| `GO_TO_PAGE` | `{ pageNumber: number }` | Navigates the viewport to a designated page index |
| `SET_ZOOM` | `{ zoom: number \| "fit-width" \| "fit-page" }` | Updates zoom scale |
| `SET_THEME` | `{ theme: "light" \| "dark" \| "system" }` | Changes viewer chrome and reading appearance |
| `SEARCH_TEXT` | `{ query: string, direction?: "next" \| "prev" }` | Initiates or iterates full-text search |
| `TRIGGER_DOWNLOAD`| `{}` | Host requests the viewer to download the document |
| `TRIGGER_PRINT` | `{}` | Host requests document printing |

### Direction: Viewer -> Host (`ViewerOutboundMessage`)
| Type | Payload | Description |
|---|---|---|
| `VIEWER_READY` | `{ version: string }` | Dispatched when the bridge and canvas are mounted |
| `DOCUMENT_LOADED`| `{ totalPages: number, title?: string, fileSize?: number }` | Fired when document metadata & page 1 are ready |
| `PAGE_CHANGED` | `{ currentPage: number, totalPages: number }` | Dispatched during scroll or navigation |
| `ZOOM_CHANGED` | `{ zoom: number }` | Dispatched when user pinches or zooms |
| `SEARCH_RESULT` | `{ query: string, currentMatch: number, totalMatches: number }` | Dispatched on search query progress |
| `DOCUMENT_ERROR` | `{ code: string, message: string, details?: any }` | Fired upon load/parse/render failure |
| `FULLSCREEN_CHANGED`| `{ isFullscreen: boolean }` | Tracks viewport fullscreen status |

---

## 6. Security Architecture

1. **SSRF Guard**:
   - Outbound HTTP proxying in the API strictly blocks private CIDRs (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8`, `169.254.0.0/16`, `::1`, `fc00::/7`, `fe80::/10`).
   - Strict protocol enforcement (HTTP/HTTPS only).
2. **Session Tokens & TTL**:
   - Short-lived cryptographically random session IDs (`dv_sec_...`).
   - MongoDB TTL indexes automatically evict expired sessions.
   - Session tokens hold viewing permissions (`allowDownload`, `allowPrint`, domain origin locks).
3. **Sandbox Conversion Workers**:
   - LibreOffice runs in a low-privilege unprivileged container user with seccomp profile.
   - Resource limits enforced (CPU shares, RAM max 512MB per conversion process).
   - Temporary converted files deleted immediately after delivery or after max 15-minute TTL.
4. **Content Security Policy (CSP)**:
   - Restricts `frame-ancestors` to trusted domains configured per session/client.
   - Blocks script injection inside PDF rendering contexts.

---

## 7. Implementation Risks & Mitigations

| Risk | Impact | Architectural Mitigation |
|---|---|---|
| **PDF.js Worker Bundling in Flutter WebView** | WebViews loading `file://` or local HTTP may fail to load web workers across origins. | Pre-bundle the worker script inline or serve viewer assets from the embedded local loopback HTTP server with matching CORS headers. |
| **Large PDF Memory Bloat in Mobile WebViews** | Device OOM if hundreds of high-res pages are rendered concurrently. | Implement virtualized rendering via `IntersectionObserver` — only active viewport ± 1 page are kept rendered on HTML5 canvas; offscreen canvases are destroyed. |
| **SSRF in User-Supplied URLs** | Attackers probe internal infrastructure or cloud metadata. | Deep IP resolution validation before initiating HTTP requests + hook into Node.js `http.Agent` `lookup` to prevent DNS rebinding. |
| **LibreOffice Zombie Processes** | High server load from hung conversion tasks. | BullMQ job timeout (60s default) coupled with Linux `timeout -s KILL` container wrapper. |

---

## 8. Development Roadmap Overview

- [x] **Phase 0**: Architecture & Environment Planning (Completed)
- [ ] **Phase 1**: Standalone Core PDF Viewer (Next.js + PDF.js + Virtualization + UI)
- [ ] **Phase 2**: Hosted Viewer Web Application & Iframe Protocol
- [ ] **Phase 3**: Node.js Backend API, Session Management & SSRF Guard
- [ ] **Phase 4**: Flutter SDK (`docview_flutter`) with Offline Bundled Assets
- [ ] **Phase 5**: React SDK (`@docview/react`) with Hosted and Embedded modes
- [ ] **Phase 6**: Office Document Conversion Worker (LibreOffice + BullMQ)
- [ ] **Phase 7**: Advanced Features (Thumbnails, Outline, Annotations, Dark Mode)
- [ ] **Phase 8**: Production Hardening (E2E Tests, Memory Profiling, Security Scans)
- [ ] **Phase 9**: Production Deployment Config & Documentation Deliverables

