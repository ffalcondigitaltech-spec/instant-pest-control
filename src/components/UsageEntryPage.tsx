import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  Trash2,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import type { ChemicalUnit } from '../types';
import {
  calculateStockDeduction,
  formatNumber,
  getCompatibleUnits,
  getTechnicianTodayLogs,
} from '../utils/inventoryLogic';

const CUSTOM_SITE_VALUE = '__CUSTOM_SITE__';

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const maxDim = 640;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.65);
        resolve(compressed);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function UsageEntryPage() {
  const {
    session,
    chemicals,
    technicians,
    usageLogs,
    settings,
    submitUsageEntry,
  } = useAppData();

  const isAdmin = session?.role === 'super_admin';

  const [chemicalId, setChemicalId] = useState<string>(() => chemicals[0]?.id ?? '');
  const [siteOption, setSiteOption] = useState<string>(
    () => settings.dubaiSites[0] ?? CUSTOM_SITE_VALUE
  );
  const [customSite, setCustomSite] = useState('');
  const [quantityUsed, setQuantityUsed] = useState('');
  const [unitUsed, setUnitUsed] = useState<ChemicalUnit>('ML');
  const [areaTreated, setAreaTreated] = useState('');
  const [technicianIdOverride, setTechnicianIdOverride] = useState<string>(
    () => technicians[0]?.id ?? ''
  );
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [nowClock, setNowClock] = useState(() => new Date());

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Live clock for auto-stamped Date & Time
  useEffect(() => {
    const id = window.setInterval(() => setNowClock(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const selectedChemical = useMemo(
    () => chemicals.find((c) => c.id === chemicalId) ?? chemicals[0] ?? null,
    [chemicals, chemicalId]
  );

  // Keep chemical selection valid & default unit compatible
  useEffect(() => {
    if (!selectedChemical) return;
    if (selectedChemical.id !== chemicalId) {
      setChemicalId(selectedChemical.id);
    }
    const compat = getCompatibleUnits(selectedChemical.unit);
    if (!compat.includes(unitUsed)) {
      setUnitUsed(compat[0]);
    }
  }, [selectedChemical, chemicalId, unitUsed]);

  const compatibleUnits = useMemo(
    () => (selectedChemical ? getCompatibleUnits(selectedChemical.unit) : (['ML', 'Liter'] as ChemicalUnit[])),
    [selectedChemical]
  );

  const previewDeduction = useMemo(() => {
    if (!selectedChemical) return null;
    const numericQty = Number(quantityUsed);
    if (!quantityUsed || !Number.isFinite(numericQty) || numericQty <= 0) {
      return null;
    }
    return calculateStockDeduction(selectedChemical, numericQty, unitUsed);
  }, [selectedChemical, quantityUsed, unitUsed]);

  const recentLogs = useMemo(() => {
    if (isAdmin) {
      return usageLogs.slice(0, 6);
    }
    if (!session?.technicianId) return [];
    return getTechnicianTodayLogs(usageLogs, session.technicianId);
  }, [isAdmin, usageLogs, session?.technicianId]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPhotoDataUrl(dataUrl);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to attach photo.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChemical) {
      setErrorMsg('No chemical available to log.');
      return;
    }

    const resolvedSite =
      siteOption === CUSTOM_SITE_VALUE ? customSite.trim() : siteOption;
    const numericQty = Number(quantityUsed);

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const res = await submitUsageEntry({
      chemicalId: selectedChemical.id,
      clientLocation: resolvedSite,
      quantityUsed: numericQty,
      unitUsed,
      areaTreated,
      photoDataUrl: photoDataUrl || undefined,
      technicianIdOverride: isAdmin ? technicianIdOverride : undefined,
    });

    if (!res.ok) {
      setErrorMsg(res.error || 'Could not record usage entry.');
    } else {
      setSuccessMsg(
        `Usage recorded. ${formatNumber(res.deducted ?? 0)} ${selectedChemical.unit} automatically deducted from ${selectedChemical.name} main stock.`
      );
      setQuantityUsed('');
      setAreaTreated('');
      setPhotoDataUrl('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
    setSubmitting(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Usage Entry Form */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-5 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-[#0B1F3A]">
              Daily Chemical Usage Entry
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Submitting deducts the exact converted amount from Super Admin&apos;s main stock.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-600 tabular-nums bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">
            <Clock className="w-3.5 h-3.5 text-[#15803D]" />
            {nowClock.toLocaleString('en-AE', {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
            >
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {isAdmin && technicians.length > 0 && (
            <div>
              <label
                htmlFor="usage-tech-select"
                className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
              >
                Field Technician
              </label>
              <select
                id="usage-tech-select"
                value={technicianIdOverride}
                onChange={(e) => setTechnicianIdOverride(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.techCode})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="usage-chemical-select"
              className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
            >
              Select Chemical
            </label>
            <select
              id="usage-chemical-select"
              value={selectedChemical?.id ?? ''}
              onChange={(e) => setChemicalId(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {chemicals.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.category} ({formatNumber(c.currentRemaining)} {c.unit} left)
                </option>
              ))}
            </select>
            {selectedChemical && (
              <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
                Available Warehouse Balance:{' '}
                <strong className="text-[#0B1F3A]">
                  {formatNumber(selectedChemical.currentRemaining)} {selectedChemical.unit}
                </strong>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="usage-site-select"
              className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
            >
              Client / Site Location (Dubai)
            </label>
            <select
              id="usage-site-select"
              value={siteOption}
              onChange={(e) => setSiteOption(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {settings.dubaiSites.map((site) => (
                <option key={site} value={site}>
                  {site}
                </option>
              ))}
              <option value={CUSTOM_SITE_VALUE}>Other / Custom Dubai Location...</option>
            </select>

            {siteOption === CUSTOM_SITE_VALUE && (
              <input
                type="text"
                aria-label="Custom client or site location"
                required
                value={customSite}
                onChange={(e) => setCustomSite(e.target.value)}
                placeholder="Enter building, villa, or commercial site name"
                className="mt-2.5 w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-7">
              <label
                htmlFor="usage-quantity-input"
                className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
              >
                Quantity Used
              </label>
              <input
                id="usage-quantity-input"
                type="number"
                step="any"
                min="0.01"
                required
                value={quantityUsed}
                onChange={(e) => setQuantityUsed(e.target.value)}
                placeholder={unitUsed === 'ML' ? 'e.g. 2500' : 'e.g. 2.5'}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="usage-unit-select"
                className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
              >
                Unit (ML / Liter / KG)
              </label>
              <select
                id="usage-unit-select"
                value={unitUsed}
                onChange={(e) => setUnitUsed(e.target.value as ChemicalUnit)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {compatibleUnits.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Live Stock Deduction Preview */}
          {previewDeduction && selectedChemical && (
            <div
              className={`p-3.5 rounded-lg border text-xs font-mono tabular-nums ${
                previewDeduction.ok
                  ? 'bg-slate-50 border-slate-200 text-[#0B1F3A]'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {previewDeduction.ok ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Auto-deduct:{' '}
                    <strong>
                      {formatNumber(previewDeduction.deducted)} {selectedChemical.unit}
                    </strong>
                  </span>
                  <span>
                    Stock after submit:{' '}
                    <strong className="text-[#15803D]">
                      {formatNumber(previewDeduction.nextRemaining)} {selectedChemical.unit}
                    </strong>
                  </span>
                </div>
              ) : (
                <span>{previewDeduction.error}</span>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="usage-area-input"
              className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
            >
              Area Treated
            </label>
            <input
              id="usage-area-input"
              type="text"
              required
              value={areaTreated}
              onChange={(e) => setAreaTreated(e.target.value)}
              placeholder="e.g. 420 sq.m — Basement Parking & Utility Shafts"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          {/* Optional Photo Upload */}
          <div>
            <label
              htmlFor="usage-photo-input"
              className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
            >
              Treatment Photo (Optional)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="usage-photo-input"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-[#0B1F3A] cursor-pointer transition-colors"
              >
                <Camera className="w-4 h-4 text-slate-600" />
                {photoDataUrl ? 'Replace Site Photo' : 'Attach Site Photo'}
              </label>
              <input
                ref={fileInputRef}
                id="usage-photo-input"
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="sr-only"
              />
              {photoDataUrl && (
                <div className="flex items-center gap-2.5">
                  <img
                    src={photoDataUrl}
                    alt="Treatment preview"
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-lg object-cover border border-slate-200"
                  />
                  <button
                    type="button"
                    aria-label="Remove attached photo"
                    onClick={() => {
                      setPhotoDataUrl('');
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting || !selectedChemical}
              className="w-full py-3 px-5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting
                ? 'Submitting & Updating Stock...'
                : 'Submit Daily Usage & Deduct Stock'}
            </button>
          </div>
        </form>
      </section>

      {/* Right Column: Recent Submissions */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-[#0B1F3A]">
            {isAdmin ? 'Recent Field Submissions' : "Your Submissions Today"}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isAdmin
              ? 'Latest usage logs automatically deducted from main stock'
              : 'Live audit log of treatments recorded by you today'}
          </p>
        </div>

        {recentLogs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No usage logs submitted yet for this view.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentLogs.map((log) => (
              <div key={log.id} className="p-4 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0B1F3A] truncate">
                      {log.chemicalName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {log.technicianName} · {log.technicianCode}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-bold text-[#15803D] tabular-nums">
                      {formatNumber(log.quantityUsed)} {log.unitUsed}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                      -{formatNumber(log.deductedStockQuantity)} {log.stockUnit}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 pt-1">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    {log.clientLocation}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Layers className="w-3 h-3 text-slate-400" />
                    {log.areaTreated}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
