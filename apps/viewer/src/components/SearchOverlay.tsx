'use client';

import React, { useEffect, useRef } from 'react';
import { Search, ChevronUp, ChevronDown, X } from 'lucide-react';
import { SearchMatch } from '@docview/viewer-core';

interface SearchOverlayProps {
  isOpen: boolean;
  query: string;
  matches: SearchMatch[];
  currentIndex: number;
  onQueryChange: (q: string) => void;
  onNextMatch: () => void;
  onPrevMatch: () => void;
  onClose: () => void;
}

export const SearchOverlay: React.FC<SearchOverlayProps> = ({
  isOpen,
  query,
  matches,
  currentIndex,
  onQueryChange,
  onNextMatch,
  onPrevMatch,
  onClose,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="absolute top-14 right-6 z-30 flex items-center bg-[#252526] border border-[#454545] rounded-lg shadow-2xl p-1.5 space-x-1 text-white text-xs select-none">
      <Search size={14} className="text-gray-400 ml-1" />
      <input
        ref={inputRef}
        type="text"
        placeholder="Find in document..."
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            if (e.shiftKey) onPrevMatch();
            else onNextMatch();
          } else if (e.key === 'Escape') {
            onClose();
          }
        }}
        className="bg-transparent border-none text-white text-xs focus:outline-none w-36 sm:w-48 px-1"
      />

      <span className="text-[11px] text-gray-400 px-1 border-r border-gray-600">
        {matches.length > 0 ? `${currentIndex + 1} of ${matches.length}` : query ? '0 found' : ''}
      </span>

      <button
        onClick={onPrevMatch}
        disabled={matches.length === 0}
        title="Previous match (Shift+Enter)"
        className="p-1 rounded hover:bg-[#3e4446] disabled:opacity-30"
      >
        <ChevronUp size={14} />
      </button>

      <button
        onClick={onNextMatch}
        disabled={matches.length === 0}
        title="Next match (Enter)"
        className="p-1 rounded hover:bg-[#3e4446] disabled:opacity-30"
      >
        <ChevronDown size={14} />
      </button>

      <button
        onClick={onClose}
        title="Close search"
        className="p-1 rounded hover:bg-[#3e4446] text-gray-400 hover:text-white"
      >
        <X size={14} />
      </button>
    </div>
  );
};

