import React, { useState } from 'react';
import {
  CheckCircle2,
  Phone,
  Plus,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import type { TechnicianProfile } from '../types';

export function TechniciansPage() {
  const {
    technicians,
    chemicals,
    addTechnician,
    updateTechnicianAssignments,
    deleteTechnician,
  } = useAppData();

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+971 50 ');
  const [techCode, setTechCode] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [selectedChemIds, setSelectedChemIds] = useState<string[]>(() =>
    chemicals.slice(0, 6).map((c) => c.id)
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [editingTech, setEditingTech] = useState<TechnicianProfile | null>(null);
  const [editChemIds, setEditChemIds] = useState<string[]>([]);
  const [editStatus, setEditStatus] = useState<'Active' | 'Inactive'>('Active');
  const [deleteTarget, setDeleteTarget] = useState<TechnicianProfile | null>(null);

  const toggleChem = (
    id: string,
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const openAddModal = () => {
    const nextNum = String(technicians.length + 1).padStart(2, '0');
    setName('');
    setPhone('+971 50 ');
    setTechCode(`TECH-DXB-${nextNum}`);
    setPassword('');
    setEmail('');
    setSelectedChemIds(chemicals.slice(0, 6).map((c) => c.id));
    setFormError(null);
    setAddOpen(true);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    const res = await addTechnician({
      name,
      phone,
      techCode,
      password,
      email,
      assignedChemicalIds: selectedChemIds,
    });
    if (!res.ok) {
      setFormError(res.error || 'Could not add technician.');
    } else {
      setAddOpen(false);
    }
    setSaving(false);
  };

  const openEditAssignments = (tech: TechnicianProfile) => {
    setEditingTech(tech);
    setEditChemIds(tech.assignedChemicalIds);
    setEditStatus(tech.status);
  };

  const handleSaveAssignments = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTech) return;
    await updateTechnicianAssignments(editingTech.id, editChemIds, editStatus);
    setEditingTech(null);
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#0B1F3A]">
            Dubai Field Technicians ({technicians.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Create technician login credentials and assign authorized chemicals for field usage entry.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Add Technician
        </button>
      </div>

      {/* Technicians Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">Technician Name</th>
                <th className="py-3 px-4">Login ID</th>
                <th className="py-3 px-4">UAE Phone</th>
                <th className="py-3 px-4">Assigned Chemicals</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {technicians.map((tech) => (
                <tr key={tech.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-6">
                    <div className="font-semibold text-[#0B1F3A]">{tech.name}</div>
                    <div className="text-xs text-slate-500">{tech.email}</div>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#0B1F3A]">
                    {tech.techCode}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      {tech.phone || '—'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-700 font-mono tabular-nums">
                    {tech.assignedChemicalIds.length} chemical
                    {tech.assignedChemicalIds.length === 1 ? '' : 's'}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-semibold whitespace-nowrap">
                    {tech.status === 'Active' ? (
                      <span className="inline-flex items-center gap-1 text-[#15803D]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Active
                      </span>
                    ) : (
                      <span className="text-slate-500">Inactive</span>
                    )}
                  </td>
                  <td className="py-3.5 px-6 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Assign chemicals for ${tech.name}`}
                        onClick={() => openEditAssignments(tech)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-[#0B1F3A] hover:bg-slate-100 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        Assignments
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${tech.name}`}
                        onClick={() => setDeleteTarget(tech)}
                        className="p-2 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Technician Modal */}
      {addOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-tech-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#08172B]/60"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 id="add-tech-title" className="text-lg font-bold text-[#0B1F3A]">
                Add Field Technician
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setAddOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="p-6 space-y-4">
              {formError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="tech-name" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                    Technician Full Name
                  </label>
                  <input
                    id="tech-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rashid Al Maktoum"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label htmlFor="tech-phone" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                    UAE Phone Number
                  </label>
                  <input
                    id="tech-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+971 50 123 4567"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="tech-code" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                    Technician ID (Login Username)
                  </label>
                  <input
                    id="tech-code"
                    type="text"
                    required
                    value={techCode}
                    onChange={(e) => setTechCode(e.target.value)}
                    placeholder="TECH-DXB-05"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label htmlFor="tech-password" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                    Login Password
                  </label>
                  <input
                    id="tech-password"
                    type="text"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tech-email" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                  Work Email (Optional)
                </label>
                <input
                  id="tech-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@instantpest.ae"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <p className="text-xs font-semibold text-[#0B1F3A] mb-2">
                  Assigned Chemicals ({selectedChemIds.length} selected)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-3 border border-slate-200 rounded-lg bg-slate-50">
                  {chemicals.map((chem) => (
                    <label
                      key={chem.id}
                      className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedChemIds.includes(chem.id)}
                        onChange={() =>
                          toggleChem(chem.id, selectedChemIds, setSelectedChemIds)
                        }
                        className="rounded border-slate-300 text-[#15803D] focus:ring-emerald-600"
                      />
                      <span className="truncate">{chem.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {saving ? 'Adding...' : 'Create Technician'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Assignments Modal */}
      {editingTech && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-assign-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#08172B]/60"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 id="edit-assign-title" className="text-base font-bold text-[#0B1F3A]">
                  Chemical Assignments · {editingTech.name}
                </h2>
                <p className="text-xs text-slate-500 font-mono">{editingTech.techCode}</p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setEditingTech(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAssignments} className="space-y-4">
              <div>
                <label htmlFor="edit-tech-status" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                  Account Status
                </label>
                <select
                  id="edit-tech-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as 'Active' | 'Inactive')}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto p-3 border border-slate-200 rounded-lg bg-slate-50">
                {chemicals.map((chem) => (
                  <label
                    key={chem.id}
                    className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={editChemIds.includes(chem.id)}
                      onChange={() => toggleChem(chem.id, editChemIds, setEditChemIds)}
                      className="rounded border-slate-300 text-[#15803D]"
                    />
                    <span className="truncate">{chem.name}</span>
                  </label>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingTech(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer"
                >
                  Save Assignments
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Technician Confirmation */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-tech-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#08172B]/60"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <h2 id="delete-tech-title" className="text-base font-bold text-[#0B1F3A]">
              Remove {deleteTarget.name}?
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              This revokes login access for <span className="font-mono">{deleteTarget.techCode}</span>. Past usage logs remain archived in reports.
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
                onClick={async () => {
                  await deleteTechnician(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer"
              >
                Remove Technician
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
