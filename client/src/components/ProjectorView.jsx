import React, { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { ArrowLeft, Flame, Gavel, Maximize2, Sparkles, Trophy } from 'lucide-react';
import PlayerPhoto from './PlayerPhoto';
import TeamLogo from './TeamLogo';

export default function ProjectorView({ snapshot, onExit }) {
  const { auction, teams, settings } = snapshot;
  const currentPlayer = auction.current_player;
  const leadingTeam = auction.leading_team;
  const lastOutcome = auction.last_outcome;
  const prevTs = useRef(null);

  useEffect(() => {
    if (lastOutcome?.timestamp && lastOutcome.timestamp !== prevTs.current) {
      prevTs.current = lastOutcome.timestamp;
      if (lastOutcome.type === 'SOLD') {
        confetti({
          particleCount: 140,
          spread: 95,
          origin: { y: 0.55 },
        });
      }
    }
  }, [lastOutcome]);

  const basePrice = currentPlayer?.base_price || settings.base_price || 50;

  return (
    <div className="spotlight-stage flex min-h-screen flex-col justify-between p-4 sm:p-6">
      {/* Top Broadcast Masthead */}
      <div className="flex items-center justify-between border-b border-gold-400/20 pb-3">
        <div className="flex items-center gap-3.5">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 border-gold-400/80 shadow-lg shadow-gold-500/25">
            <img
              src="/images/cpl-logo.jpg"
              alt="CPL Deulatara Official Emblem"
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold uppercase tracking-wider text-white sm:text-4xl">
              {settings.league_title} •{' '}
              <span className="text-gold-400">{settings.season_label}</span>
            </h1>
            <p className="font-sports text-sm font-semibold uppercase tracking-widest text-slate-300">
              <span className="text-gold-300">In Loving Memory of Chandan &amp; Liku</span> •{' '}
              {auction.selected_category} •{' '}
              {auction.round_mode === 'UNSOLD' ? 'Unsold Round' : 'Main Round'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => document.documentElement.requestFullscreen?.()}
            className="flex items-center gap-1.5 rounded-xl border border-gold-400/40 bg-gold-500/15 px-3 py-2 text-xs font-bold uppercase text-gold-300 hover:bg-gold-500/25"
          >
            <Maximize2 className="h-4 w-4" />
            Fullscreen
          </button>
          <button
            onClick={onExit}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold uppercase text-slate-200 hover:bg-white/15"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Console
          </button>
        </div>
      </div>

      {/* Main Hero Display */}
      {currentPlayer ? (
        <div
          key={currentPlayer.id}
          className="animate-card-enter relative my-4 grid flex-1 grid-cols-1 items-center gap-8 lg:grid-cols-12"
        >
          <div className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-3xl border-2 border-gold-400/70 bg-stadium-950 shadow-[0_0_60px_rgba(234,179,8,0.2)]">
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
                className="h-[38vh] min-h-[240px] w-full sm:h-[62vh] sm:min-h-[400px]"
              />
              <div className="absolute left-5 top-5 rounded-xl border border-gold-400/50 bg-black/80 px-4 py-1.5 font-display text-3xl font-bold text-gold-300">
                {currentPlayer.serial_no}
              </div>
              <div className="absolute right-5 top-5 rounded-xl border border-amber-400/60 bg-black/80 px-4 py-1.5 font-sports text-base font-extrabold uppercase tracking-widest text-gold-300">
                {currentPlayer.status.replace('_', ' ')}
              </div>
            </div>
          </div>

          <div className="space-y-6 lg:col-span-5">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-gold-400/40 bg-gold-500/20 px-4 py-1 font-sports text-sm font-bold uppercase tracking-widest text-gold-300">
                <Sparkles className="h-4 w-4" />
                {currentPlayer.category}
              </span>
              <h2 className="mt-3 font-display text-4xl font-bold uppercase leading-none text-white sm:text-6xl lg:text-7xl">
                {currentPlayer.full_name}
              </h2>
              <div className="mt-3 flex flex-wrap gap-4 text-lg font-semibold text-slate-300">
                {currentPlayer.age && <span>Age: {currentPlayer.age} yrs</span>}
                <span>•</span>
                <span className="text-gold-300">Base Price: ₹{basePrice}</span>
              </div>
            </div>

            <div className="stadium-glass gold-border-glow rounded-3xl p-6">
              <div className="font-sports text-sm font-bold uppercase tracking-widest text-slate-400">
                {currentPlayer.status === 'SOLD'
                  ? 'Final Sold Price'
                  : leadingTeam
                  ? 'Current Highest Bid'
                  : 'Opening Bid'}
              </div>
              <div
                key={auction.current_bid}
                className="animate-bid-pop font-display text-6xl font-bold leading-none text-gold-400 sm:text-8xl lg:text-9xl"
              >
                ₹
                {currentPlayer.status === 'SOLD'
                  ? currentPlayer.sold_price
                  : auction.current_bid}
              </div>

              <div className="mt-5 border-t border-white/10 pt-5">
                {leadingTeam ? (
                  <div className="flex items-center gap-4">
                    <TeamLogo team={leadingTeam} size="xl" glowing />
                    <div>
                      <div className="text-xs font-bold uppercase tracking-widest text-slate-400">
                        Leading Franchise
                      </div>
                      <div className="font-display text-4xl font-bold uppercase text-white">
                        {leadingTeam.name}
                      </div>
                    </div>
                    <Flame className="ml-auto h-10 w-10 text-gold-400 animate-pulse" />
                  </div>
                ) : (
                  <div className="flex items-center gap-3 text-slate-400">
                    <Gavel className="h-7 w-7" />
                    <span className="font-sports text-xl uppercase tracking-wider">
                      Bidding Open at ₹{basePrice}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="my-auto text-center font-display text-5xl uppercase text-gold-300">
          Waiting for Next Player Selection
        </div>
      )}

      {/* Bottom 6-Team Live Purse Ticker */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {teams.map((t) => {
          const isLead = leadingTeam?.id === t.id;
          return (
            <div
              key={t.id}
              className={`stadium-glass flex items-center gap-3 rounded-2xl p-3 ${
                isLead ? 'ring-2 ring-gold-400' : ''
              }`}
              style={{ borderColor: isLead ? '#facc15' : `${t.color}55` }}
            >
              <TeamLogo team={t} size="md" glowing={isLead} />
              <div className="min-w-0">
                <div className="truncate font-sports text-sm font-bold uppercase text-white">
                  {t.name}
                </div>
                <div className="font-display text-2xl font-bold leading-none text-gold-400">
                  ₹{t.remaining_purse}
                </div>
                <div className="text-[10px] text-slate-400">
                  {t.players_count} Players
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* SOLD / UNSOLD Overlay */}
      {lastOutcome && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6 backdrop-blur-md">
          <div className="animate-sold-slam stadium-glass gold-border-glow max-w-2xl rounded-3xl p-8 text-center">
            <div className="mx-auto mb-4 h-44 w-44 overflow-hidden rounded-2xl border-2 border-gold-400">
              <PlayerPhoto
                photoUrl={lastOutcome.photo_url}
                name={lastOutcome.player_name}
                serialNo={lastOutcome.serial_no}
                className="h-full w-full"
              />
            </div>
            <div
              className={`inline-block rounded-2xl border-4 px-10 py-1 font-display text-7xl font-bold uppercase tracking-widest ${
                lastOutcome.type === 'SOLD'
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                  : 'border-rose-400 bg-rose-500/20 text-rose-300'
              }`}
            >
              {lastOutcome.type === 'SOLD' ? 'SOLD!' : 'UNSOLD'}
            </div>
            <h3 className="mt-4 font-display text-5xl font-bold uppercase text-white">
              {lastOutcome.player_name}
            </h3>
            {lastOutcome.type === 'SOLD' && (
              <div className="mt-5 flex items-center justify-center gap-5">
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
                <span className="font-display text-4xl uppercase text-white">
                  {lastOutcome.team_name}
                </span>
                <span className="font-display text-5xl font-bold text-gold-400">
                  ₹{lastOutcome.sold_price}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
