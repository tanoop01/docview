'use client';

import React, { useState } from 'react';
import { UploadCloud, FileText, ArrowRight, Link as LinkIcon } from 'lucide-react';
import { DocumentSource } from '@docview/viewer-bridge';

interface EmptyStateProps {
  onSelectSource: (source: DocumentSource) => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ onSelectSource }) => {
  const [urlInput, setUrlInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const buffer = e.target?.result as ArrayBuffer;
      onSelectSource({
        type: 'local_bytes',
        filename: file.name,
        mimeType: file.type,
        data: new Uint8Array(buffer),
      });
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    onSelectSource({
      type: 'url',
      url: urlInput.trim(),
      filename: urlInput.split('/').pop()?.split('?')[0] || 'remote-document.pdf',
    });
  };

  const loadSamplePdf = () => {
    onSelectSource({
      type: 'url',
      url: 'https://raw.githubusercontent.com/mozilla/pdf.js/master/web/compressed.tracemonkey-pldi-09.pdf',
      filename: 'tracemonkey-sample.pdf',
    });
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 bg-[#323639] dark:bg-[#1e1e1e] text-white select-none">
      <div className="max-w-md w-full bg-[#252526] border border-[#3e4446] rounded-xl p-6 shadow-2xl text-center space-y-6">
        <div className="w-12 h-12 bg-blue-600/20 text-blue-400 rounded-full flex items-center justify-center mx-auto">
          <FileText size={24} />
        </div>

        <div>
          <h2 className="text-lg font-bold text-gray-100">DocView Universal Reader</h2>
          <p className="text-xs text-gray-400 mt-1">
            Open local PDFs or remote documents with zero server uploads
          </p>
        </div>

        {/* Drag & Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-lg p-6 transition-colors cursor-pointer flex flex-col items-center justify-center space-y-2 ${
            isDragging ? 'border-blue-500 bg-blue-500/10' : 'border-gray-600 hover:border-gray-500 bg-[#1e2022]'
          }`}
          onClick={() => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.pdf,.png,.jpg,.jpeg,.webp,.txt';
            input.onchange = (e: any) => {
              if (e.target.files && e.target.files[0]) {
                handleFile(e.target.files[0]);
              }
            };
            input.click();
          }}
        >
          <UploadCloud size={32} className="text-gray-400" />
          <span className="text-xs font-medium text-gray-300">
            Drag and drop a PDF file here, or <span className="text-blue-400 underline">browse</span>
          </span>
          <span className="text-[10px] text-gray-500">PDF, PNG, JPG, WEBP, TXT</span>
        </div>

        {/* URL Input Form */}
        <form onSubmit={handleUrlSubmit} className="flex space-x-2">
          <div className="relative flex-1">
            <LinkIcon size={14} className="absolute left-2.5 top-3 text-gray-400" />
            <input
              type="url"
              placeholder="Or paste document URL..."
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="w-full bg-[#1e2022] border border-gray-600 rounded-lg pl-8 pr-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
            />
          </div>
          <button
            type="submit"
            disabled={!urlInput.trim()}
            className="px-3 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white rounded-lg text-xs font-semibold flex items-center space-x-1"
          >
            <span>Load</span>
            <ArrowRight size={14} />
          </button>
        </form>

        {/* Sample button */}
        <div className="pt-2 border-t border-gray-700">
          <button
            onClick={loadSamplePdf}
            className="text-xs text-gray-400 hover:text-blue-400 transition-colors flex items-center justify-center space-x-1 mx-auto"
          >
            <span>Load Sample Research Paper (Mozilla TraceMonkey)</span>
            <ArrowRight size={12} />
          </button>
        </div>
      </div>
    </div>
  );
};

