import React, { useMemo, useState } from 'react';
import { Camera, Crop, Phone, ScanFace, Search } from 'lucide-react';
import PlayerPhoto from './PlayerPhoto';

const CATEGORIES = [
  'All',
  'Batsman',
  'Bowler',
  'All-Rounder',
  'Wicket Keeper Batsman',
];

const STATUSES = ['All', 'AVAILABLE', 'SOLD', 'UNSOLD', 'LIVE_BIDDING'];

function maskMobile(num) {
  if (!num) return '-';
  const s = String(num);
  if (s.length <= 4) return s;
  return `${s.slice(0, 2)}••••${s.slice(-4)}`;
}

export default function PlayersPool({ snapshot, isAdmin, onUploadPlayerPhoto, onEditCrop }) {
  const [catFilter, setCatFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.players.filter((p) => {
      if (catFilter !== 'All' && p.category !== catFilter) return false;
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (q) {
        const hay = `${p.full_name} ${p.serial_no} ${p.category} ${p.sold_team_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [snapshot.players, catFilter, statusFilter, search]);

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-4xl font-bold uppercase tracking-wider text-white">
            Registered Player Pools ({filtered.length})
          </h2>
          <p className="text-sm text-slate-400">
            Category-separated database imported from the CPL Season 8 registration sheet.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, serial, team..."
            className="w-full rounded-xl border border-white/15 bg-stadium-900 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none focus:border-gold-400"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="stadium-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCatFilter(c)}
              className={`rounded-xl px-3 py-1.5 font-sports text-xs font-bold uppercase tracking-wider transition ${catFilter === c
                  ? 'bg-gold-500 text-slate-950'
                  : 'bg-stadium-950/70 text-slate-300 hover:bg-white/10'
                }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STATUSES.map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3 py-1.5 font-sports text-xs font-bold uppercase tracking-wider transition ${statusFilter === st
                  ? 'bg-blue-600 text-white'
                  : 'bg-stadium-950/70 text-slate-400 hover:bg-white/10'
                }`}
            >
              {st === 'AVAILABLE' ? 'Remaining' : st.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="stadium-glass overflow-hidden rounded-2xl border border-white/10 transition hover:border-gold-400/50"
            >
              <div className="relative h-52 w-full">
                <PlayerPhoto
                  photoUrl={p.photo_url}
                  photoCached={p.photo_cached}
                  name={p.full_name}
                  serialNo={p.serial_no}
                  faceCx={p.face_cx}
                  faceCy={p.face_cy}
                  faceZoom={p.face_zoom}
                  fitMode={p.face_fit_mode}
                  className="h-full w-full"
                />
                <div className="absolute left-2.5 top-2.5 rounded-lg bg-black/80 px-2 py-0.5 font-sports text-xs font-bold text-gold-300">
                  {p.serial_no}
                </div>
                <div
                  className={`absolute right-2.5 top-2.5 rounded-lg px-2 py-0.5 font-sports text-[11px] font-bold uppercase ${p.status === 'SOLD'
                      ? 'bg-emerald-500 text-slate-950'
                      : p.status === 'UNSOLD'
                        ? 'bg-rose-500 text-white'
                        : p.status === 'LIVE_BIDDING'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-sky-500/80 text-white'
                    }`}
                >
                  {p.status.replace('_', ' ')}
                </div>

                {Number.isFinite(p.face_cx) && (
                  <div
                    title="Face Detected & Centered"
                    className="absolute bottom-2 left-2 flex items-center gap-1 rounded-md bg-emerald-950/85 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-400/40"
                  >
                    <ScanFace className="h-3 w-3" />
                    Face Locked
                  </div>
                )}

                {isAdmin && (
                  <div className="absolute bottom-2 right-2 z-20 flex items-center gap-1.5">
                    {onEditCrop && (
                      <button
                        type="button"
                        onClick={() => onEditCrop(p)}
                        title="Crop & Fit Face"
                        className="flex items-center gap-1 rounded-lg border border-sky-400/50 bg-stadium-950/90 px-2 py-1 text-[10px] font-bold uppercase text-sky-200 hover:bg-sky-500 hover:text-slate-950"
                      >
                        <Crop className="h-3 w-3" />
                        Crop
                      </button>
                    )}
                    {onUploadPlayerPhoto && (
                      <label
                        title="Upload / Replace Player Photo"
                        className="flex cursor-pointer items-center gap-1 rounded-lg border border-gold-400/50 bg-stadium-950/90 px-2 py-1 text-[10px] font-bold uppercase text-gold-300 hover:bg-gold-500 hover:text-slate-950"
                      >
                        <Camera className="h-3 w-3" />
                        Photo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) onUploadPlayerPhoto(p.id, f);
                          }}
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>

              <div className="p-3.5">
                <div className="truncate font-display text-2xl font-bold uppercase leading-tight text-white">
                  {p.full_name}
                </div>
                <div className="mt-0.5 text-xs font-semibold text-gold-300">
                  {p.category} {p.age ? `• Age ${p.age}` : ''}
                </div>
                {p.mobile_number && (
                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Phone className="h-3 w-3" />
                    {isAdmin ? p.mobile_number : maskMobile(p.mobile_number)}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
                  {p.status === 'SOLD' ? (
                    <>
                      <span className="truncate font-semibold text-emerald-300">
                        {p.sold_team_name}
                      </span>
                      <span className="font-display text-xl font-bold text-gold-400">
                        ₹{p.sold_price}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-slate-400">Base Price</span>
                      <span className="font-display text-xl font-bold text-slate-200">
                        ₹{p.base_price}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="stadium-glass rounded-2xl py-16 text-center text-slate-400">
          No players match the selected filters.
        </div>
      )}
    </div>
  );
}
