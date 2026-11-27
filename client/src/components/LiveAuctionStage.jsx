import React, { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowRight,
  CheckCircle2,
  Crop,
  Flame,
  Gavel,
  Hammer,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Shuffle,
  SkipForward,
  Sparkles,
  Undo2,
  Upload,
  XCircle,
} from 'lucide-react';
import PlayerPhoto from './PlayerPhoto';
import TeamLogo from './TeamLogo';
import { getPhotoCandidates } from '../utils/photo';
import { soundFx } from '../utils/sound';

const CATEGORIES = [
  'Batsman',
  'Bowler',
  'All-Rounder',
  'Wicket Keeper Batsman',
];

const STATUS_BADGE = {
  AVAILABLE: 'border-sky-400/50 bg-sky-500/20 text-sky-200',
  LIVE_BIDDING: 'border-amber-400 bg-amber-500/25 text-gold-300 animate-pulse',
  SOLD: 'border-emerald-400 bg-emerald-500/25 text-emerald-200',
  UNSOLD: 'border-rose-400/50 bg-rose-500/20 text-rose-200',
};

export default function LiveAuctionStage({
  snapshot,
  isAdmin,
  isFullscreen,
  actions,
  onOpenAuth,
  onGoToAdmin,
  onEditCrop,
}) {
  const { auction, teams, settings, stats } = snapshot;
  const currentPlayer = auction.current_player;
  const leadingTeam = auction.leading_team;
  const batch = auction.current_batch || [];
  const lastOutcome = auction.last_outcome;
  const prevOutcomeTs = useRef(null);

  useEffect(() => {
    if (lastOutcome?.timestamp && lastOutcome.timestamp !== prevOutcomeTs.current) {
      prevOutcomeTs.current = lastOutcome.timestamp;
      if (lastOutcome.type === 'SOLD') {
        soundFx.sold();
        confetti({
          particleCount: 110,
          spread: 80,
          origin: { y: 0.55 },
          colors: ['#facc15', '#eab308', '#ffffff', lastOutcome.team_color || '#3b82f6'],
        });
      } else if (lastOutcome.type === 'UNSOLD') {
        soundFx.unsold();
      }
    }
  }, [lastOutcome]);

  // Preload photos for the current 6-player batch so staging the next player is instantaneous
  useEffect(() => {
    for (const p of batch) {
      const urls = getPhotoCandidates(p.photo_url, { cached: p.photo_cached, large: true });
      if (urls[0]) {
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.src = urls[0];
      }
    }
  }, [batch]);

  const basePrice = currentPlayer?.base_price || settings.base_price || 50;
  const increment = settings.bid_increment || 10;
  const nextBidAmount =
    auction.leading_team === null ? basePrice : auction.current_bid + increment;

  const isPaused = auction.status === 'PAUSED';
  const totalPlayers = stats.total_registered || 0;

  // Empty state before Excel import
  if (totalPlayers === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <div className="stadium-glass gold-border-glow rounded-3xl p-8 text-center">
          <div className="mx-auto mb-5 w-64 overflow-hidden rounded-2xl border-2 border-gold-400/70 shadow-2xl shadow-gold-500/20 sm:w-72">
            <img
              src="/images/cpl-logo.jpg"
              alt="Chandan Premier League (CPL) Deulatara"
              className="h-auto w-full object-cover"
            />
          </div>
          <h2 className="font-display text-4xl font-bold uppercase tracking-wider text-white sm:text-5xl">
            Welcome to CPL Season 8 Live Auction
          </h2>
          <p className="mt-1 font-sports text-sm font-semibold uppercase tracking-widest text-gold-300">
            Play for the Love... Remember Forever...
          </p>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300">
            No registered players are loaded yet. Upload your{' '}
            <span className="font-semibold text-gold-300">
              CHANDAN PREMIER LEAGUE (CPL) – DEULATARA Season 8 – Player Registration Form (Responses).xlsx
            </span>{' '}
            file (or load demo players for a quick dry run) in the Admin Panel.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={isAdmin ? onGoToAdmin : onOpenAuth}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold-500 to-amber-400 px-6 py-3 font-sports text-base font-bold uppercase tracking-wide text-slate-950 shadow-xl hover:brightness-110"
            >
              <Upload className="h-5 w-5" />
              {isAdmin ? 'Import Excel in Admin Panel' : 'Admin Login to Import Excel'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-4 px-3 py-3 sm:px-5">
      {/* TOP BAR: Category Tabs + Round Mode + Random 6 Controls */}
      <div className="stadium-glass flex flex-col gap-2.5 rounded-2xl px-3 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4">
        <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0">
          {CATEGORIES.map((cat) => {
            const catStat = stats.category_stats.find((c) => c.category === cat) || {
              remaining: 0,
              unsold: 0,
              sold: 0,
              total: 0,
            };
            const active = auction.selected_category === cat;
            const poolCount =
              auction.round_mode === 'UNSOLD' ? catStat.unsold : catStat.remaining;

            return (
              <button
                key={cat}
                disabled={!isAdmin}
                onClick={() => actions.selectCategory(cat, auction.round_mode)}
                className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-1.5 font-sports text-xs font-bold uppercase tracking-wide transition-all sm:px-3.5 sm:py-2 sm:text-sm ${
                  active
                    ? 'border-gold-400 bg-gradient-to-r from-gold-500 to-amber-400 text-slate-950 shadow-lg shadow-gold-500/25'
                    : 'border-white/10 bg-stadium-950/70 text-slate-200 hover:border-gold-400/40'
                } ${!isAdmin ? 'cursor-default opacity-90' : ''}`}
              >
                <span>{cat}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[11px] font-extrabold sm:text-xs ${
                    active
                      ? 'bg-slate-950/20 text-slate-950'
                      : 'bg-white/10 text-gold-300'
                  }`}
                >
                  {poolCount}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Round Toggle: Main vs Unsold Re-Auction */}
          <div className="flex items-center rounded-xl border border-white/10 bg-stadium-950/80 p-1">
            <button
              disabled={!isAdmin}
              onClick={() =>
                actions.selectCategory(auction.selected_category, 'MAIN')
              }
              className={`rounded-lg px-3 py-1 font-sports text-xs font-bold uppercase tracking-wider transition ${
                auction.round_mode === 'MAIN'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Main Round ({stats.total_remaining})
            </button>
            <button
              disabled={!isAdmin}
              onClick={() =>
                actions.selectCategory(auction.selected_category, 'UNSOLD')
              }
              className={`rounded-lg px-3 py-1 font-sports text-xs font-bold uppercase tracking-wider transition ${
                auction.round_mode === 'UNSOLD'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Unsold Round ({stats.total_unsold})
            </button>
          </div>

          {isAdmin && (
            <button
              onClick={() => {
                soundFx.nextPlayer();
                actions.drawSix();
              }}
              className="flex items-center gap-1.5 rounded-xl border border-gold-400/40 bg-gold-500/15 px-3.5 py-2 font-sports text-xs font-bold uppercase tracking-wider text-gold-300 hover:bg-gold-500/25"
            >
              <Shuffle className="h-4 w-4" />
              Shuffle 6 Players
            </button>
          )}
        </div>
      </div>

      {/* SIX-PLAYER RANDOM SELECTION QUEUE (ALWAYS VISIBLE AT TOP OF STAGE) */}
      <div className="stadium-glass rounded-2xl border border-gold-400/25 p-3 sm:p-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shuffle className="h-4 w-4 text-gold-400" />
            <h3 className="font-sports text-sm font-bold uppercase tracking-wider text-white sm:text-base">
              6-Player Auction Queue ({auction.selected_category} • {batch.length} Ready)
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-slate-400 md:inline">
              Click any player to stage them for bidding
            </span>
            {isAdmin && (
              <button
                onClick={() => {
                  soundFx.nextPlayer();
                  actions.drawSix();
                }}
                className="flex items-center gap-1 rounded-lg border border-gold-400/40 bg-gold-500/15 px-2.5 py-1 font-sports text-xs font-bold uppercase text-gold-300 hover:bg-gold-500/25"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Shuffle 6
              </button>
            )}
          </div>
        </div>

        {batch.length > 0 ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {batch.map((p, index) => {
              const isSelected = currentPlayer?.id === p.id;
              const isProcessed =
                p.status === 'SOLD' ||
                (auction.round_mode === 'MAIN' && p.status === 'UNSOLD');

              return (
                <button
                  key={p.id}
                  disabled={!isAdmin || isProcessed}
                  onClick={() => {
                    soundFx.nextPlayer();
                    actions.selectPlayer(p.id);
                  }}
                  className={`group relative overflow-hidden rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'border-gold-400 bg-gold-500/15 ring-2 ring-gold-400/60'
                      : isProcessed
                      ? 'border-white/5 bg-stadium-950/50 opacity-55'
                      : 'border-white/10 bg-stadium-950/80 hover:border-gold-400/50'
                  }`}
                >
                  <div className="relative h-28 w-full overflow-hidden sm:h-32">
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
                    <div className="absolute left-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 font-sports text-[10px] font-bold text-gold-300">
                      #{index + 1} • {p.serial_no}
                    </div>
                    <div
                      className={`absolute right-1.5 top-1.5 rounded px-1.5 py-0.5 font-sports text-[10px] font-bold uppercase ${
                        p.status === 'SOLD'
                          ? 'bg-emerald-500 text-slate-950'
                          : p.status === 'UNSOLD'
                          ? 'bg-rose-500 text-white'
                          : isSelected
                          ? 'bg-gold-400 text-slate-950'
                          : 'bg-black/70 text-slate-200'
                      }`}
                    >
                      {p.status === 'SOLD'
                        ? `SOLD ₹${p.sold_price}`
                        : isSelected
                        ? 'ON STAGE'
                        : p.status}
                    </div>
                  </div>
                  <div className="p-2">
                    <div className="truncate font-sports text-xs font-bold uppercase text-white sm:text-sm">
                      {p.full_name}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-400 sm:text-[11px]">
                      <span>{p.age ? `Age ${p.age}` : p.category}</span>
                      <span className="font-semibold text-gold-300">
                        Base ₹{p.base_price}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-white/15 py-5 text-center text-sm text-slate-400">
            No players queued in {auction.selected_category} ({auction.round_mode === 'UNSOLD' ? 'Unsold Pool' : 'Main Pool'}).
            {isAdmin && ' Click Shuffle 6 Players or select another category.'}
          </div>
        )}
      </div>

      {/* MAIN FULL-SCREEN AUCTION STAGE */}
      <div className="spotlight-stage gold-border-glow relative overflow-hidden rounded-3xl p-4 sm:p-6">
        {/* Ambient stadium corner badges */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <img
              src="/images/cpl-logo.jpg"
              alt="CPL Emblem"
              className="h-8 w-8 rounded-lg border border-gold-400/60 object-cover shadow"
            />
            <span className="rounded-lg border border-gold-400/40 bg-gold-500/15 px-3 py-1 font-sports text-xs font-bold uppercase tracking-widest text-gold-300">
              {auction.selected_category} Pool •{' '}
              {auction.round_mode === 'UNSOLD' ? 'Unsold Re-Auction' : 'Main Auction'}
            </span>
            {auction.batch_number > 0 && (
              <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-sports text-xs font-semibold uppercase tracking-wider text-slate-300">
                Batch #{auction.batch_number}
              </span>
            )}
          </div>

          {isPaused && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-400 bg-amber-500/20 px-4 py-1 font-sports text-sm font-bold uppercase tracking-widest text-amber-200 animate-pulse">
              <Pause className="h-4 w-4" />
              Auction Paused
            </div>
          )}
        </div>

        {currentPlayer ? (
          <div
            key={currentPlayer.id}
            className="animate-card-enter grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12"
          >
            {/* PROMINENT FULL-HEIGHT PLAYER PHOTOGRAPH (7 cols) */}
            <div className="relative lg:col-span-7">
              <div
                className={`relative overflow-hidden rounded-2xl border-2 bg-stadium-950 shadow-2xl ${
                  currentPlayer.status === 'LIVE_BIDDING'
                    ? 'border-gold-400 animate-pulse-glow'
                    : currentPlayer.status === 'SOLD'
                    ? 'border-emerald-400'
                    : 'border-white/15'
                }`}
              >
                <PlayerPhoto
                  photoUrl={currentPlayer.photo_url}
                  photoCached={currentPlayer.photo_cached}
                  name={currentPlayer.full_name}
                  serialNo={currentPlayer.serial_no}
                  faceCx={currentPlayer.face_cx}
                  faceCy={currentPlayer.face_cy}
                  faceZoom={currentPlayer.face_zoom}
                  fitMode={currentPlayer.face_fit_mode}
                  large
                  className={
                    isFullscreen
                      ? 'h-[52vh] min-h-[340px] w-full'
                      : 'h-[280px] w-full sm:h-[420px] lg:h-[460px]'
                  }
                />

                {/* Top Floating Serial + Status + Admin Crop Button */}
                <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-gradient-to-b from-black/75 via-black/25 to-transparent p-4">
                  <div className="rounded-xl border border-gold-400/50 bg-stadium-950/90 px-3.5 py-1.5 font-display text-2xl font-bold tracking-widest text-gold-300 shadow-lg">
                    {currentPlayer.serial_no}
                  </div>
                  <div className="flex items-center gap-2">
                    {isAdmin && onEditCrop && (
                      <button
                        type="button"
                        onClick={() => onEditCrop(currentPlayer)}
                        className="pointer-events-auto flex items-center gap-1 rounded-xl border border-gold-400/50 bg-stadium-950/90 px-3 py-1.5 text-xs font-bold uppercase text-gold-300 shadow hover:bg-gold-500 hover:text-slate-950"
                      >
                        <Crop className="h-3.5 w-3.5" />
                        Crop / Fit
                      </button>
                    )}
                    <div
                      className={`rounded-xl border px-4 py-1.5 font-sports text-sm font-extrabold uppercase tracking-widest shadow-lg ${
                        STATUS_BADGE[currentPlayer.status] || STATUS_BADGE.AVAILABLE
                      }`}
                    >
                      {currentPlayer.status.replace('_', ' ')}
                    </div>
                  </div>
                </div>

                {/* Unobstructed Nameplate BELOW Photo */}
                <div className="border-t border-gold-400/25 bg-gradient-to-r from-stadium-950 via-stadium-900 to-stadium-950 px-5 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-gold-400/40 bg-gold-500/20 px-3 py-0.5 font-sports text-xs font-bold uppercase tracking-widest text-gold-300">
                        <Sparkles className="h-3.5 w-3.5" />
                        {currentPlayer.category}
                      </div>
                      <h2 className="font-display text-3xl font-bold uppercase leading-none tracking-wide text-white drop-shadow sm:text-5xl">
                        {currentPlayer.full_name}
                      </h2>
                    </div>

                    <div className="flex items-center gap-3">
                      {currentPlayer.age && (
                        <div className="rounded-xl border border-white/15 bg-stadium-950/90 px-4 py-2 text-center">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Age
                          </div>
                          <div className="font-display text-3xl font-bold leading-none text-white">
                            {currentPlayer.age}
                          </div>
                        </div>
                      )}
                      <div className="rounded-xl border border-gold-400/40 bg-stadium-950/90 px-4 py-2 text-center">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-gold-300">
                          Base Price
                        </div>
                        <div className="font-display text-3xl font-bold leading-none text-gold-400">
                          ₹{basePrice}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT SIDE: LIVE BIDDING TELEMETRY & CONTROLS (5 cols) */}
            <div className="flex flex-col justify-between gap-4 lg:col-span-5">
              {/* Current Highest Bid Card */}
              <div className="stadium-glass rounded-2xl border border-gold-400/30 p-5">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest text-slate-400">
                  <span>
                    {currentPlayer.status === 'SOLD'
                      ? 'Final Sold Price'
                      : leadingTeam
                      ? 'Current Highest Bid'
                      : 'Opening Base Price'}
                  </span>
                  <span className="text-gold-300">Increment: +₹{increment}</span>
                </div>

                <div
                  key={auction.current_bid}
                  className="animate-bid-pop mt-2 flex items-baseline gap-2"
                >
                  <span className="font-display text-5xl font-bold leading-none text-gold-400 drop-shadow-[0_0_25px_rgba(250,204,21,0.35)] sm:text-7xl xl:text-8xl">
                    ₹
                    {currentPlayer.status === 'SOLD'
                      ? currentPlayer.sold_price
                      : auction.current_bid}
                  </span>
                  {leadingTeam && currentPlayer.status !== 'SOLD' && (
                    <span className="font-sports text-sm font-semibold text-emerald-300 sm:text-lg">
                      Next: ₹{nextBidAmount}
                    </span>
                  )}
                </div>

                {/* Leading Team Spotlight */}
                <div className="mt-4 rounded-xl border border-white/10 bg-stadium-950/80 p-3.5">
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-widest text-slate-400">
                    {currentPlayer.status === 'SOLD'
                      ? 'Winning Franchise'
                      : 'Current Leading Team'}
                  </div>

                  {leadingTeam || currentPlayer.sold_team_name ? (
                    <div className="flex items-center gap-3.5">
                      <TeamLogo
                        team={
                          leadingTeam || {
                            name: currentPlayer.sold_team_name,
                            short_name: currentPlayer.sold_team_short,
                            color: currentPlayer.sold_team_color,
                            logo_url: currentPlayer.sold_team_logo,
                          }
                        }
                        size="lg"
                        glowing
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-3xl font-bold uppercase leading-none text-white">
                          {leadingTeam?.name || currentPlayer.sold_team_name}
                        </div>
                        {leadingTeam && (
                          <div className="mt-1 text-xs font-medium text-slate-300">
                            Purse Remaining:{' '}
                            <span className="font-bold text-gold-300">
                              ₹{leadingTeam.remaining_purse}
                            </span>
                          </div>
                        )}
                      </div>
                      <Flame className="h-7 w-7 shrink-0 text-gold-400 animate-pulse" />
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 py-2 text-slate-400">
                      <Gavel className="h-6 w-6 text-slate-500" />
                      <span className="font-sports text-base font-semibold uppercase tracking-wide">
                        Awaiting Opening Bid (₹{basePrice})
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* ADMIN PRIMARY ACTION BUTTONS */}
              {isAdmin ? (
                <div className="stadium-glass space-y-3 rounded-2xl p-4">
                  <div className="grid grid-cols-2 gap-2.5">
                    {currentPlayer.status === 'AVAILABLE' ||
                    (currentPlayer.status === 'UNSOLD' &&
                      auction.round_mode === 'UNSOLD' &&
                      !auction.bidding_active) ? (
                      <button
                        onClick={actions.startBidding}
                        disabled={isPaused}
                        className="col-span-2 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-500 px-4 py-3 font-sports text-lg font-bold uppercase tracking-wider text-white shadow-lg hover:brightness-110 disabled:opacity-40"
                      >
                        <Gavel className="h-5 w-5" />
                        Start Live Bidding (₹{basePrice})
                      </button>
                    ) : null}

                    <button
                      onClick={actions.markSold}
                      disabled={
                        !leadingTeam ||
                        currentPlayer.status === 'SOLD' ||
                        isPaused
                      }
                      className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 px-4 py-3.5 font-display text-2xl font-bold uppercase tracking-wider text-slate-950 shadow-lg shadow-emerald-500/20 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Hammer className="h-5 w-5" />
                      SOLD
                    </button>

                    <button
                      onClick={actions.markUnsold}
                      disabled={currentPlayer.status === 'SOLD' || isPaused}
                      className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 px-4 py-3.5 font-display text-2xl font-bold uppercase tracking-wider text-white shadow-lg shadow-rose-500/20 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <XCircle className="h-5 w-5" />
                      UNSOLD
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <button
                      onClick={actions.incrementBid}
                      disabled={!leadingTeam || isPaused}
                      className="flex items-center justify-center gap-1 rounded-xl border border-gold-400/30 bg-gold-500/10 px-2.5 py-2 text-xs font-bold uppercase text-gold-300 hover:bg-gold-500/20 disabled:opacity-35"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      ₹{increment} Bid
                    </button>

                    <button
                      onClick={() => {
                        soundFx.nextPlayer();
                        actions.nextPlayer();
                      }}
                      className="flex items-center justify-center gap-1 rounded-xl border border-sky-400/30 bg-sky-500/15 px-2.5 py-2 text-xs font-bold uppercase text-sky-200 hover:bg-sky-500/25"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                      Next
                    </button>

                    <button
                      onClick={() => {
                        soundFx.nextPlayer();
                        actions.skipPlayer();
                      }}
                      className="flex items-center justify-center gap-1 rounded-xl border border-gold-400/35 bg-gold-500/10 px-2.5 py-2 text-xs font-bold uppercase text-gold-200 hover:bg-gold-500/20"
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                      Shuffle Player
                    </button>

                    <button
                      onClick={actions.undo}
                      disabled={!auction.can_undo}
                      className="flex items-center justify-center gap-1 rounded-xl border border-amber-400/30 bg-amber-500/10 px-2.5 py-2 text-xs font-bold uppercase text-amber-200 hover:bg-amber-500/20 disabled:opacity-35"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      Undo
                    </button>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/10 pt-2.5">
                    {isPaused ? (
                      <button
                        onClick={actions.resumeAuction}
                        className="flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-bold uppercase text-emerald-300 hover:bg-emerald-500/30"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Resume Auction
                      </button>
                    ) : (
                      <button
                        onClick={actions.pauseAuction}
                        className="flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-bold uppercase text-amber-200 hover:bg-amber-500/30"
                      >
                        <Pause className="h-3.5 w-3.5" />
                        Pause Auction
                      </button>
                    )}

                    <span className="text-[11px] text-slate-400">
                      Click any team paddle below to bid
                    </span>
                  </div>
                </div>
              ) : (
                <div className="stadium-glass flex items-center justify-between rounded-2xl p-4">
                  <div className="text-xs text-slate-300">
                    Spectator View active. Unlock Admin to place bids or mark SOLD/UNSOLD.
                  </div>
                  <button
                    onClick={onOpenAuth}
                    className="rounded-xl bg-gold-500 px-3.5 py-2 text-xs font-bold uppercase text-slate-950"
                  >
                    Admin Login
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="py-16 text-center">
            <h3 className="font-display text-4xl font-bold uppercase text-gold-300">
              No More Players in {auction.selected_category} (
              {auction.round_mode === 'UNSOLD' ? 'Unsold Pool' : 'Main Pool'})
            </h3>
            <p className="mt-2 text-sm text-slate-300">
              Select another category tab above or switch to the Unsold Round to re-auction unsold players.
            </p>
            {isAdmin && (
              <button
                onClick={actions.drawSix}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gold-500 px-5 py-2.5 font-sports text-sm font-bold uppercase text-slate-950"
              >
                <RefreshCw className="h-4 w-4" />
                Check & Draw Players
              </button>
            )}
          </div>
        )}

        {/* SOLD / UNSOLD CELEBRATION OVERLAY */}
        {lastOutcome && (
          <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-stadium-950/85 p-3 backdrop-blur-md sm:p-4">
            <div
              className={`animate-sold-slam relative my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border-2 p-4 text-center shadow-2xl sm:p-6 ${
                lastOutcome.type === 'SOLD'
                  ? 'border-gold-400 bg-gradient-to-b from-stadium-800 to-stadium-950'
                  : 'border-rose-500/70 bg-gradient-to-b from-rose-950/70 to-stadium-950'
              }`}
            >
              <div className="mx-auto mb-3 h-28 w-28 overflow-hidden rounded-2xl border-2 border-gold-400/60 shadow-xl sm:mb-4 sm:h-36 sm:w-36">
                <PlayerPhoto
                  photoUrl={lastOutcome.photo_url}
                  name={lastOutcome.player_name}
                  serialNo={lastOutcome.serial_no}
                  className="h-full w-full"
                />
              </div>

              <div
                className={`inline-block rounded-2xl border-4 px-8 py-1 font-display text-6xl font-bold uppercase tracking-widest shadow-xl ${
                  lastOutcome.type === 'SOLD'
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                    : 'border-rose-400 bg-rose-500/20 text-rose-300'
                }`}
              >
                {lastOutcome.type === 'SOLD' ? 'SOLD!' : 'UNSOLD'}
              </div>

              <h3 className="mt-3 font-display text-4xl font-bold uppercase text-white">
                {lastOutcome.player_name}
              </h3>
              <p className="font-sports text-sm font-semibold uppercase tracking-widest text-slate-300">
                {lastOutcome.serial_no} • {lastOutcome.category}
              </p>

              {lastOutcome.type === 'SOLD' && (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-4 rounded-2xl border border-gold-400/40 bg-black/35 p-4">
                  <TeamLogo
                    team={{
                      name: lastOutcome.team_name,
                      short_name: lastOutcome.team_short,
                      color: lastOutcome.team_color,
                      logo_url: lastOutcome.team_logo,
                    }}
                    size="lg"
                    glowing
                  />
                  <div className="text-left">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Purchased By
                    </div>
                    <div className="font-display text-3xl font-bold uppercase leading-none text-white">
                      {lastOutcome.team_name}
                    </div>
                  </div>
                  <div className="h-10 w-px bg-white/15" />
                  <div className="text-left">
                    <div className="text-xs font-bold uppercase tracking-wider text-gold-300">
                      Final Price
                    </div>
                    <div className="font-display text-4xl font-bold leading-none text-gold-400">
                      ₹{lastOutcome.sold_price}
                    </div>
                  </div>
                </div>
              )}

              {isAdmin && (
                <div className="mt-6 flex justify-center gap-3">
                  <button
                    onClick={() => {
                      actions.clearOutcome();
                      soundFx.nextPlayer();
                      if (!currentPlayer || currentPlayer.id === lastOutcome.player_id) {
                        actions.nextPlayer();
                      }
                    }}
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold-500 to-amber-400 px-6 py-2.5 font-sports text-base font-bold uppercase text-slate-950 shadow-lg hover:brightness-110"
                  >
                    <ArrowRight className="h-5 w-5" />
                    Continue to Next Player
                  </button>
                  <button
                    onClick={actions.clearOutcome}
                    className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/10"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 6 INTERACTIVE TEAM BIDDING PADDLES */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 xl:grid-cols-6">
        {teams.map((team) => {
          const isLeading = leadingTeam?.id === team.id;
          const canAfford = team.remaining_purse >= nextBidAmount;
          const disabled =
            !isAdmin ||
            isPaused ||
            !currentPlayer ||
            currentPlayer.status === 'SOLD' ||
            isLeading ||
            !canAfford;

          return (
            <button
              key={team.id}
              onClick={() => {
                soundFx.bid();
                actions.placeBid(team.id);
              }}
              disabled={disabled}
              className={`stadium-glass group relative flex flex-col justify-between overflow-hidden rounded-2xl p-2.5 text-left transition-all duration-200 sm:p-3.5 ${
                isLeading
                  ? 'ring-2 ring-gold-400 shadow-[0_0_28px_rgba(250,204,21,0.35)] -translate-y-0.5'
                  : !disabled
                  ? 'hover:-translate-y-0.5 hover:border-gold-400/60'
                  : 'opacity-70'
              }`}
              style={{
                borderColor: isLeading ? '#facc15' : `${team.color}55`,
              }}
            >
              <div
                className="absolute inset-x-0 top-0 h-1"
                style={{ backgroundColor: team.color }}
              />

              <div className="flex items-center gap-2 sm:gap-2.5">
                <TeamLogo team={team} size="sm" glowing={isLeading} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-sports text-xs font-bold uppercase leading-tight text-white sm:text-base">
                    {team.name}
                  </div>
                  <div className="text-[10px] font-medium text-slate-400 sm:text-[11px]">
                    Sq: {team.players_count} •{' '}
                    <span
                      className={
                        canAfford ? 'font-bold text-emerald-300' : 'font-bold text-rose-400'
                      }
                    >
                      ₹{team.remaining_purse}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between rounded-xl bg-stadium-950/90 px-2.5 py-1.5 sm:mt-3 sm:px-3 sm:py-2">
                {isLeading ? (
                  <span className="flex w-full items-center justify-center gap-1 font-sports text-xs font-extrabold uppercase tracking-wider text-gold-300 sm:gap-1.5 sm:text-sm">
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    Leading (₹{auction.current_bid})
                  </span>
                ) : !canAfford ? (
                  <span className="w-full text-center font-sports text-[11px] font-bold uppercase tracking-wider text-rose-400 sm:text-xs">
                    Low Purse
                  </span>
                ) : (
                  <>
                    <span className="truncate font-sports text-[11px] font-bold uppercase tracking-wider text-slate-300 group-hover:text-white sm:text-xs">
                      Bid
                    </span>
                    <span className="font-display text-xl font-bold leading-none text-gold-400 sm:text-2xl">
                      ₹{nextBidAmount}
                    </span>
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
