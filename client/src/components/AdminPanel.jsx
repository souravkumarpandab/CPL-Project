import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Database,
  Download,
  FileSpreadsheet,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  ScanFace,
  Shield,
  Shuffle,
  Sparkles,
  Undo2,
  Upload,
} from 'lucide-react';
import TeamLogo from './TeamLogo';

export default function AdminPanel({
  snapshot,
  isAdmin,
  onOpenAuth,
  actions,
  onUploadExcel,
  onRefreshExcel,
  onCachePhotos,
  onDetectFaces,
  onUploadBatchPhotos,
  onLoadDemo,
  onUpdateSettings,
  onUpdateTeam,
  onUploadLogo,
  testResetOnRefresh,
  onToggleTestReset,
}) {
  const { settings, teams, auction, stats } = snapshot;
  const [excelResult, setExcelResult] = useState(null);
  const [photoCacheResult, setPhotoCacheResult] = useState(null);
  const [busy, setBusy] = useState('');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetClearPlayers, setResetClearPlayers] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    base_price: settings.base_price,
    bid_increment: settings.bid_increment,
    default_team_budget: settings.default_team_budget,
    league_title: settings.league_title,
    season_label: settings.season_label,
    new_admin_passcode: '',
  });

  useEffect(() => {
    setSettingsForm((prev) => ({
      ...prev,
      base_price: settings.base_price,
      bid_increment: settings.bid_increment,
      default_team_budget: settings.default_team_budget,
      league_title: settings.league_title,
      season_label: settings.season_label,
    }));
  }, [
    settings.base_price,
    settings.bid_increment,
    settings.default_team_budget,
    settings.league_title,
    settings.season_label,
  ]);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="stadium-glass gold-border-glow rounded-3xl p-8 text-center">
          <Lock className="mx-auto h-12 w-12 text-gold-400" />
          <h2 className="mt-4 font-display text-4xl font-bold uppercase text-white">
            Administrator Access Required
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Unlock administrator mode to import Excel registrations, manage team logos & budgets, and control the live auction.
          </p>
          <button
            onClick={onOpenAuth}
            className="mt-6 rounded-xl bg-gradient-to-r from-gold-500 to-amber-400 px-6 py-3 font-sports text-sm font-bold uppercase tracking-wider text-slate-950"
          >
            Unlock Admin Panel
          </button>
        </div>
      </div>
    );
  }

  async function runBusy(key, fn) {
    setBusy(key);
    try {
      await fn();
    } catch {
      // Error toast is already displayed by parent wrapper
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-4xl font-bold uppercase tracking-wider text-white">
            Administrator Control Center
          </h2>
          <p className="text-sm text-slate-400">
            Excel registration import, offline photo caching, auction rules, and 6-team configuration.
          </p>
        </div>

        <a
          href="/api/excel/export"
          className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 font-sports text-sm font-bold uppercase text-slate-950 hover:brightness-110"
        >
          <Download className="h-4 w-4" />
          Export Auction Results (.xlsx)
        </a>
      </div>

      {/* SECTION 1: EXCEL DATA INTEGRATION & OFFLINE PHOTO CACHE */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="stadium-glass rounded-2xl border border-gold-400/25 p-5">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-6 w-6 text-emerald-400" />
            <h3 className="font-sports text-xl font-bold uppercase text-white">
              1. Excel Player Registration Import
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Supports <code className="text-gold-300">Full Name</code>,{' '}
            <code className="text-gold-300">Mobile Number</code>,{' '}
            <code className="text-gold-300">Age</code>,{' '}
            <code className="text-gold-300">Select Your Player Type</code>, and{' '}
            <code className="text-gold-300">Upload Your Recent Photograph</code>. Duplicates are skipped automatically.
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-gold-500 to-amber-400 px-4 py-2.5 font-sports text-sm font-bold uppercase text-slate-950 hover:brightness-110">
              <Upload className="h-4 w-4" />
              {busy === 'upload' ? 'Importing...' : 'Upload Excel (.xlsx)'}
              <input
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  runBusy('upload', async () => {
                    const res = await onUploadExcel(f);
                    setExcelResult(res.summary);
                  });
                }}
              />
            </label>

            <button
              disabled={busy === 'refresh'}
              onClick={() =>
                runBusy('refresh', async () => {
                  const res = await onRefreshExcel();
                  setExcelResult(res.summary);
                })
              }
              className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 font-sports text-sm font-bold uppercase text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${busy === 'refresh' ? 'animate-spin' : ''}`}
              />
              Refresh From Server File
            </button>

            {stats.total_registered === 0 && (
              <button
                disabled={busy === 'demo'}
                onClick={() => runBusy('demo', onLoadDemo)}
                className="flex items-center gap-2 rounded-xl border border-blue-400/40 bg-blue-500/15 px-4 py-2.5 font-sports text-sm font-bold uppercase text-blue-200 hover:bg-blue-500/25"
              >
                <Sparkles className="h-4 w-4" />
                Load Demo Players (Dry Run)
              </button>
            )}
          </div>

          {excelResult && (
            <div className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-100">
              <div className="font-bold">
                Imported {excelResult.imported} new players from{' '}
                {excelResult.sourceName}
              </div>
              <div className="mt-1 text-emerald-200/80">
                Total in DB: {excelResult.totalPlayers} • Updated:{' '}
                {excelResult.updated || 0} • Duplicates skipped:{' '}
                {excelResult.duplicatesSkipped} • Invalid rows:{' '}
                {excelResult.invalidSkipped}
              </div>
            </div>
          )}

          <div className="mt-4 border-t border-white/10 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase text-slate-200">
                  Player Photos &amp; Automatic Face Detection
                </div>
                <div className="text-[11px] text-slate-400">
                  Cache Google Drive photos offline, batch-upload local photos (named by Player Name / Serial / Drive ID), and auto-detect faces.
                </div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                disabled={busy === 'cache'}
                onClick={() =>
                  runBusy('cache', async () => {
                    const res = await onCachePhotos();
                    setPhotoCacheResult(res);
                  })
                }
                className="flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3.5 py-2 font-sports text-xs font-bold uppercase text-sky-200 hover:bg-sky-500/25"
              >
                <Database className="h-4 w-4" />
                {busy === 'cache' ? 'Caching & Detecting...' : 'Cache Drive Photos & Detect Faces'}
              </button>

              <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 font-sports text-xs font-bold uppercase text-emerald-200 hover:bg-emerald-500/25">
                <Upload className="h-4 w-4" />
                {busy === 'batchPhotos' ? 'Uploading...' : 'Batch Upload Player Photos'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = e.target.files;
                    if (!files?.length) return;
                    const list = Array.from(files);
                    e.target.value = '';
                    runBusy('batchPhotos', async () => {
                      const res = await onUploadBatchPhotos(list);
                      setPhotoCacheResult({
                        cachedCount: res.matched,
                        total: res.uploaded,
                        failedCount: res.uploaded - res.matched,
                        facesDetected: res.facesDetected,
                      });
                    });
                  }}
                />
              </label>

              <button
                disabled={busy === 'detect'}
                onClick={() =>
                  runBusy('detect', async () => {
                    const res = await onDetectFaces();
                    setPhotoCacheResult({
                      cachedCount: res.matchedLocal,
                      total: res.total,
                      failedCount: 0,
                      facesDetected: res.facesDetected,
                    });
                  })
                }
                className="flex items-center gap-1.5 rounded-xl border border-gold-400/40 bg-gold-500/15 px-3.5 py-2 font-sports text-xs font-bold uppercase text-gold-300 hover:bg-gold-500/25"
              >
                <ScanFace className="h-4 w-4" />
                {busy === 'detect' ? 'Detecting Faces...' : 'Run Face Detection'}
              </button>
            </div>
            {photoCacheResult && (
              <div className="mt-2 text-xs text-sky-300">
                Matched/Cached: {photoCacheResult.cachedCount} / {photoCacheResult.total}{' '}
                • Faces Detected: {photoCacheResult.facesDetected ?? 0}
                {photoCacheResult.failedCount > 0 &&
                  ` (${photoCacheResult.failedCount} Drive links private — share folder as "Anyone with the link" or use Batch Upload)`}
              </div>
            )}
          </div>
        </div>

        {/* SECTION 2: AUCTION CONTROL & SETTINGS */}
        <div className="stadium-glass space-y-4 rounded-2xl border border-white/10 p-5">
          <div className="flex items-center gap-2.5">
            <Shield className="h-6 w-6 text-gold-400" />
            <h3 className="font-sports text-xl font-bold uppercase text-white">
              2. Live Auction Master Controls
            </h3>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={
                auction.status === 'ACTIVE'
                  ? actions.pauseAuction
                  : actions.startAuction
              }
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 font-sports text-xs font-bold uppercase ${
                auction.status === 'ACTIVE'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                  : 'bg-emerald-500 text-slate-950'
              }`}
            >
              {auction.status === 'ACTIVE' ? (
                <>
                  <Pause className="h-4 w-4" /> Pause Auction
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" /> Start / Resume Auction
                </>
              )}
            </button>

            <button
              onClick={actions.drawSix}
              className="flex items-center gap-1.5 rounded-xl border border-gold-400/40 bg-gold-500/15 px-4 py-2 font-sports text-xs font-bold uppercase text-gold-300"
            >
              <Shuffle className="h-4 w-4" /> Shuffle 6 Players
            </button>

            <button
              onClick={actions.undo}
              disabled={!auction.can_undo}
              className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 font-sports text-xs font-bold uppercase text-slate-200 disabled:opacity-40"
            >
              <Undo2 className="h-4 w-4" /> Undo Last Action
            </button>

            <button
              onClick={() => setResetConfirmOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 font-sports text-xs font-bold uppercase text-rose-300 hover:bg-rose-500/25"
            >
              <RotateCcw className="h-4 w-4" /> Reset Auction
            </button>

            {onToggleTestReset && (
              <button
                onClick={onToggleTestReset}
                className={`flex items-center gap-1.5 rounded-xl border px-4 py-2 font-sports text-xs font-bold uppercase ${
                  testResetOnRefresh
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                }`}
              >
                {testResetOnRefresh
                  ? 'Test Refresh: Clear Sold ON'
                  : 'Live Mode: Progress Saved'}
              </button>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runBusy('settings', async () => {
                await onUpdateSettings(settingsForm);
                setSettingsForm((s) => ({ ...s, new_admin_passcode: '' }));
              });
            }}
            className="grid grid-cols-1 gap-3 border-t border-white/10 pt-4 sm:grid-cols-3"
          >
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-400">
                Base Price (₹)
              </label>
              <input
                type="number"
                min={1}
                value={settingsForm.base_price}
                onChange={(e) =>
                  setSettingsForm((s) => ({ ...s, base_price: e.target.value }))
                }
                className="w-full rounded-xl border border-white/15 bg-stadium-950 px-3 py-2 text-sm text-white outline-none focus:border-gold-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-400">
                Bid Increment (₹)
              </label>
              <input
                type="number"
                min={1}
                value={settingsForm.bid_increment}
                onChange={(e) =>
                  setSettingsForm((s) => ({
                    ...s,
                    bid_increment: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-white/15 bg-stadium-950 px-3 py-2 text-sm text-white outline-none focus:border-gold-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-400">
                New Admin Passcode
              </label>
              <input
                type="password"
                placeholder="Leave blank to keep"
                value={settingsForm.new_admin_passcode}
                onChange={(e) =>
                  setSettingsForm((s) => ({
                    ...s,
                    new_admin_passcode: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-white/15 bg-stadium-950 px-3 py-2 text-sm text-white outline-none focus:border-gold-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-400">
                League Header Title
              </label>
              <input
                type="text"
                value={settingsForm.league_title}
                onChange={(e) =>
                  setSettingsForm((s) => ({ ...s, league_title: e.target.value }))
                }
                className="w-full rounded-xl border border-white/15 bg-stadium-950 px-3 py-2 text-sm text-white outline-none focus:border-gold-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-400">
                Default Team Budget (₹)
              </label>
              <input
                type="number"
                min={0}
                value={settingsForm.default_team_budget}
                onChange={(e) =>
                  setSettingsForm((s) => ({
                    ...s,
                    default_team_budget: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-white/15 bg-stadium-950 px-3 py-2 text-sm text-white outline-none focus:border-gold-400"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-3">
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(settingsForm.apply_budget_to_all)}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      apply_budget_to_all: e.target.checked,
                    }))
                  }
                />
                Apply Default Team Budget to all 6 teams now
              </label>
              <button
                type="submit"
                disabled={busy === 'settings'}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-gold-500 px-5 py-2 font-sports text-sm font-bold uppercase text-slate-950 hover:brightness-110"
              >
                <Save className="h-4 w-4" />
                Save Settings
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* SECTION 3: 6 TEAM LOGOS & PROFILES */}
      <div className="stadium-glass rounded-2xl p-5">
        <h3 className="mb-4 font-sports text-xl font-bold uppercase tracking-wider text-white">
          3. Six Participating Team Profiles & Logos
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {teams.map((t) => (
            <TeamQuickEditor
              key={t.id}
              team={t}
              onSave={(payload) => onUpdateTeam(t.id, payload)}
              onUploadLogo={(file) => onUploadLogo(t.id, file)}
            />
          ))}
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {resetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="stadium-glass w-full max-w-md rounded-2xl border border-rose-500/50 p-6">
            <div className="flex items-center gap-3 text-rose-400">
              <AlertTriangle className="h-7 w-7" />
              <h3 className="font-sports text-xl font-bold uppercase text-white">
                Confirm Auction Reset
              </h3>
            </div>
            <p className="mt-3 text-sm text-slate-300">
              This will restore all 6 teams’ purses to their initial budgets, clear all bid history, and reset all players back to AVAILABLE.
            </p>
            <label className="mt-4 flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={resetClearPlayers}
                onChange={(e) => setResetClearPlayers(e.target.checked)}
                className="rounded border-white/20"
              />
              Also delete all imported players (start from an empty player list)
            </label>
            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setResetConfirmOpen(false)}
                className="rounded-xl border border-white/15 px-4 py-2 text-sm text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await actions.resetAuction(resetClearPlayers);
                  setResetConfirmOpen(false);
                }}
                className="rounded-xl bg-rose-600 px-5 py-2 text-sm font-bold text-white hover:bg-rose-500"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TeamQuickEditor({ team, onSave, onUploadLogo }) {
  const [name, setName] = useState(team.name);
  const [shortName, setShortName] = useState(team.short_name);
  const [budget, setBudget] = useState(team.initial_budget);
  const [color, setColor] = useState(team.color);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(team.name);
    setShortName(team.short_name);
    setBudget(team.initial_budget);
    setColor(team.color);
  }, [team.name, team.short_name, team.initial_budget, team.color]);

  return (
    <div
      className="rounded-xl border bg-stadium-950/75 p-4"
      style={{ borderColor: `${team.color}44` }}
    >
      <div className="flex items-center gap-3">
        <div className="relative">
          <TeamLogo team={team} size="md" glowing />
          <label className="absolute -bottom-1 -right-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-stadium-900 text-gold-300 hover:bg-gold-500 hover:text-slate-950">
            <Camera className="h-3 w-3" />
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadLogo(f);
              }}
            />
          </label>
        </div>
        <div className="flex-1 space-y-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-stadium-900 px-2.5 py-1.5 text-sm font-semibold text-white outline-none focus:border-gold-400"
          />
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              maxLength={5}
              value={shortName}
              onChange={(e) => setShortName(e.target.value.toUpperCase())}
              className="w-16 rounded-lg border border-white/10 bg-stadium-900 px-2 py-1 text-xs font-bold text-white outline-none focus:border-gold-400 sm:w-20"
            />
            <input
              type="number"
              min={0}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="w-20 rounded-lg border border-white/10 bg-stadium-900 px-2 py-1 text-xs text-gold-300 outline-none focus:border-gold-400 sm:w-24"
            />
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-7 w-8 cursor-pointer rounded border border-white/10 bg-transparent"
            />
            <button
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await onSave({
                    name,
                    short_name: shortName,
                    initial_budget: budget,
                    color,
                  });
                } finally {
                  setSaving(false);
                }
              }}
              className="ml-auto rounded-lg bg-gold-500 px-3 py-1 text-xs font-bold text-slate-950 hover:brightness-110"
            >
              {saving ? '...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
