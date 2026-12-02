import React, { useState } from 'react';
import { CheckCircle2, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import type { CompanySettings } from '../types';

export function SettingsPage() {
  const { session, settings, updateCompanySettings, resetDemoData } = useAppData();

  const [form, setForm] = useState<CompanySettings>(settings);
  const [newSite, setNewSite] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    const res = await updateCompanySettings(form);
    if (res.ok) {
      setSavedNotice(true);
    }
    setSaving(false);
  };

  const handleAddSite = () => {
    const clean = newSite.trim();
    if (!clean) return;
    if (!form.dubaiSites.includes(clean)) {
      setForm({ ...form, dubaiSites: [...form.dubaiSites, clean] });
    }
    setNewSite('');
  };

  const handleRemoveSite = (site: string) => {
    setForm({
      ...form,
      dubaiSites: form.dubaiSites.filter((s) => s !== site),
    });
  };

  return (
    <div className="max-w-4xl space-y-6">
      <form onSubmit={handleSave} className="space-y-6">
        {savedNotice && (
          <div
            role="status"
            className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
            System settings saved successfully.
          </div>
        )}

        {/* Company Profile */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#0B1F3A]">
              Organization &amp; Municipality Compliance
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Displayed on headers, compliance audit logs, and exported CSV reports.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label htmlFor="settings-company" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                Company Name
              </label>
              <input
                id="settings-company"
                type="text"
                required
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="settings-license" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                Dubai Municipality Permit Number
              </label>
              <input
                id="settings-license"
                type="text"
                required
                value={form.municipalityLicense}
                onChange={(e) => setForm({ ...form, municipalityLicense: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="settings-city" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                Operating Emirate / City
              </label>
              <input
                id="settings-city"
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="settings-currency" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                Default Currency
              </label>
              <input
                id="settings-currency"
                type="text"
                disabled
                value={form.currency}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-mono text-slate-600"
              />
            </div>
          </div>
        </section>

        {/* Low Stock Alert Rules */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#0B1F3A]">
              Low Stock Red Alert Thresholds
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Triggers a Red Alert on the Super Admin Dashboard whenever a chemical drops below either threshold.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label htmlFor="settings-pct" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                Minimum Capacity Percentage (%)
              </label>
              <input
                id="settings-pct"
                type="number"
                min={1}
                max={50}
                required
                value={form.lowStockPercentThreshold}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lowStockPercentThreshold: Number(e.target.value),
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="settings-min-unit" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                Minimum Reserve Quantity (Liters / KG)
              </label>
              <input
                id="settings-min-unit"
                type="number"
                min={1}
                max={100}
                required
                value={form.lowStockUnitThreshold}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lowStockUnitThreshold: Number(e.target.value),
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>
        </section>

        {/* Approved Dubai Client / Site Locations */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#0B1F3A]">
              Preset Dubai Client &amp; Site Locations
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Quick-select dropdown locations available to field technicians on the Daily Usage Entry form.
            </p>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              aria-label="Add new Dubai client site"
              value={newSite}
              onChange={(e) => setNewSite(e.target.value)}
              placeholder="e.g. DIFC Gate Village Tower 3"
              className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <button
              type="button"
              onClick={handleAddSite}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1F3A] hover:bg-[#143056] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Site
            </button>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-60 overflow-y-auto">
            {form.dubaiSites.map((site) => (
              <div
                key={site}
                className="px-4 py-2.5 flex items-center justify-between text-sm text-[#0B1F3A]"
              >
                <span>{site}</span>
                <button
                  type="button"
                  aria-label={`Remove ${site}`}
                  onClick={() => handleRemoveSite(site)}
                  className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4">
          {session?.mode === 'demo' ? (
            <button
              type="button"
              onClick={() => {
                resetDemoData();
                setSavedNotice(false);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Preloaded Dubai Demo Data
            </button>
          ) : (
            <p className="text-xs text-slate-500">
              Connected to Firebase Firestore · Changes sync across devices immediately.
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
