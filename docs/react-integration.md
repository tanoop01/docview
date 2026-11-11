# DocView React SDK Integration Guide
`@docview/react`

Integrate universal document viewing into any Next.js or React web application with a single component.

---

## Installation

```bash
pnpm add @docview/react
# or
npm install @docview/react
# or
yarn add @docview/react
```

---

## 1. Remote Document Integration

Display documents hosted on Amazon S3, Cloudflare R2, Supabase Storage, or public URLs:

```tsx
import { DocView } from '@docview/react';

export default function DocumentViewerPage() {
  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <DocView
        source="https://storage.example.com/quarterly-report.pdf"
        theme="dark"
        allowDownload={false}
        allowPrint={true}
        onPageChanged={(info) => console.log('Current page:', info.currentPage)}
        onDocumentLoaded={(meta) => console.log('Total pages:', meta.totalPages)}
      />
    </div>
  );
}
```

---

## 2. Local File & Blob Integration (Zero Server Upload)

Load documents directly from the user's browser without uploading them to any backend:

```tsx
'use client';

import { useState } from 'react';
import { DocView } from '@docview/react';

export default function LocalFileViewer() {
  const [file, setFile] = useState<File | null>(null);

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <input
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp"
        onChange={(e) => e.target.files && setFile(e.target.files[0])}
      />

      <div style={{ flex: 1 }}>
        {file && (
          <DocView
            source={file}
            theme="dark"
            initialZoom="fit-width"
          />
        )}
      </div>
    </div>
  );
}
```

---

## 3. Session-Based Integration (Mode A: Hosted Viewer)

When using authenticated sessions managed by the DocView API:

```tsx
<DocView
  source={{ sessionId: "dv_sec_3a7b9c1d8e2f..." }}
  hostedUrl="https://docview.example.com"
  theme="system"
/>
```

---

## 4. Programmatic Control via Ref

Use `useRef<DocViewRef>` to command the viewer from your application UI:

```tsx
import { useRef } from 'react';
import { DocView, DocViewRef } from '@docview/react';

export function ControlledViewer() {
  const viewerRef = useRef<DocViewRef>(null);

  return (
    <div>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button onClick={() => viewerRef.current?.goToPage(10)}>Go to Page 10</button>
        <button onClick={() => viewerRef.current?.setZoom(1.5)}>Zoom 150%</button>
        <button onClick={() => viewerRef.current?.searchText('revenue')}>Search</button>
        <button onClick={() => viewerRef.current?.setTheme('light')}>Light Theme</button>
      </div>

      <div style={{ height: '80vh' }}>
        <DocView ref={viewerRef} source="https://example.com/doc.pdf" />
      </div>
    </div>
  );
}
```

---

## 5. Props Reference

| Prop | Type | Default | Description |
|---|---|---|---|
| `source` | `string \| File \| Blob \| { sessionId }` | **Required** | Document source |
| `theme` | `'light' \| 'dark' \| 'system'` | `'dark'` | Visual color theme |
| `hostedUrl` | `string` | `'http://localhost:3000'` | Base URL of hosted viewer |
| `allowDownload` | `boolean` | `true` | Show download button |
| `allowPrint` | `boolean` | `true` | Show print button |
| `allowFullscreen`| `boolean` | `true` | Allow fullscreen toggle |
| `initialPage` | `number` | `1` | Starting page index |
| `initialZoom` | `number \| 'fit-width' \| 'fit-page'` | `'fit-width'` | Initial zoom scale |
| `showToolbar` | `boolean` | `true` | Toggle top toolbar |
| `showSidebar` | `boolean` | `true` | Toggle collapsible sidebar |
| `onPageChanged` | `(info: PageChangedPayload) => void` | `undefined` | Fired when page changes |
| `onDocumentLoaded`| `(meta: DocumentLoadedPayload) => void` | `undefined`| Fired when doc is ready |
| `onError` | `(err: DocumentErrorPayload) => void` | `undefined` | Error callback |
