import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Beaker,
  CheckCircle2,
  Droplets,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppData } from '../context/AppDataContext';
import type { NavSection } from '../types';
import {
  aggregateChemicalUsage,
  aggregateTechnicianUsage,
  buildDailyUsageSeries,
  computeDashboardMetrics,
  formatCurrencyAed,
  formatNumber,
  getLowStockReason,
  getStockRemainingPercent,
} from '../utils/inventoryLogic';

const PIE_COLORS = [
  '#0B1F3A',
  '#15803D',
  '#1E4E79',
  '#22C55E',
  '#3B82F6',
  '#0F766E',
  '#64748B',
];

interface AdminDashboardPageProps {
  onNavigate: (section: NavSection) => void;
}

export function AdminDashboardPage({ onNavigate }: AdminDashboardPageProps) {
  const { chemicals, technicians, usageLogs, settings } = useAppData();

  const metrics = useMemo(
    () => computeDashboardMetrics(chemicals, usageLogs, settings),
    [chemicals, usageLogs, settings]
  );

  const dailySeries = useMemo(
    () => buildDailyUsageSeries(usageLogs, 7),
    [usageLogs]
  );

  const chemicalSlices = useMemo(
    () => aggregateChemicalUsage(usageLogs).slice(0, 7),
    [usageLogs]
  );

  const technicianSummary = useMemo(
    () => aggregateTechnicianUsage(technicians, usageLogs),
    [technicians, usageLogs]
  );

  return (
    <div className="space-y-6">
      {/* Red Alert Banner when any chemical is below 10% or below 5 L / 5 KG */}
      {metrics.lowStockChemicals.length > 0 && (
        <section
          aria-label="Low stock red alerts"
          className="bg-white border border-red-200 rounded-xl overflow-hidden"
        >
          <div className="bg-red-50 px-5 py-4 border-b border-red-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-red-900">
                  Red Alert: {metrics.lowStockChemicals.length} Chemical
                  {metrics.lowStockChemicals.length > 1 ? 's' : ''} Below Safety Threshold
                </h2>
                <p className="text-xs text-red-800 mt-0.5">
                  Triggered when stock falls below {settings.lowStockPercentThreshold}% capacity or under {settings.lowStockUnitThreshold} L / {settings.lowStockUnitThreshold} KG.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
            >
              Manage Restock
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-red-100">
            {metrics.lowStockChemicals.map((chem) => {
              const pct = getStockRemainingPercent(chem);
              const reason = getLowStockReason(chem, settings);
              return (
                <div
                  key={chem.id}
                  className="p-4 flex flex-col justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0B1F3A] truncate">
                      {chem.name}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {chem.category} · {pct}% remaining
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-baseline justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-red-700 tabular-nums whitespace-nowrap">
                      {formatNumber(chem.currentRemaining)} {chem.unit}
                    </span>
                    <span className="text-[11px] font-medium text-red-600 truncate">
                      {reason}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4-Column KPI Summary Strip */}
      <section aria-label="Key operational metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Total Chemicals</p>
            <Beaker className="w-4 h-4 text-[#0B1F3A]" />
          </div>
          <p className="mt-3 font-mono text-2xl xl:text-[26px] font-bold text-[#0B1F3A] tabular-nums whitespace-nowrap">
            {metrics.totalChemicals}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Valuation: <span className="font-mono font-medium text-[#0B1F3A] tabular-nums">{formatCurrencyAed(metrics.inventoryValueAed)}</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Total Stock on Hand</p>
            <Droplets className="w-4 h-4 text-[#15803D]" />
          </div>
          <p className="mt-3 font-mono text-xl xl:text-[21px] font-bold text-[#0B1F3A] tabular-nums whitespace-nowrap">
            {formatNumber(metrics.totalStockLiters)} L
            <span className="text-slate-300 mx-1.5 font-normal">/</span>
            {formatNumber(metrics.totalStockKg)} KG
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Main Dubai warehouse reserves
          </p>
        </div>

        <div
          className={`bg-white border rounded-xl p-5 ${
            metrics.lowStockChemicals.length > 0
              ? 'border-red-300'
              : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Low Stock Alerts</p>
            {metrics.lowStockChemicals.length > 0 ? (
              <AlertTriangle className="w-4 h-4 text-red-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
            )}
          </div>
          <p
            className={`mt-3 font-mono text-2xl xl:text-[26px] font-bold tabular-nums whitespace-nowrap ${
              metrics.lowStockChemicals.length > 0 ? 'text-red-600' : 'text-[#15803D]'
            }`}
          >
            {metrics.lowStockChemicals.length}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {metrics.lowStockChemicals.length > 0
              ? 'Immediate supplier reorder advised'
              : 'All stock levels above threshold'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Total Used This Month</p>
            <TrendingUp className="w-4 h-4 text-[#15803D]" />
          </div>
          <p className="mt-3 font-mono text-xl xl:text-[21px] font-bold text-[#0B1F3A] tabular-nums whitespace-nowrap">
            {formatNumber(metrics.totalUsedMonthLiters)} L
            <span className="text-slate-300 mx-1.5 font-normal">/</span>
            {formatNumber(metrics.totalUsedMonthKg)} KG
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Across <span className="font-mono font-medium text-[#0B1F3A] tabular-nums">{metrics.totalUsedMonthEntries}</span> field treatment logs
          </p>
        </div>
      </section>

      {/* Charts Row: Bar Graph (Usage) + Pie Chart (Chemical-wise Usage) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Bar Graph: 7-Day Chemical Usage */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-bold text-[#0B1F3A]">
                Daily Chemical Consumption (7 Days)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Field usage deducted from main warehouse in Liters &amp; KG
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0B1F3A]" />
                Liquid (L)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#16A34A]" />
                Solid (KG)
              </span>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailySeries}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1F3A',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#FFFFFF',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: '#FFFFFF' }}
                />
                <Bar
                  dataKey="liters"
                  name="Liquid (L)"
                  fill="#0B1F3A"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="kg"
                  name="Solid (KG)"
                  fill="#16A34A"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pie Chart: Chemical-wise Usage */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="text-base font-bold text-[#0B1F3A]">
              Chemical-wise Usage Share
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribution across active pest control formulations
            </p>
          </div>

          {chemicalSlices.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 py-12">
              No usage entries recorded yet.
            </div>
          ) : (
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chemicalSlices}
                      dataKey="quantityNormalized"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={82}
                      paddingAngle={2}
                    >
                      {chemicalSlices.map((entry, idx) => (
                        <Cell
                          key={entry.chemicalId}
                          fill={PIE_COLORS[idx % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: unknown, _name: unknown, item: { payload?: { baseUnit?: string } }) => [
                        `${formatNumber(Number(value))} ${item?.payload?.baseUnit ?? ''}`,
                        'Used',
                      ]}
                      contentStyle={{
                        backgroundColor: '#0B1F3A',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#FFFFFF',
                        fontSize: '12px',
                      }}
                      itemStyle={{ color: '#FFFFFF' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2.5">
                {chemicalSlices.map((slice, idx) => (
                  <div
                    key={slice.chemicalId}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="text-slate-700 font-medium truncate">
                        {slice.name}
                      </span>
                    </div>
                    <span className="font-mono text-[#0B1F3A] font-semibold tabular-nums shrink-0">
                      {formatNumber(slice.quantityNormalized)} {slice.baseUnit === 'Liter' ? 'L' : 'KG'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Technician-wise Usage Breakdown Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0B1F3A]">
              Technician-wise Chemical Usage
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cumulative consumption and completed site jobs per Dubai field technician
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="text-xs font-semibold text-[#15803D] hover:text-[#166534] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            Open Detailed Reports
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">Technician</th>
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4 text-right">Treatments</th>
                <th className="py-3 px-4 text-right">Liquid Used (L)</th>
                <th className="py-3 px-4 text-right">Solid Used (KG)</th>
                <th className="py-3 px-6 text-right">Last Submission</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {technicianSummary.map((row) => (
                <tr key={row.technicianId} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-6 font-medium text-[#0B1F3A]">
                    {row.technicianName}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                    {row.technicianCode}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                    {row.jobCount}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-[#0B1F3A]">
                    {formatNumber(row.litersUsed)} L
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-[#15803D]">
                    {formatNumber(row.kgUsed)} KG
                  </td>
                  <td className="py-3.5 px-6 text-right text-xs text-slate-500 font-mono tabular-nums">
                    {row.lastActiveIso
                      ? new Date(row.lastActiveIso).toLocaleString('en-AE', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'No logs yet'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
