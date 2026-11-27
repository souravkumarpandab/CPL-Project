import React from 'react';
import {
  ArrowRight,
  ExternalLink,
  Gavel,
  Heart,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import TeamLogo from './TeamLogo';

export default function HomePage({
  snapshot,
  onEnterAuction,
  onViewTeams,
  onOpenProjector,
}) {
  const { settings, teams, stats } = snapshot;
  const marqueeTeams = [...teams, ...teams];

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 px-3 py-4 sm:space-y-8 sm:px-4 sm:py-8">
      {/* MAIN HERO BANNER + TRIBUTE TO CHANDAN & LIKU */}
      <section className="spotlight-stage gold-border-glow relative overflow-hidden rounded-2xl p-4 sm:rounded-3xl sm:p-10">
        <div className="grid grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-12">
          {/* Official Main Banner Logo */}
          <div className="lg:col-span-5">
            <div className="relative mx-auto max-w-xs overflow-hidden rounded-2xl border-2 border-gold-400/80 bg-stadium-950 shadow-[0_0_55px_rgba(250,204,21,0.28)] sm:max-w-md sm:rounded-3xl">
              <img
                src="/images/cpl-logo.jpg"
                alt="Chandan Premier League (CPL) Deulatara Official Banner"
                className="h-auto w-full object-cover"
              />
              <div className="border-t border-gold-400/30 bg-gradient-to-r from-stadium-950 via-stadium-900 to-stadium-950 px-4 py-2 text-center sm:py-2.5">
                <span className="font-sports text-[11px] font-bold uppercase tracking-[0.18em] text-gold-300 sm:text-xs">
                  Official Season 8 Tournament Emblem
                </span>
              </div>
            </div>
          </div>

          {/* Tribute Message & Action Controls */}
          <div className="space-y-4 sm:space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/50 bg-gold-500/15 px-3.5 py-1 font-sports text-[11px] font-bold uppercase tracking-widest text-gold-300 sm:px-4 sm:py-1.5 sm:text-xs">
              <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
              In Loving Memory of Chandan &amp; Liku
            </div>

            <div>
              <h2 className="font-display text-3xl font-bold uppercase leading-none tracking-wide text-white sm:text-6xl xl:text-7xl">
                {settings.league_title || 'CHANDAN PREMIER LEAGUE (CPL) – DEULATARA'}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2 sm:gap-3">
                <span className="rounded-lg bg-gradient-to-r from-gold-400 to-amber-500 px-2.5 py-0.5 font-sports text-xs font-extrabold uppercase tracking-widest text-slate-950 sm:px-3 sm:py-1 sm:text-sm">
                  {settings.season_label || 'SEASON 8'}
                </span>
                <span className="font-display text-xl italic tracking-wide text-gold-300 sm:text-3xl">
                  “Play for the Love... Remember Forever...”
                </span>
              </div>
            </div>

            {/* Dedicated Tribute Card */}
            <div className="stadium-glass rounded-2xl border border-gold-400/30 p-4 sm:p-5">
              <div className="mb-1.5 flex items-center gap-2 font-sports text-xs font-bold uppercase tracking-wider text-gold-300 sm:mb-2 sm:text-sm">
                <Sparkles className="h-4 w-4" />
                Tribute to Chandan &amp; Liku
              </div>
              <p className="text-xs leading-relaxed text-slate-200 sm:text-base">
                Season 8 of the <span className="font-semibold text-white">Chandan Premier League (CPL) – Deulatara</span> is dedicated with deepest love and respect to{' '}
                <span className="font-bold text-gold-300">Chandan</span> and{' '}
                <span className="font-bold text-gold-300">Liku</span>. Their passion for cricket, brotherhood, and unforgettable memories continue to inspire every ball bowled, every boundary hit, and every player stepping onto the field. Gone from our sight, forever alive in our hearts and in the spirit of Deulatara cricket.
              </p>
            </div>

            {/* Quick Tournament Metrics */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
              <div className="rounded-xl border border-white/10 bg-stadium-950/75 p-2.5 sm:p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Franchises
                </div>
                <div className="font-display text-2xl font-bold text-gold-400 sm:text-3xl">
                  {teams.length} Teams
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-stadium-950/75 p-2.5 sm:p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Registered Players
                </div>
                <div className="font-display text-2xl font-bold text-white sm:text-3xl">
                  {stats.total_registered}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-stadium-950/75 p-2.5 sm:p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Team Purse
                </div>
                <div className="font-display text-2xl font-bold text-emerald-400 sm:text-3xl">
                  ₹{settings.default_team_budget || 5000}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-stadium-950/75 p-2.5 sm:p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Base Price
                </div>
                <div className="font-display text-2xl font-bold text-sky-300 sm:text-3xl">
                  ₹{settings.base_price || 50}
                </div>
              </div>
            </div>

            {/* Primary Call-To-Action Buttons */}
            <div className="grid grid-cols-1 gap-2.5 pt-1 sm:flex sm:flex-wrap sm:gap-3">
              <button
                onClick={onEnterAuction}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-500 to-amber-400 px-6 py-3.5 font-sports text-base font-extrabold uppercase tracking-wider text-slate-950 shadow-xl shadow-gold-500/25 transition hover:brightness-110 sm:w-auto"
              >
                <Gavel className="h-5 w-5" />
                Enter Live Auction
                <ArrowRight className="h-5 w-5" />
              </button>

              <div className="grid grid-cols-2 gap-2.5 sm:flex sm:gap-3">
                <button
                  onClick={onViewTeams}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 font-sports text-sm font-bold uppercase tracking-wider text-white transition hover:border-gold-400/50 hover:bg-white/10 sm:px-5 sm:py-3.5 sm:text-base"
                >
                  <Trophy className="h-4 w-4 text-gold-400 sm:h-5 sm:w-5" />
                  Teams
                </button>

                <button
                  onClick={onOpenProjector}
                  className="flex items-center justify-center gap-2 rounded-xl border border-blue-400/35 bg-blue-500/15 px-4 py-3 font-sports text-sm font-bold uppercase tracking-wider text-blue-200 transition hover:bg-blue-500/25 sm:px-5 sm:py-3.5 sm:text-base"
                >
                  <ExternalLink className="h-4 w-4 sm:h-5 sm:w-5" />
                  Projector
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SCROLLING TEAM LOGOS MARQUEE */}
      <section className="stadium-glass overflow-hidden rounded-2xl border border-gold-400/25 py-5 sm:rounded-3xl sm:py-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-gold-400" />
            <h3 className="font-sports text-lg font-bold uppercase tracking-wider text-white sm:text-xl">
              Participating Franchises — Season 8
            </h3>
          </div>
          <span className="text-[11px] font-medium text-slate-400 sm:text-xs">
            Tap any team to inspect squad &amp; purse
          </span>
        </div>

        <div className="marquee-wrapper relative w-full overflow-hidden">
          <div className="animate-team-marquee gap-3.5 px-3 sm:gap-5">
            {marqueeTeams.map((team, idx) => (
              <button
                key={`${team.id}-${idx}`}
                onClick={onViewTeams}
                className="group relative flex w-56 shrink-0 flex-col items-center overflow-hidden rounded-2xl border bg-stadium-950/85 p-3.5 text-center transition-transform duration-300 hover:-translate-y-1 sm:w-72 sm:p-5"
                style={{
                  borderColor: `${team.color}66`,
                  boxShadow: `0 0 24px ${team.color}1a`,
                }}
              >
                <div
                  className="absolute inset-x-0 top-0 h-1.5"
                  style={{ backgroundColor: team.color }}
                />

                <div className="relative h-24 w-full overflow-hidden rounded-xl border border-white/10 bg-black p-2 sm:h-32">
                  {team.logo_url ? (
                    <img
                      src={team.logo_url}
                      alt={team.name}
                      className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <TeamLogo team={team} size="xl" glowing />
                    </div>
                  )}
                </div>

                <div className="mt-3 w-full">
                  <div className="truncate font-display text-xl font-bold uppercase tracking-wide text-white sm:text-2xl">
                    {team.name}
                  </div>
                  <div className="mt-1 flex items-center justify-center gap-2 text-[11px] text-slate-300 sm:gap-3 sm:text-xs">
                    <span className="rounded bg-white/10 px-1.5 py-0.5 font-bold text-gold-300 sm:px-2">
                      {team.short_name}
                    </span>
                    <span>₹{team.remaining_purse}</span>
                    <span>• {team.players_count} Pl</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* CATEGORY POOLS SUMMARY */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.category_stats.map((cat) => (
          <button
            key={cat.category}
            onClick={onEnterAuction}
            className="stadium-glass group flex items-center justify-between rounded-2xl border border-white/10 p-5 text-left transition hover:border-gold-400/50"
          >
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-gold-300">
                Category Pool
              </div>
              <div className="mt-1 font-display text-3xl font-bold uppercase text-white group-hover:text-gold-300">
                {cat.category}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {cat.remaining} Available • {cat.sold} Sold • {cat.unsold} Unsold
              </div>
            </div>
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-gold-400/30 bg-gold-500/10 font-display text-3xl font-bold text-gold-400">
              {cat.total}
            </div>
          </button>
        ))}
      </section>
    </div>
  );
}
