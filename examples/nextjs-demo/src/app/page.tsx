'use client';

import React, { useState, useRef } from 'react';
import { DocView, DocViewRef } from '@docview/react';

export default function NextDemoPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const docViewRef = useRef<DocViewRef>(null);

  const sampleUrl =
    'https://raw.githubusercontent.com/mozilla/pdf.js/master/web/compressed.tracemonkey-pldi-09.pdf';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', width: '100vw' }}>
      {/* Header bar of host application */}
      <header
        style={{
          padding: '12px 20px',
          background: '#1e293b',
          borderBottom: '1px solid #334155',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>DocView Next.js Integration</h1>
          <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
            Current page: {currentPage} / {totalPages}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input
            type="file"
            accept=".pdf,.png,.jpg"
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                setSelectedFile(e.target.files[0]);
              }
            }}
            style={{ fontSize: '12px' }}
          />

          <button
            onClick={() => docViewRef.current?.goToPage(5)}
            style={{
              padding: '6px 12px',
              background: '#2563eb',
              color: '#fff',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            Jump to Page 5
          </button>

          <button
            onClick={() => docViewRef.current?.setTheme('light')}
            style={{
              padding: '6px 12px',
              background: '#475569',
              color: '#fff',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            Light Theme
          </button>
        </div>
      </header>

      {/* Embedded DocView Component */}
      <main style={{ flex: 1, position: 'relative' }}>
        <DocView
          ref={docViewRef}
          source={selectedFile || sampleUrl}
          theme="dark"
          allowDownload={true}
          allowPrint={true}
          onPageChanged={(info) => setCurrentPage(info.currentPage)}
          onDocumentLoaded={(meta) => setTotalPages(meta.totalPages)}
        />
      </main>
    </div>
  );
}
