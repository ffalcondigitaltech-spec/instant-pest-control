export type UserRole = 'super_admin' | 'technician';

export type ChemicalCategory =
  | 'Termite'
  | 'Cockroach'
  | 'Mosquito'
  | 'Rodent'
  | 'Bed Bug'
  | 'General Pest';

export type ChemicalUnit = 'Liter' | 'KG' | 'ML';

export type ReportPeriod = 'daily' | 'weekly' | 'monthly';

export type NavSection =
  | 'dashboard'
  | 'inventory'
  | 'usage'
  | 'technicians'
  | 'reports'
  | 'settings';

export interface ChemicalItem {
  id: string;
  name: string;
  category: ChemicalCategory;
  unit: ChemicalUnit;
  totalPurchased: number;
  currentRemaining: number;
  price?: number; // Strictly omitted or hidden for Technicians
  supplierName?: string; // Strictly omitted or hidden for Technicians
  purchaseDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  isActive: boolean;
}

export interface TechnicianProfile {
  id: string;
  techCode: string;
  name: string;
  phone: string;
  email: string;
  password: string; // Used for demo portal authentication; hashed in cloud storage
  assignedChemicalIds: string[];
  status: 'Active' | 'Inactive';
  authUid?: string;
}

export interface UsageLogEntry {
  id: string;
  chemicalId: string;
  chemicalName: string;
  chemicalCategory: ChemicalCategory;
  technicianId: string;
  technicianCode: string;
  technicianName: string;
  clientLocation: string;
  quantityUsed: number;
  unitUsed: ChemicalUnit;
  deductedStockQuantity: number;
  stockUnit: ChemicalUnit;
  areaTreated: string;
  photoDataUrl?: string;
  usedAtIso: string;
}

export interface CompanySettings {
  companyName: string;
  municipalityLicense: string;
  city: string;
  lowStockPercentThreshold: number; // default 10%
  lowStockUnitThreshold: number; // default 5 L / 5 KG
  currency: 'AED';
  dubaiSites: string[];
}

export interface AuthSession {
  role: UserRole;
  displayName: string;
  email?: string;
  technicianId?: string;
  techCode?: string;
  mode: 'firebase' | 'demo';
  uid?: string;
}
