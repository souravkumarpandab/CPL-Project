import React, { useEffect, useState } from 'react';
import { Crop, Maximize2, RotateCcw, Save, X } from 'lucide-react';
import PlayerPhoto from './PlayerPhoto';

export default function PhotoCropModal({ player, open, onClose, onSave }) {
  const [fitMode, setFitMode] = useState('cover');
  const [cx, setCx] = useState(50);
  const [cy, setCy] = useState(22);
  const [zoom, setZoom] = useState(1);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!player) return;
    setFitMode(player.face_fit_mode || 'contain');
    setCx(Number.isFinite(player.face_cx) ? player.face_cx : 50);
    setCy(Number.isFinite(player.face_cy) ? player.face_cy : 22);
    setZoom(Number.isFinite(player.face_zoom) ? player.face_zoom : 1);
  }, [player]);

  if (!open || !player) return null;

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(player.id, {
        face_cx: cx,
        face_cy: cy,
        face_zoom: zoom,
        face_fit_mode: fitMode,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-4">
      <form
        onSubmit={handleSave}
        className="stadium-glass gold-border-glow my-auto max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl p-4 shadow-2xl sm:space-y-5 sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Crop className="h-5 w-5 text-gold-400" />
            <div>
              <h3 className="font-sports text-xl font-bold uppercase text-white">
                Crop &amp; Fit Photo — {player.full_name}
              </h3>
              <p className="text-xs text-slate-400">
                Adjust framing and save permanently to the database for Stage, Cards &amp; Projector.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setFitMode('contain');
              setZoom(1);
            }}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 font-sports text-xs font-bold uppercase ${
              fitMode === 'contain'
                ? 'bg-gold-500 text-slate-950'
                : 'border border-white/15 bg-stadium-950 text-slate-300'
            }`}
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Fit Whole Photo
          </button>

          <button
            type="button"
            onClick={() => setFitMode('cover')}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 font-sports text-xs font-bold uppercase ${
              fitMode === 'cover'
                ? 'bg-gold-500 text-slate-950'
                : 'border border-white/15 bg-stadium-950 text-slate-300'
            }`}
          >
            <Crop className="h-3.5 w-3.5" />
            Crop &amp; Focus Face
          </button>

          <button
            type="button"
            onClick={() => {
              setFitMode('contain');
              setCx(50);
              setCy(22);
              setZoom(1);
            }}
            className="ml-auto flex items-center gap-1 rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        {/* Live Previews (Stage + Card) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-8">
            <div className="mb-1 text-[11px] font-bold uppercase text-slate-400">
              Live Stage Preview
            </div>
            <PlayerPhoto
              photoUrl={player.photo_url}
              name={player.full_name}
              serialNo={player.serial_no}
              faceCx={cx}
              faceCy={cy}
              faceZoom={zoom}
              fitMode={fitMode}
              large
              className="h-64 w-full rounded-xl border border-gold-400/40"
            />
          </div>
          <div className="sm:col-span-4">
            <div className="mb-1 text-[11px] font-bold uppercase text-slate-400">
              Card Preview
            </div>
            <PlayerPhoto
              photoUrl={player.photo_url}
              name={player.full_name}
              serialNo={player.serial_no}
              faceCx={cx}
              faceCy={cy}
              faceZoom={zoom}
              fitMode={fitMode}
              className="h-64 w-full rounded-xl border border-white/15"
            />
          </div>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-stadium-950/70 p-4 sm:grid-cols-3">
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-300">
              <span>Horizontal (Left / Right)</span>
              <span className="text-gold-300">{Math.round(cx)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={cx}
              onChange={(e) => setCx(Number(e.target.value))}
              className="w-full accent-yellow-400"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-300">
              <span>Vertical (Top / Bottom)</span>
              <span className="text-gold-300">{Math.round(cy)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={cy}
              onChange={(e) => setCy(Number(e.target.value))}
              className="w-full accent-yellow-400"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-300">
              <span>Zoom</span>
              <span className="text-gold-300">{zoom.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => {
                const z = Number(e.target.value);
                setZoom(z);
                if (z > 1) setFitMode('cover');
              }}
              className="w-full accent-yellow-400"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 px-4 py-2 text-sm text-slate-300 hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold-500 to-amber-400 px-5 py-2 font-sports text-sm font-bold uppercase text-slate-950 hover:brightness-110"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save & Store Crop'}
          </button>
        </div>
      </form>
    </div>
  );
}
