import React, { useMemo, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppData } from '../context/AppDataContext';
import type { ReportPeriod } from '../types';
import {
  aggregateTechnicianUsage,
  buildUsageReportCsv,
  filterUsageLogs,
  formatNumber,
  normalizeToBaseUnit,
} from '../utils/inventoryLogic';

export function ReportsPage() {
  const { chemicals, technicians, usageLogs } = useAppData();

  const [period, setPeriod] = useState<ReportPeriod>('monthly');
  const [technicianId, setTechnicianId] = useState<string>('all');
  const [chemicalId, setChemicalId] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const filteredLogs = useMemo(
    () =>
      filterUsageLogs(usageLogs, {
        period,
        technicianId,
        chemicalId,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      }),
    [usageLogs, period, technicianId, chemicalId, startDate, endDate]
  );

  const summary = useMemo(() => {
    let liters = 0;
    let kg = 0;
    const sites = new Set<string>();
    for (const log of filteredLogs) {
      const norm = normalizeToBaseUnit(log.deductedStockQuantity, log.stockUnit);
      if (norm.baseUnit === 'Liter') liters += norm.value;
      else kg += norm.value;
      sites.add(log.clientLocation);
    }
    return {
      entries: filteredLogs.length,
      liters: Math.round(liters * 100) / 100,
      kg: Math.round(kg * 100) / 100,
      sites: sites.size,
    };
  }, [filteredLogs]);

  const techChartData = useMemo(
    () =>
      aggregateTechnicianUsage(technicians, filteredLogs).map((t) => ({
        name: t.technicianName.split(' ')[0],
        fullName: t.technicianName,
        liters: t.litersUsed,
        kg: t.kgUsed,
      })),
    [technicians, filteredLogs]
  );

  const handleReset = () => {
    setPeriod('monthly');
    setTechnicianId('all');
    setChemicalId('all');
    setStartDate('');
    setEndDate('');
  };

  const handleExportCsv = () => {
    const csv = buildUsageReportCsv(filteredLogs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `instant-pest-control-${period}-report.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Period Segmented Control */}
          <div
            role="group"
            aria-label="Report period"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
          >
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setPeriod(p);
                  setStartDate('');
                  setEndDate('');
                }}
                className={`px-4 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  period === p && !startDate && !endDate
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                {p} Report
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredLogs.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label htmlFor="report-tech-filter" className="block text-xs font-medium text-slate-600 mb-1">
              Filter by Technician
            </label>
            <select
              id="report-tech-filter"
              value={technicianId}
              onChange={(e) => setTechnicianId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="all">All Technicians</option>
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.techCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-chem-filter" className="block text-xs font-medium text-slate-600 mb-1">
              Filter by Chemical
            </label>
            <select
              id="report-chem-filter"
              value={chemicalId}
              onChange={(e) => setChemicalId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="all">All Chemicals</option>
              {chemicals.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-start-date" className="block text-xs font-medium text-slate-600 mb-1">
              From Date
            </label>
            <input
              id="report-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label htmlFor="report-end-date" className="block text-xs font-medium text-slate-600 mb-1">
              To Date
            </label>
            <input
              id="report-end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>
      </section>

      {/* Report Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500 font-medium">Filtered Entries</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums">
            {summary.entries}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500 font-medium">Liquid Consumed</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums">
            {formatNumber(summary.liters)} L
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500 font-medium">Solid Consumed</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#15803D] tabular-nums">
            {formatNumber(summary.kg)} KG
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500 font-medium">Dubai Sites Treated</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums">
            {summary.sites}
          </p>
        </div>
      </section>

      {/* Technician Bar Graph for Filtered Period */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="mb-4">
          <h2 className="text-base font-bold text-[#0B1F3A]">
            Technician Consumption Comparison
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Filtered by active report period, chemical, and date selection
          </p>
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={techChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: '#475569', fontSize: 12 }}
                axisLine={{ stroke: '#CBD5E1' }}
                tickLine={false}
              />
              <YAxis tick={{ fill: '#475569', fontSize: 12 }} axisLine={false} tickLine={false} />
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
              <Bar dataKey="liters" name="Liquid (L)" fill="#0B1F3A" radius={[4, 4, 0, 0]} maxBarSize={32} />
              <Bar dataKey="kg" name="Solid (KG)" fill="#16A34A" radius={[4, 4, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Detailed Usage Report Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0B1F3A]">
            Usage Ledger ({filteredLogs.length})
          </h2>
          <span className="text-xs text-slate-500 capitalize">
            {startDate || endDate
              ? `${startDate || 'Start'} to ${endDate || 'Today'}`
              : `${period} window`}
          </span>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No usage entries match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">Date &amp; Time</th>
                  <th className="py-3 px-4">Technician</th>
                  <th className="py-3 px-4">Chemical</th>
                  <th className="py-3 px-4">Client / Site Location</th>
                  <th className="py-3 px-4">Area Treated</th>
                  <th className="py-3 px-5 text-right">Quantity Deducted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {new Date(log.usedAtIso).toLocaleString('en-AE', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#0B1F3A]">{log.technicianName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{log.technicianCode}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#0B1F3A]">{log.chemicalName}</div>
                      <div className="text-xs text-slate-500">{log.chemicalCategory}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 max-w-[200px]">
                      {log.clientLocation}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-[220px]">
                      {log.areaTreated}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="font-mono font-bold text-[#15803D] tabular-nums">
                        {formatNumber(log.quantityUsed)} {log.unitUsed}
                      </div>
                      {log.unitUsed !== log.stockUnit && (
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                          ({formatNumber(log.deductedStockQuantity)} {log.stockUnit})
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
