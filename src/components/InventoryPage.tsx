import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAppData, type AddChemicalInput } from '../context/AppDataContext';
import type { ChemicalCategory, ChemicalItem, ChemicalUnit } from '../types';
import {
  CHEMICAL_CATEGORIES,
  CHEMICAL_UNITS,
  formatCurrencyAed,
  formatNumber,
  getExpiryStatus,
  getStockRemainingPercent,
  isLowStock,
} from '../utils/inventoryLogic';

interface InventoryPageProps {
  openAddTrigger?: number;
}

const EMPTY_FORM: AddChemicalInput = {
  name: '',
  category: 'Termite',
  unit: 'Liter',
  totalPurchased: 50,
  currentRemaining: 50,
  price: 150,
  supplierName: '',
  purchaseDate: new Date().toISOString().slice(0, 10),
  expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000 * 2)
    .toISOString()
    .slice(0, 10),
};

export function InventoryPage({ openAddTrigger = 0 }: InventoryPageProps) {
  const {
    session,
    chemicals,
    settings,
    addChemical,
    updateChemical,
    deleteChemical,
  } = useAppData();

  const isAdmin = session?.role === 'super_admin';

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ChemicalCategory | 'All'>('All');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<AddChemicalInput>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ChemicalItem | null>(null);

  React.useEffect(() => {
    if (openAddTrigger > 0 && isAdmin) {
      setEditingId(null);
      setFormState(EMPTY_FORM);
      setFormError(null);
      setModalOpen(true);
    }
  }, [openAddTrigger, isAdmin]);

  const filteredChemicals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chemicals.filter((c) => {
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (lowStockOnly && !isLowStock(c, settings)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (isAdmin && (c.supplierName ?? '').toLowerCase().includes(q))
      );
    });
  }, [chemicals, searchQuery, categoryFilter, lowStockOnly, settings, isAdmin]);

  const openEditModal = (chem: ChemicalItem) => {
    setEditingId(chem.id);
    setFormState({
      name: chem.name,
      category: chem.category,
      unit: chem.unit,
      totalPurchased: chem.totalPurchased,
      currentRemaining: chem.currentRemaining,
      price: chem.price ?? 0,
      supplierName: chem.supplierName ?? '',
      purchaseDate: chem.purchaseDate,
      expiryDate: chem.expiryDate,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    const res = editingId
      ? await updateChemical(editingId, formState)
      : await addChemical(formState);
    if (!res.ok) {
      setFormError(res.error || 'Could not save chemical.');
    } else {
      setModalOpen(false);
    }
    setSaving(false);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteChemical(deleteTarget.id);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar: Search + Category Filter Tabs + Low Stock Toggle */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search chemicals"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isAdmin
                  ? 'Search chemical name, category, or supplier...'
                  : 'Search assigned chemicals...'
              }
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-300 text-sm text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setLowStockOnly((v) => !v)}
              className={`px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                lowStockOnly
                  ? 'bg-red-600 border-red-600 text-white'
                  : 'bg-white border-slate-300 text-slate-700 hover:border-red-300 hover:text-red-700'
              }`}
            >
              Low Stock Only
            </button>
          </div>
        </div>

        {/* Category Filter Segmented Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['All', ...CHEMICAL_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#0B1F3A] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-[#0B1F3A]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-3.5 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing <strong className="text-[#0B1F3A] font-mono tabular-nums">{filteredChemicals.length}</strong> of{' '}
            <strong className="text-[#0B1F3A] font-mono tabular-nums">{chemicals.length}</strong> chemicals
          </span>
          {!isAdmin && (
            <span className="text-slate-500">
              Read-only field inventory view · Pricing restricted to Super Admin
            </span>
          )}
        </div>

        {filteredChemicals.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-[#0B1F3A]">No matching chemicals found</p>
            <p className="text-xs text-slate-500 mt-1">
              Try adjusting your search or category filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">Chemical Name</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Remaining Stock</th>
                  <th className="py-3 px-4">Stock Level</th>
                  {isAdmin && <th className="py-3 px-4 text-right">Unit Price</th>}
                  {isAdmin && <th className="py-3 px-4">Supplier</th>}
                  <th className="py-3 px-4">Expiry Date</th>
                  {isAdmin && <th className="py-3 px-5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredChemicals.map((chem) => {
                  const pct = getStockRemainingPercent(chem);
                  const low = isLowStock(chem, settings);
                  const expStatus = getExpiryStatus(chem.expiryDate);
                  return (
                    <tr
                      key={chem.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        low ? 'bg-red-50/35' : ''
                      }`}
                    >
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-[#0B1F3A]">{chem.name}</div>
                        {isAdmin && (
                          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                            Purchased: {formatNumber(chem.totalPurchased)} {chem.unit} · {chem.purchaseDate}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {chem.category}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div
                          className={`font-mono font-bold tabular-nums ${
                            low ? 'text-red-700' : 'text-[#0B1F3A]'
                          }`}
                        >
                          {formatNumber(chem.currentRemaining)} {chem.unit}
                        </div>
                        {low && (
                          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 mt-0.5">
                            <AlertTriangle className="w-3 h-3" />
                            Low Stock
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 min-w-[140px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-xs overflow-hidden">
                            <div
                              className={`h-full transition-all ${
                                low ? 'bg-red-600' : pct < 30 ? 'bg-amber-500' : 'bg-[#16A34A]'
                              }`}
                              style={{ width: `${Math.max(4, pct)}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs text-slate-600 tabular-nums w-10 text-right">
                            {pct}%
                          </span>
                        </div>
                      </td>
                      {isAdmin && (
                        <td className="py-3.5 px-4 text-right font-mono text-xs font-medium text-[#0B1F3A] tabular-nums whitespace-nowrap">
                          {formatCurrencyAed(chem.price ?? 0)} / {chem.unit}
                        </td>
                      )}
                      {isAdmin && (
                        <td className="py-3.5 px-4 text-xs text-slate-600 max-w-[190px] truncate">
                          {chem.supplierName || '—'}
                        </td>
                      )}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div
                          className={`font-mono text-xs tabular-nums ${
                            expStatus === 'expired'
                              ? 'text-red-700 font-semibold'
                              : expStatus === 'expiring_soon'
                                ? 'text-amber-700 font-semibold'
                                : 'text-slate-600'
                          }`}
                        >
                          {chem.expiryDate}
                        </div>
                        {expStatus === 'expired' && (
                          <div className="text-[11px] text-red-600 font-medium">Expired</div>
                        )}
                        {expStatus === 'expiring_soon' && (
                          <div className="text-[11px] text-amber-700 font-medium">Expiring soon</div>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Edit ${chem.name}`}
                              onClick={() => openEditModal(chem)}
                              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-[#0B1F3A] transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${chem.name}`}
                              onClick={() => setDeleteTarget(chem)}
                              className="p-2 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Super Admin Add / Edit Chemical Modal */}
      {isAdmin && modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="chemical-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#08172B]/60"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 id="chemical-modal-title" className="text-lg font-bold text-[#0B1F3A]">
                {editingId ? 'Edit Chemical Stock' : 'Add New Pest Control Chemical'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {formError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="chem-name" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                  Chemical Name
                </label>
                <input
                  id="chem-name"
                  type="text"
                  required
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  placeholder="e.g. Imidacloprid 20% SC"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="chem-category" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                    Category
                  </label>
                  <select
                    id="chem-category"
                    value={formState.category}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        category: e.target.value as ChemicalCategory,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {CHEMICAL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="chem-unit" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                    Stock Unit
                  </label>
                  <select
                    id="chem-unit"
                    value={formState.unit}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        unit: e.target.value as ChemicalUnit,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {CHEMICAL_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="chem-purchased" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                    Total Purchased ({formState.unit})
                  </label>
                  <input
                    id="chem-purchased"
                    type="number"
                    step="any"
                    min="0.01"
                    required
                    value={formState.totalPurchased}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        totalPurchased: Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label htmlFor="chem-remaining" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                    Current Remaining ({formState.unit})
                  </label>
                  <input
                    id="chem-remaining"
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={formState.currentRemaining}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        currentRemaining: Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label htmlFor="chem-price" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                    Price per {formState.unit} (AED)
                  </label>
                  <input
                    id="chem-price"
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={formState.price}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        price: Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="chem-supplier" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                  Supplier Name (Dubai / UAE)
                </label>
                <input
                  id="chem-supplier"
                  type="text"
                  required
                  value={formState.supplierName}
                  onChange={(e) =>
                    setFormState({ ...formState, supplierName: e.target.value })
                  }
                  placeholder="e.g. Al Futtaim AgroChem LLC"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="chem-purchase-date" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                    Purchase Date
                  </label>
                  <input
                    id="chem-purchase-date"
                    type="date"
                    required
                    value={formState.purchaseDate}
                    onChange={(e) =>
                      setFormState({ ...formState, purchaseDate: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label htmlFor="chem-expiry-date" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                    Expiry Date
                  </label>
                  <input
                    id="chem-expiry-date"
                    type="date"
                    required
                    value={formState.expiryDate}
                    onChange={(e) =>
                      setFormState({ ...formState, expiryDate: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Chemical'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {isAdmin && deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-chem-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#08172B]/60"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <h2 id="delete-chem-title" className="text-base font-bold text-[#0B1F3A]">
              Delete {deleteTarget.name}?
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              This removes the chemical from active Dubai warehouse inventory. Historical usage logs will remain preserved for compliance reports.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer"
              >
                Delete Chemical
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
