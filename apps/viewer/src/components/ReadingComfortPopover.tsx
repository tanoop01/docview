'use client';

import React from 'react';
import { Moon, Sun, Check, X } from 'lucide-react';
import { SepiaPreset, SEPIA_COLORS } from '@docview/viewer-bridge';

interface ReadingComfortPopoverProps {
  isOpen: boolean;
  sepiaPreset: SepiaPreset;
  dimmerOpacity: number;
  onSelectPreset: (preset: SepiaPreset) => void;
  onChangeDimmer: (opacity: number) => void;
  onClose: () => void;
}

const PRESETS: { id: SepiaPreset; label: string; desc: string; color: string }[] = [
  { id: 'default', label: 'Default', desc: 'Crisp White', color: '#FFFFFF' },
  { id: 'cream', label: 'Soft Cream', desc: 'Subtle Warmth', color: '#FAF3E0' },
  { id: 'sepia', label: 'Classic Sepia', desc: 'Warm Paper', color: '#F4ECD8' },
  { id: 'parchment', label: 'Deep Parchment', desc: 'Antique Tone', color: '#E6D5B8' },
];

export const ReadingComfortPopover: React.FC<ReadingComfortPopoverProps> = ({
  isOpen,
  sepiaPreset,
  dimmerOpacity,
  onSelectPreset,
  onChangeDimmer,
  onClose,
}) => {
  if (!isOpen) return null;

  const dimmerPercent = Math.round(dimmerOpacity * 100);

  return (
    <div className="absolute top-14 right-4 z-40 w-72 bg-[#252526] border border-[#454545] rounded-xl shadow-2xl p-4 text-white text-xs select-none animate-in fade-in duration-150">
      <div className="flex items-center justify-between pb-3 border-b border-[#3e4446]">
        <div className="flex items-center space-x-2">
          <Sun size={16} className="text-amber-400" />
          <span className="font-semibold text-sm text-gray-200">Reading Comfort</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-[#3e4446] text-gray-400 hover:text-white"
        >
          <X size={15} />
        </button>
      </div>

      {/* Sepia Presets */}
      <div className="mt-3">
        <label className="text-[11px] font-medium text-gray-400 uppercase tracking-wider block mb-2">
          Paper Tone (Multiply Blend)
        </label>
        <div className="grid grid-cols-2 gap-2">
          {PRESETS.map((p) => {
            const isSelected = sepiaPreset === p.id;
            return (
              <button
                key={p.id}
                onClick={() => onSelectPreset(p.id)}
                className={`flex items-center space-x-2 p-2 rounded-lg border text-left transition-all ${
                  isSelected
                    ? 'border-blue-500 bg-[#333d4b]'
                    : 'border-gray-700 hover:border-gray-500 bg-[#1e2022]'
                }`}
              >
                <div
                  className="w-5 h-5 rounded-full border border-gray-400 shadow-sm shrink-0 flex items-center justify-center"
                  style={{ backgroundColor: p.color }}
                >
                  {isSelected && <Check size={12} className="text-gray-900" />}
                </div>
                <div className="overflow-hidden">
                  <div className="font-medium text-[12px] truncate text-gray-200">{p.label}</div>
                  <div className="text-[10px] text-gray-400 truncate">{p.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Screen Dimmer Slider */}
      <div className="mt-4 pt-3 border-t border-[#3e4446]">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center space-x-1.5">
            <Moon size={14} className="text-blue-400" />
            <span className="text-[11px] font-medium text-gray-300">Screen Dimmer</span>
          </div>
          <span className="text-xs font-mono text-gray-400">{dimmerPercent}%</span>
        </div>

        <input
          type="range"
          min={0}
          max={65}
          step={1}
          value={dimmerPercent}
          onChange={(e) => onChangeDimmer(Number(e.target.value) / 100)}
          className="w-full accent-blue-500 cursor-pointer h-1.5 bg-gray-700 rounded-lg appearance-none"
        />

        <div className="flex justify-between text-[10px] text-gray-500 mt-1">
          <span>0% (Bright)</span>
          <span>65% (Night)</span>
        </div>
      </div>
    </div>
  );
};
