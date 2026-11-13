'use client';

import React, { useState, useRef } from 'react';
import { DocView, DocViewRef } from '@docview/react';

export default function NextDemoPage() {
  const samplePdf1 =
    'https://raw.githubusercontent.com/mozilla/pdf.js/master/web/compressed.tracemonkey-pldi-09.pdf';
  const samplePdf2 =
    'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf';

  const [activeSource, setActiveSource] = useState<string | File>(samplePdf1);
  const [documentName, setDocumentName] = useState('Mozilla TraceMonkey Paper.pdf');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const docViewRef = useRef<DocViewRef>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setDocumentName(file.name);
      setActiveSource(file);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', width: '100vw', background: '#0f172a', color: '#f8fafc' }}>
      {/* Host Application Navigation & Controls */}
      <header
        style={{
          padding: '12px 20px',
          background: '#1e293b',
          borderBottom: '1px solid #334155',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '16px', fontWeight: 700, letterSpacing: '-0.02em' }}>
              Host Application
            </h1>
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>
              Active: <strong>{documentName}</strong> ({currentPage} of {totalPages})
            </span>
          </div>
        </div>

        {/* Document Selection Controls (Host Application Owned) */}
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="file"
            ref={fileInputRef}
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              padding: '6px 14px',
              background: '#2563eb',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            📁 Open Local PDF
          </button>

          <button
            onClick={() => {
              setDocumentName('TraceMonkey Sample.pdf');
              setActiveSource(samplePdf1);
            }}
            style={{
              padding: '6px 12px',
              background: activeSource === samplePdf1 ? '#334155' : '#1e293b',
              color: '#cbd5e1',
              border: '1px solid #475569',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            📄 Sample 1
          </button>

          <button
            onClick={() => {
              setDocumentName('W3C Dummy Document.pdf');
              setActiveSource(samplePdf2);
            }}
            style={{
              padding: '6px 12px',
              background: activeSource === samplePdf2 ? '#334155' : '#1e293b',
              color: '#cbd5e1',
              border: '1px solid #475569',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            📊 Sample 2
          </button>

          <div style={{ width: '1px', height: '24px', background: '#334155', margin: '0 4px' }} />

          {/* Programmatic Navigation Controls */}
          <button
            onClick={() => docViewRef.current?.goToPage(Math.min(currentPage + 1, totalPages))}
            style={{
              padding: '6px 10px',
              background: '#334155',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            Next Page ▶
          </button>

          <button
            onClick={() => {
              const nextTheme = theme === 'dark' ? 'light' : 'dark';
              setTheme(nextTheme);
              docViewRef.current?.setTheme(nextTheme);
            }}
            style={{
              padding: '6px 10px',
              background: '#334155',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
          </button>
        </div>
      </header>

      {/* Abstract Pure DocView Component */}
      <main style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <DocView
          ref={docViewRef}
          source={activeSource}
          filename={documentName}
          theme={theme}
          hostedUrl="http://localhost:3000"
          allowDownload={true}
          allowPrint={true}
          onPageChanged={(info) => setCurrentPage(info.currentPage)}
          onDocumentLoaded={(meta) => {
            setTotalPages(meta.totalPages);
            if (meta.title) setDocumentName(meta.title);
          }}
        />
      </main>
    </div>
  );
}
