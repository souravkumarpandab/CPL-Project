import React from 'react';
import {
  BarChart3,
  ExternalLink,
  Gavel,
  Home,
  Lock,
  Maximize2,
  Minimize2,
  Settings,
  ShieldCheck,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'live', label: 'Live Auction', shortLabel: 'Auction', icon: Gavel },
  { id: 'teams', label: 'Team Dashboard', shortLabel: 'Teams', icon: Trophy },
  { id: 'players', label: 'Player Pools', shortLabel: 'Players', icon: Users },
  { id: 'stats', label: 'Stats & History', shortLabel: 'Stats', icon: BarChart3 },
  { id: 'admin', label: 'Admin Panel', shortLabel: 'Admin', icon: Settings },
];

export default function Header({
  activeTab,
  setActiveTab,
  settings,
  auctionStatus,
  isAdmin,
  onOpenAuth,
  onLogout,
  muted,
  onToggleMute,
  isFullscreen,
  onToggleFullscreen,
  onOpenProjector,
  sseConnected,
  testResetOnRefresh,
  onToggleTestReset,
}) {
  const statusBadge = {
    ACTIVE: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300',
    PAUSED: 'border-amber-400/50 bg-amber-500/20 text-amber-300',
    IDLE: 'border-slate-500/40 bg-slate-700/30 text-slate-300',
    COMPLETED: 'border-gold-400/50 bg-gold-500/20 text-gold-300',
  }[auctionStatus || 'IDLE'];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-gold-500/20 bg-stadium-950/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-4 sm:py-2.5">
          {/* Brand Masthead */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:flex-initial sm:gap-3">
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border-2 border-gold-400/70 bg-stadium-950 shadow-lg shadow-gold-500/25 sm:h-12 sm:w-12">
              <img
                src="/images/cpl-logo.jpg"
                alt="CPL Deulatara Official Emblem"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h1 className="truncate font-display text-xl font-bold uppercase leading-none tracking-wider text-white sm:text-3xl">
                  {settings?.league_title || 'CHANDAN PREMIER LEAGUE (CPL) – DEULATARA'}
                </h1>
                <span className="shrink-0 rounded-md bg-gradient-to-r from-gold-400 to-amber-500 px-1.5 py-0.5 font-sports text-[10px] font-bold uppercase tracking-wider text-slate-950 sm:px-2 sm:text-xs">
                  {settings?.season_label || 'SEASON 8'}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400 sm:gap-2.5 sm:text-xs">
                <span className="hidden font-semibold italic text-gold-300/90 md:inline">
                  In Loving Memory of Chandan &amp; Liku
                </span>
                <span className="hidden text-slate-600 md:inline">•</span>
                <span className="flex items-center gap-1">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      sseConnected ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'
                    }`}
                  />
                  <span className="hidden sm:inline">
                    {sseConnected ? 'Live Sync Active' : 'Reconnecting...'}
                  </span>
                  <span className="sm:hidden">{sseConnected ? 'Live' : '...'}</span>
                </span>
                <span
                  className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider sm:px-2 sm:text-[10px] ${statusBadge}`}
                >
                  {auctionStatus || 'IDLE'}
                </span>
              </div>
            </div>
          </div>

          {/* Desktop / Tablet Navigation Tabs */}
          <nav className="hidden flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-stadium-900/80 p-1 sm:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-sports text-xs font-semibold uppercase tracking-wide transition-all lg:px-3 lg:text-sm ${
                    active
                      ? 'bg-gradient-to-r from-gold-500 to-amber-400 text-slate-950 shadow-md'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden md:inline">{item.label}</span>
                  <span className="md:hidden">{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>

          {/* Action Utilities */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {isAdmin && onToggleTestReset && (
              <button
                onClick={onToggleTestReset}
                title={
                  testResetOnRefresh
                    ? 'Testing Mode ON: Refreshing browser clears all SOLD/UNSOLD details. Click to switch to Live Mode.'
                    : 'Live Mode: Refreshing browser keeps all auction progress. Click to enable Test Reset on Refresh.'
                }
                className={`hidden items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-bold uppercase lg:flex ${
                  testResetOnRefresh
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                    : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                }`}
              >
                {testResetOnRefresh
                  ? 'Test Refresh: Clear Sold ON'
                  : 'Live Mode: Progress Saved'}
              </button>
            )}

            <button
              onClick={onToggleMute}
              title={muted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
              className="rounded-xl border border-white/10 bg-stadium-900/90 p-2 text-slate-300 hover:border-gold-400/40 hover:text-gold-300"
            >
              {muted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>

            <button
              onClick={onOpenProjector}
              title="Open Audience / Projector Display"
              className="hidden items-center gap-1.5 rounded-xl border border-blue-400/30 bg-blue-500/15 px-3 py-2 text-xs font-semibold text-blue-200 hover:bg-blue-500/25 md:flex"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Projector
            </button>

            <button
              onClick={onToggleFullscreen}
              title="Toggle Full-Screen Presentation Mode"
              className="hidden items-center gap-1.5 rounded-xl border border-gold-400/30 bg-gold-500/10 px-3 py-2 text-xs font-semibold text-gold-300 hover:bg-gold-500/20 sm:flex"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
              <span className="hidden lg:inline">
                {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              </span>
            </button>

            {isAdmin ? (
              <button
                onClick={onLogout}
                title="Click to Lock Admin Controls"
                className="flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30 sm:px-3"
              >
                <ShieldCheck className="h-4 w-4" />
                <span className="hidden sm:inline">Admin Unlocked</span>
                <span className="sm:hidden">Admin</span>
              </button>
            ) : (
              <button
                onClick={onOpenAuth}
                className="flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/20 px-2.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/30 sm:px-3"
              >
                <Lock className="h-4 w-4" />
                <span className="hidden sm:inline">Admin Login</span>
                <span className="sm:hidden">Login</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-gold-500/25 bg-stadium-950/95 px-1 py-1.5 backdrop-blur-xl sm:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-bold uppercase tracking-tight transition ${
                active
                  ? 'bg-gold-500/20 text-gold-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-gold-400' : ''}`} />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
