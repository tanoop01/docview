# DocView

> **Universal, Reusable, Cross-Platform Document Viewing Infrastructure**

DocView is a production-ready, universal document viewing infrastructure engineered to decouple document rendering (PDFs, images, and Office documents) from host consumer applications. Integrate once using a unified SDK for **React / Next.js** and **Flutter (Android & iOS)** without repeatedly implementing PDF rendering, document navigation, zoom, search, and file streaming.

---

## 🌟 Core Architectural Principles

- **Zero Document Duplication**: DocView owns the viewing experience, not your documents. Documents remain securely in your S3, R2, Supabase, Firebase, or local device storage.
- **Offline & Memory-Efficient**: Local documents render offline in Flutter WebViews and browsers without uploading to servers or bloating memory with Base64 strings.
- **SSRF-Hardened Proxy**: Built-in protection against private network probing and cloud metadata leakage.
- **Two Distribution Modes**: Use the **Hosted Viewer** (`/view/:sessionId`) with iframe embedding, or the **Embedded Viewer** with bundled static assets.

---

## 📦 Monorepo Workspace Structure

```text
docview/
├── apps/
│   ├── viewer/               # Next.js 14+ standalone & hosted document viewer
│   ├── api/                  # Express + TypeScript REST API (session mgmt, SSRF proxy)
│   └── worker/               # Headless LibreOffice conversion worker (BullMQ + Docker)
├── packages/
│   ├── viewer-core/          # Shared rendering engine, PDF.js manager, text layers, search
│   ├── viewer-bridge/        # Bidirectional JSON protocol (Flutter <-> JS, React <-> Iframe)
│   ├── react-sdk/            # @docview/react SDK for Next.js & React developers
│   └── flutter-sdk/          # docview_flutter Dart package with bundled offline assets
├── examples/
│   ├── nextjs-demo/          # Sample Next.js app showcasing @docview/react
│   └── flutter_demo/         # Sample Flutter app showcasing docview_flutter
├── infrastructure/
│   └── docker-compose.yml    # Complete local multi-container development environment
└── docs/                     # Full technical manuals, security architecture, and API docs
```

---

## 🚀 Quick Start

### 1. Requirements
- Node.js `v20+` or `v22+`
- pnpm `v10+` or `v12+`
- Flutter `3.10+` (for mobile SDK)
- Docker & Docker Compose (optional for local multi-service container testing)

### 2. Setup
```bash
git clone https://github.com/docview/docview.git
cd docview
pnpm install
```

### 3. Build All Packages and Apps
```bash
pnpm build
```

### 4. Run Test Suites
```bash
# Test API (11 unit/integration tests with SSRF checks)
pnpm --filter @docview/api test

# Test Worker (LibreOffice converter tests)
pnpm --filter @docview/worker test

# Test Flutter SDK (models & HTTP Range streaming tests)
cd packages/flutter-sdk && flutter test
```

### 5. Start Local Development
```bash
# Start Viewer on http://localhost:3000
pnpm --filter @docview/viewer dev

# Start API on http://localhost:4000 (OpenAPI docs at http://localhost:4000/api/docs)
pnpm --filter @docview/api dev

# Start Next.js Demo on http://localhost:3001
pnpm --filter nextjs-demo dev
```

---

## 💻 Developer Integration Examples

### Next.js & React Integration (`@docview/react`)

```tsx
import { DocView } from '@docview/react';

export default function DocumentPage() {
  return (
    <div style={{ height: '100vh', width: '100vw' }}>
      <DocView
        source="https://storage.example.com/document.pdf"
        theme="dark"
        allowDownload={false}
        allowPrint={true}
        onPageChanged={(info) => console.log('Page:', info.currentPage)}
      />
    </div>
  );
}
```

### Flutter Integration (`docview_flutter`)

```dart
// Local file (renders offline without uploading to any server)
DocView(
  file: localFile,
  theme: DocViewTheme.dark,
  allowDownload: false,
)

// Remote cloud document
DocView(
  source: 'https://storage.example.com/handbook.pdf',
  theme: DocViewTheme.light,
  onPageChanged: (info) => print('Current page: ${info.currentPage}'),
)
```

---

## 🛡️ Security Features

- **SSRF Guard**: Strict DNS pre-resolution and CIDR blocking for loopback, RFC 1918, and cloud metadata (`169.254.169.254`).
- **Session Tokens**: Cryptographically random session IDs with automatic TTL eviction in MongoDB.
- **Sandboxed Conversion**: Headless LibreOffice runs under an unprivileged user inside Docker containers with execution timeouts and automated temporary file cleanup.

---

## 📖 Complete Documentation

- [System Architecture](docs/architecture.md)
- [REST API Reference & OpenAPI Docs](docs/api-reference.md)
- [React SDK Integration Guide](docs/react-integration.md)
- [Flutter SDK Integration Guide](docs/flutter-integration.md)
- [Security & Privacy Guide](docs/security.md)
- [Production Deployment Guide](docs/deployment.md)

---

## 📄 License
MIT
