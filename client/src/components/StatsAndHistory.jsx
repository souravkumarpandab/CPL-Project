import React from 'react';
import {
  Award,
  Download,
  History,
  IndianRupee,
  TrendingUp,
  Users,
} from 'lucide-react';
import TeamLogo from './TeamLogo';

export default function StatsAndHistory({ snapshot }) {
  const { stats, teams, transactions } = snapshot;
  const maxTeamSpend = Math.max(1, ...teams.map((t) => t.spent || 0));

  const kpis = [
    {
      label: 'Total Registered',
      value: stats.total_registered,
      color: 'text-white',
    },
    {
      label: 'Total Auctioned',
      value: stats.total_auctioned,
      color: 'text-sky-300',
    },
    {
      label: 'Total Sold',
      value: stats.total_sold,
      color: 'text-emerald-400',
    },
    {
      label: 'Total Unsold',
      value: stats.total_unsold,
      color: 'text-rose-400',
    },
    {
      label: 'Remaining Pool',
      value: stats.total_remaining,
      color: 'text-amber-300',
    },
    {
      label: 'Total Spending',
      value: `₹${stats.total_spending}`,
      color: 'text-gold-400',
    },
  ];

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-4xl font-bold uppercase tracking-wider text-white">
            Live Auction Statistics & History
          </h2>
          <p className="text-sm text-slate-400">
            Real-time analytics, category breakdown, team spending, and complete bid log.
          </p>
        </div>

        <a
          href="/api/excel/export"
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 px-5 py-2.5 font-sports text-sm font-bold uppercase tracking-wider text-slate-950 shadow-lg hover:brightness-110"
        >
          <Download className="h-4 w-4" />
          Export Results (.xlsx)
        </a>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="stadium-glass rounded-2xl border border-white/10 p-4"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {k.label}
            </div>
            <div className={`mt-1 font-display text-4xl font-bold ${k.color}`}>
              {k.value}
            </div>
          </div>
        ))}
      </div>

      {/* Highest Sale + Team Spending */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="stadium-glass rounded-2xl p-5 lg:col-span-7">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-gold-400" />
            <h3 className="font-sports text-lg font-bold uppercase tracking-wider text-white">
              Team-Wise Spending
            </h3>
          </div>
          <div className="space-y-3.5">
            {teams.map((t) => {
              const pct = Math.round(((t.spent || 0) / maxTeamSpend) * 100);
              return (
                <div key={t.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <TeamLogo team={t} size="xs" />
                      <span className="font-sports text-sm font-bold uppercase text-white">
                        {t.name}
                      </span>
                      <span className="text-slate-400">
                        ({t.players_count} players)
                      </span>
                    </div>
                    <span className="font-display text-xl font-bold text-gold-400">
                      ₹{t.spent} / ₹{t.initial_budget}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-stadium-950">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: t.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Category-wise Stats + Top Buy */}
        <div className="space-y-5 lg:col-span-5">
          {stats.highest_sale && (
            <div className="stadium-glass gold-border-glow flex items-center justify-between rounded-2xl p-5">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-gold-300">
                  <Award className="h-4 w-4" />
                  Top Acquisition So Far
                </div>
                <div className="mt-1 font-display text-3xl font-bold uppercase text-white">
                  {stats.highest_sale.full_name}
                </div>
                <div className="text-xs text-slate-300">
                  {stats.highest_sale.category} • Bought by{' '}
                  <span className="font-bold text-gold-300">
                    {stats.highest_sale.sold_team_name}
                  </span>
                </div>
              </div>
              <div className="font-display text-5xl font-bold text-gold-400">
                ₹{stats.highest_sale.sold_price}
              </div>
            </div>
          )}

          <div className="stadium-glass overflow-hidden rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2">
              <Users className="h-5 w-5 text-gold-400" />
              <h3 className="font-sports text-lg font-bold uppercase tracking-wider text-white">
                Category-Wise Statistics
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2 font-bold uppercase">Category</th>
                    <th className="py-2 text-center font-bold uppercase">Total</th>
                    <th className="py-2 text-center font-bold uppercase text-emerald-300">
                      Sold
                    </th>
                    <th className="py-2 text-center font-bold uppercase text-rose-300">
                      Unsold
                    </th>
                    <th className="py-2 text-center font-bold uppercase text-sky-300">
                      Left
                    </th>
                    <th className="py-2 text-right font-bold uppercase text-gold-300">
                      Spend
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {stats.category_stats.map((c) => (
                    <tr key={c.category} className="text-slate-200">
                      <td className="py-2.5 font-semibold">{c.category}</td>
                      <td className="py-2.5 text-center">{c.total}</td>
                      <td className="py-2.5 text-center font-bold text-emerald-400">
                        {c.sold}
                      </td>
                      <td className="py-2.5 text-center font-bold text-rose-400">
                        {c.unsold}
                      </td>
                      <td className="py-2.5 text-center font-bold text-sky-300">
                        {c.remaining}
                      </td>
                      <td className="py-2.5 text-right font-bold text-gold-400">
                        ₹{c.total_spending}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Transaction History */}
      <div className="stadium-glass rounded-2xl p-5">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-5 w-5 text-gold-400" />
          <h3 className="font-sports text-lg font-bold uppercase tracking-wider text-white">
            Auction Transaction Log (Latest 150)
          </h3>
        </div>
        <div className="max-h-96 overflow-x-auto overflow-y-auto">
          {transactions.length ? (
            <table className="w-full min-w-[580px] text-left text-xs">
              <thead className="sticky top-0 bg-stadium-900 text-slate-400">
                <tr className="border-b border-white/10">
                  <th className="py-2 pl-2">Time</th>
                  <th className="py-2">Round</th>
                  <th className="py-2">Action</th>
                  <th className="py-2">Player</th>
                  <th className="py-2">Category</th>
                  <th className="py-2">Team</th>
                  <th className="py-2 pr-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-white/5">
                    <td className="py-2 pl-2 text-slate-400">
                      {tx.created_at?.replace('T', ' ').slice(0, 19)}
                    </td>
                    <td className="py-2 text-slate-300">{tx.round_mode}</td>
                    <td className="py-2">
                      <span
                        className={`rounded px-2 py-0.5 font-bold uppercase ${
                          tx.action_type === 'SOLD'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : tx.action_type === 'UNSOLD'
                            ? 'bg-rose-500/20 text-rose-300'
                            : tx.action_type === 'BID'
                            ? 'bg-gold-500/20 text-gold-300'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {tx.action_type}
                      </span>
                    </td>
                    <td className="py-2 font-semibold text-white">
                      {tx.player_name}
                    </td>
                    <td className="py-2 text-slate-300">{tx.category}</td>
                    <td className="py-2 text-slate-200">{tx.team_name || '-'}</td>
                    <td className="py-2 pr-2 text-right font-bold text-gold-400">
                      {tx.amount ? `₹${tx.amount}` : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="py-8 text-center text-sm text-slate-400">
              No auction transactions recorded yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
