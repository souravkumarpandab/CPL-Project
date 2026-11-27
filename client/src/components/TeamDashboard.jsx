import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Edit3,
  Save,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import PlayerPhoto from './PlayerPhoto';
import TeamLogo from './TeamLogo';

const CATEGORIES = [
  'Batsman',
  'Bowler',
  'All-Rounder',
  'Wicket Keeper Batsman',
];

export default function TeamDashboard({
  snapshot,
  isAdmin,
  onUpdateTeam,
  onUploadLogo,
}) {
  const { teams } = snapshot;
  const [expandedTeamId, setExpandedTeamId] = useState(null);
  const [editingTeam, setEditingTeam] = useState(null);
  const [formState, setFormState] = useState({});
  const [saving, setSaving] = useState(false);

  function openEdit(team) {
    setEditingTeam(team);
    setFormState({
      name: team.name,
      short_name: team.short_name,
      color: team.color,
      initial_budget: team.initial_budget,
    });
  }

  async function saveEdit(e) {
    e.preventDefault();
    if (!editingTeam) return;
    setSaving(true);
    try {
      await onUpdateTeam(editingTeam.id, formState);
      setEditingTeam(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-4xl font-bold uppercase tracking-wider text-white">
            Participating Teams & Squads
          </h2>
          <p className="text-sm text-slate-400">
            Live purse tracking, category balance, and purchased player rosters across all 6 franchises.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {teams.map((team) => {
          const pctRemaining =
            team.initial_budget > 0
              ? Math.max(0, Math.min(100, (team.remaining_purse / team.initial_budget) * 100))
              : 0;
          const isExpanded = expandedTeamId === team.id;

          return (
            <div
              key={team.id}
              className="stadium-glass relative flex flex-col overflow-hidden rounded-2xl border transition-all"
              style={{ borderColor: `${team.color}55` }}
            >
              <div
                className="h-1.5 w-full"
                style={{ backgroundColor: team.color }}
              />

              <div className="p-5">
                {/* Team Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="relative">
                      <TeamLogo team={team} size="lg" glowing />
                      {isAdmin && (
                        <label
                          title="Upload Team Logo"
                          className="absolute -bottom-1 -right-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-stadium-950 text-gold-300 shadow hover:bg-gold-500 hover:text-slate-950"
                        >
                          <Camera className="h-3.5 w-3.5" />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) onUploadLogo(team.id, file);
                            }}
                          />
                        </label>
                      )}
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                        Slot #{team.slot} • {team.short_name}
                      </span>
                      <h3 className="font-display text-3xl font-bold uppercase leading-none text-white">
                        {team.name}
                      </h3>
                    </div>
                  </div>

                  {isAdmin && (
                    <button
                      onClick={() => openEdit(team)}
                      className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-300 hover:border-gold-400/50 hover:text-gold-300"
                      title="Edit Team Details"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {/* Budget & Purse Bar */}
                <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-stadium-950/70 p-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">
                      Initial Budget
                    </div>
                    <div className="font-display text-2xl font-bold text-slate-200">
                      ₹{team.initial_budget}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">
                      Total Spent
                    </div>
                    <div className="font-display text-2xl font-bold text-amber-400">
                      ₹{team.spent}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-emerald-300">
                      Remaining
                    </div>
                    <div className="font-display text-2xl font-bold text-emerald-400">
                      ₹{team.remaining_purse}
                    </div>
                  </div>
                </div>

                <div className="mt-2.5">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-stadium-950">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pctRemaining}%`,
                        backgroundColor: team.color,
                      }}
                    />
                  </div>
                </div>

                {/* Category-wise Player Count */}
                <div className="mt-4 grid grid-cols-4 gap-1.5 text-center">
                  {CATEGORIES.map((cat) => {
                    const short =
                      cat === 'Wicket Keeper Batsman'
                        ? 'WK'
                        : cat === 'All-Rounder'
                        ? 'AR'
                        : cat === 'Batsman'
                        ? 'BAT'
                        : 'BWL';
                    return (
                      <div
                        key={cat}
                        className="rounded-lg border border-white/5 bg-stadium-950/60 py-1.5"
                      >
                        <div className="text-[10px] font-bold text-slate-400">
                          {short}
                        </div>
                        <div className="font-display text-xl font-bold leading-none text-white">
                          {team.category_counts?.[cat] || 0}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Squad Toggle */}
                <button
                  onClick={() =>
                    setExpandedTeamId(isExpanded ? null : team.id)
                  }
                  className="mt-4 flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 hover:bg-white/10"
                >
                  <span className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-gold-400" />
                    Purchased Squad ({team.players_count})
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>

                {/* Squad List */}
                {isExpanded && (
                  <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                    {team.squad?.length ? (
                      team.squad.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center gap-3 rounded-xl border border-white/10 bg-stadium-950/80 p-2"
                        >
                          <PlayerPhoto
                            photoUrl={p.photo_url}
                            name={p.full_name}
                            serialNo={p.serial_no}
                            faceCx={p.face_cx}
                            faceCy={p.face_cy}
                            faceZoom={p.face_zoom}
                            fitMode={p.face_fit_mode}
                            className="h-11 w-11 shrink-0 rounded-lg"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-sports text-sm font-bold uppercase text-white">
                              {p.full_name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {p.serial_no} • {p.category}
                              {p.age ? ` • ${p.age}y` : ''}
                            </div>
                          </div>
                          <div className="font-display text-2xl font-bold text-gold-400">
                            ₹{p.sold_price}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="rounded-xl border border-dashed border-white/10 py-4 text-center text-xs text-slate-400">
                        No players purchased yet.
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Team Modal */}
      {editingTeam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={saveEdit}
            className="stadium-glass gold-border-glow w-full max-w-md space-y-4 rounded-2xl p-6"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-sports text-xl font-bold uppercase text-white">
                Edit Team {editingTeam.slot}
              </h3>
              <button
                type="button"
                onClick={() => setEditingTeam(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-300">
                Team Name
              </label>
              <input
                type="text"
                required
                value={formState.name}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, name: e.target.value }))
                }
                className="w-full rounded-xl border border-white/15 bg-stadium-950 px-3 py-2 text-sm text-white outline-none focus:border-gold-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-300">
                  Short Code
                </label>
                <input
                  type="text"
                  maxLength={5}
                  required
                  value={formState.short_name}
                  onChange={(e) =>
                    setFormState((s) => ({
                      ...s,
                      short_name: e.target.value.toUpperCase(),
                    }))
                  }
                  className="w-full rounded-xl border border-white/15 bg-stadium-950 px-3 py-2 text-sm text-white outline-none focus:border-gold-400"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-300">
                  Team Accent Color
                </label>
                <input
                  type="color"
                  value={formState.color}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, color: e.target.value }))
                  }
                  className="h-10 w-full cursor-pointer rounded-xl border border-white/15 bg-stadium-950 p-1"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-300">
                Total Auction Budget (₹)
              </label>
              <div className="relative">
                <Wallet className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gold-400" />
                <input
                  type="number"
                  min={0}
                  required
                  value={formState.initial_budget}
                  onChange={(e) =>
                    setFormState((s) => ({
                      ...s,
                      initial_budget: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-white/15 bg-stadium-950 py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-gold-400"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTeam(null)}
                className="rounded-xl border border-white/15 px-4 py-2 text-sm text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-1.5 rounded-xl bg-gold-500 px-5 py-2 text-sm font-bold text-slate-950 hover:brightness-110"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
