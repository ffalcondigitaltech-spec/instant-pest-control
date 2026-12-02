import React, { useMemo } from 'react';
import {
  Beaker,
  CalendarClock,
  ClipboardPlus,
  MapPin,
  Layers,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import type { NavSection } from '../types';
import {
  formatNumber,
  getTechnicianTodayLogs,
  normalizeToBaseUnit,
} from '../utils/inventoryLogic';

interface TechnicianDashboardPageProps {
  onNavigate: (section: NavSection) => void;
}

export function TechnicianDashboardPage({ onNavigate }: TechnicianDashboardPageProps) {
  const { session, usageLogs, chemicals } = useAppData();

  const todayLogs = useMemo(() => {
    if (!session?.technicianId) return [];
    return getTechnicianTodayLogs(usageLogs, session.technicianId);
  }, [usageLogs, session?.technicianId]);

  const todayTotals = useMemo(() => {
    let liters = 0;
    let kg = 0;
    for (const log of todayLogs) {
      const norm = normalizeToBaseUnit(log.deductedStockQuantity, log.stockUnit);
      if (norm.baseUnit === 'Liter') liters += norm.value;
      else kg += norm.value;
    }
    return {
      liters: Math.round(liters * 100) / 100,
      kg: Math.round(kg * 100) / 100,
      sites: new Set(todayLogs.map((l) => l.clientLocation)).size,
    };
  }, [todayLogs]);

  const todayLabel = new Date().toLocaleDateString('en-AE', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Technician Welcome Banner (No nested cards, clean contrast) */}
      <section className="bg-[#0B1F3A] text-white rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-300">
            {session?.techCode} · {todayLabel}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
            Welcome back, {session?.displayName}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Only your own today&apos;s chemical usage is shown below. Submitted quantities deduct automatically from main stock.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('usage')}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ClipboardPlus className="w-4 h-4" />
          Log Daily Usage
        </button>
      </section>

      {/* Technician Today's KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">My Treatments Today</p>
          <p className="mt-2 font-mono text-3xl font-bold text-[#0B1F3A] tabular-nums">
            {todayLogs.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Across {todayTotals.sites} Dubai client site{todayTotals.sites === 1 ? '' : 's'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Chemical Used Today</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#15803D] tabular-nums">
            {formatNumber(todayTotals.liters)} L
            <span className="text-slate-300 mx-1.5 font-normal">/</span>
            {formatNumber(todayTotals.kg)} KG
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Synced with main warehouse stock
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Assigned Chemicals</p>
          <p className="mt-2 font-mono text-3xl font-bold text-[#0B1F3A] tabular-nums">
            {chemicals.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Available for your field jobs
          </p>
        </div>
      </section>

      {/* Today's Usage Entries List */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0B1F3A]">
              My Usage Entries Today
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Immutable field audit trail · Records cannot be modified or deleted by technicians
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {todayLogs.length} {todayLogs.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {todayLogs.length === 0 ? (
          <div className="p-10 text-center">
            <Beaker className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#0B1F3A]">
              No treatments logged yet today
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Submit your first chemical usage record after completing a Dubai client site visit.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('usage')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <ClipboardPlus className="w-4 h-4" />
              Log First Usage Entry
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {todayLogs.map((log) => (
              <div
                key={log.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="text-sm font-bold text-[#0B1F3A]">
                      {log.chemicalName}
                    </p>
                    <span className="text-xs text-slate-400" aria-hidden="true">·</span>
                    <span className="text-xs text-slate-600">{log.chemicalCategory}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {log.clientLocation}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {log.areaTreated}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <CalendarClock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {new Date(log.usedAtIso).toLocaleTimeString('en-AE', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  {log.photoDataUrl && (
                    <img
                      src={log.photoDataUrl}
                      alt={`Treatment site photo for ${log.clientLocation}`}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-lg object-cover border border-slate-200"
                    />
                  )}
                  <div className="text-right">
                    <p className="font-mono text-base font-bold text-[#15803D] tabular-nums">
                      {formatNumber(log.quantityUsed)} {log.unitUsed}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                      Deducted: {formatNumber(log.deductedStockQuantity)} {log.stockUnit}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
