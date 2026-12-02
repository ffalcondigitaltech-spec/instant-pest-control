import type {
  ChemicalCategory,
  ChemicalItem,
  ChemicalUnit,
  CompanySettings,
  ReportPeriod,
  TechnicianProfile,
  UsageLogEntry,
} from '../types';

export const CHEMICAL_CATEGORIES: ChemicalCategory[] = [
  'Termite',
  'Cockroach',
  'Mosquito',
  'Rodent',
  'Bed Bug',
  'General Pest',
];

export const CHEMICAL_UNITS: ChemicalUnit[] = ['Liter', 'KG', 'ML'];

/**
 * Returns whether an input usage unit is compatible with a chemical's stock unit.
 * Liquid units (Liter, ML) convert freely between each other; solid (KG) requires KG.
 */
export function areUnitsCompatible(
  inputUnit: ChemicalUnit,
  stockUnit: ChemicalUnit
): boolean {
  if (inputUnit === stockUnit) return true;
  if (
    (inputUnit === 'ML' && stockUnit === 'Liter') ||
    (inputUnit === 'Liter' && stockUnit === 'ML')
  ) {
    return true;
  }
  return false;
}

/**
 * Returns compatible usage entry units for a given stock unit.
 */
export function getCompatibleUnits(stockUnit: ChemicalUnit): ChemicalUnit[] {
  if (stockUnit === 'KG') return ['KG'];
  return ['ML', 'Liter'];
}

/**
 * Converts a quantity from inputUnit to targetUnit with 4-decimal precision.
 * Throws if units are incompatible (e.g., KG to Liter).
 */
export function convertChemicalQuantity(
  quantity: number,
  fromUnit: ChemicalUnit,
  toUnit: ChemicalUnit
): number {
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new Error('Quantity must be a non-negative number.');
  }
  if (!areUnitsCompatible(fromUnit, toUnit)) {
    throw new Error(`Cannot convert ${fromUnit} to ${toUnit}.`);
  }
  if (fromUnit === toUnit) {
    return round4(quantity);
  }
  if (fromUnit === 'ML' && toUnit === 'Liter') {
    return round4(quantity / 1000);
  }
  if (fromUnit === 'Liter' && toUnit === 'ML') {
    return round4(quantity * 1000);
  }
  return round4(quantity);
}

/**
 * Normalizes any liquid quantity into Liters, or solid quantity into KG, for dashboard totals.
 */
export function normalizeToBaseUnit(
  quantity: number,
  unit: ChemicalUnit
): { value: number; baseUnit: 'Liter' | 'KG' } {
  if (unit === 'ML') {
    return { value: round4(quantity / 1000), baseUnit: 'Liter' };
  }
  if (unit === 'Liter') {
    return { value: round4(quantity), baseUnit: 'Liter' };
  }
  return { value: round4(quantity), baseUnit: 'KG' };
}

/**
 * Computes percentage of stock remaining (0..100).
 */
export function getStockRemainingPercent(chemical: ChemicalItem): number {
  if (chemical.totalPurchased <= 0) return 0;
  const pct = (chemical.currentRemaining / chemical.totalPurchased) * 100;
  return Math.max(0, Math.min(100, Math.round(pct * 10) / 10));
}

/**
 * Low Stock Alert check:
 * Triggers Red Alert if remaining stock goes below `percentThreshold` (default 10%)
 * OR below `unitThreshold` (default 5 Liters / 5 KG, or 5000 ML).
 */
export function isLowStock(
  chemical: ChemicalItem,
  settings: Pick<CompanySettings, 'lowStockPercentThreshold' | 'lowStockUnitThreshold'> = {
    lowStockPercentThreshold: 10,
    lowStockUnitThreshold: 5,
  }
): boolean {
  const pct = getStockRemainingPercent(chemical);
  if (pct < settings.lowStockPercentThreshold) {
    return true;
  }
  const normalized = normalizeToBaseUnit(chemical.currentRemaining, chemical.unit);
  return normalized.value < settings.lowStockUnitThreshold;
}

/**
 * Returns human-readable reason why a chemical triggered a low-stock alert.
 */
export function getLowStockReason(
  chemical: ChemicalItem,
  settings: Pick<CompanySettings, 'lowStockPercentThreshold' | 'lowStockUnitThreshold'> = {
    lowStockPercentThreshold: 10,
    lowStockUnitThreshold: 5,
  }
): string | null {
  const pct = getStockRemainingPercent(chemical);
  const normalized = normalizeToBaseUnit(chemical.currentRemaining, chemical.unit);
  const belowPct = pct < settings.lowStockPercentThreshold;
  const belowMin = normalized.value < settings.lowStockUnitThreshold;
  if (belowPct && belowMin) {
    return `Below ${settings.lowStockPercentThreshold}% & under ${settings.lowStockUnitThreshold} ${normalized.baseUnit}`;
  }
  if (belowPct) {
    return `Below ${settings.lowStockPercentThreshold}% capacity (${pct}%)`;
  }
  if (belowMin) {
    return `Under ${settings.lowStockUnitThreshold} ${normalized.baseUnit} reserve`;
  }
  return null;
}

/**
 * Checks whether a chemical is expiring within `daysThreshold` days or already expired.
 */
export function getExpiryStatus(
  expiryDate: string,
  referenceDate: Date = new Date(),
  daysThreshold = 60
): 'expired' | 'expiring_soon' | 'valid' {
  const exp = new Date(`${expiryDate}T23:59:59Z`);
  if (Number.isNaN(exp.getTime())) return 'valid';
  const diffMs = exp.getTime() - referenceDate.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  if (diffDays < 0) return 'expired';
  if (diffDays <= daysThreshold) return 'expiring_soon';
  return 'valid';
}

/**
 * Validates and calculates stock deduction for a daily usage submission.
 */
export function calculateStockDeduction(
  chemical: ChemicalItem,
  quantityUsed: number,
  unitUsed: ChemicalUnit
): { ok: true; deducted: number; nextRemaining: number } | { ok: false; error: string } {
  if (!Number.isFinite(quantityUsed) || quantityUsed <= 0) {
    return { ok: false, error: 'Quantity used must be greater than zero.' };
  }
  if (!areUnitsCompatible(unitUsed, chemical.unit)) {
    return {
      ok: false,
      error: `${chemical.name} is stocked in ${chemical.unit}. Please enter usage in ${getCompatibleUnits(chemical.unit).join(' or ')}.`,
    };
  }
  const deducted = convertChemicalQuantity(quantityUsed, unitUsed, chemical.unit);
  if (deducted > chemical.currentRemaining + 1e-6) {
    return {
      ok: false,
      error: `Insufficient stock. Only ${formatNumber(chemical.currentRemaining)} ${chemical.unit} remaining.`,
    };
  }
  const nextRemaining = Math.max(0, round4(chemical.currentRemaining - deducted));
  return { ok: true, deducted, nextRemaining };
}

/**
 * Strips sensitive pricing and supplier fields before passing chemicals to Technician views.
 */
export function sanitizeChemicalForTechnician(chemical: ChemicalItem): ChemicalItem {
  return {
    id: chemical.id,
    name: chemical.name,
    category: chemical.category,
    unit: chemical.unit,
    totalPurchased: chemical.totalPurchased,
    currentRemaining: chemical.currentRemaining,
    purchaseDate: chemical.purchaseDate,
    expiryDate: chemical.expiryDate,
    isActive: chemical.isActive,
  };
}

/**
 * Computes aggregate Super Admin Dashboard KPIs.
 */
export interface DashboardMetrics {
  totalChemicals: number;
  totalStockLiters: number;
  totalStockKg: number;
  lowStockChemicals: ChemicalItem[];
  totalUsedMonthLiters: number;
  totalUsedMonthKg: number;
  totalUsedMonthEntries: number;
  inventoryValueAed: number;
}

export function computeDashboardMetrics(
  chemicals: ChemicalItem[],
  usageLogs: UsageLogEntry[],
  settings: CompanySettings,
  referenceDate: Date = new Date()
): DashboardMetrics {
  let totalStockLiters = 0;
  let totalStockKg = 0;
  let inventoryValueAed = 0;
  const lowStockChemicals: ChemicalItem[] = [];

  for (const chem of chemicals) {
    const norm = normalizeToBaseUnit(chem.currentRemaining, chem.unit);
    if (norm.baseUnit === 'Liter') {
      totalStockLiters += norm.value;
    } else {
      totalStockKg += norm.value;
    }
    if (typeof chem.price === 'number') {
      inventoryValueAed += chem.currentRemaining * chem.price;
    }
    if (isLowStock(chem, settings)) {
      lowStockChemicals.push(chem);
    }
  }

  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth();
  let totalUsedMonthLiters = 0;
  let totalUsedMonthKg = 0;
  let totalUsedMonthEntries = 0;

  for (const log of usageLogs) {
    const logDate = new Date(log.usedAtIso);
    if (
      !Number.isNaN(logDate.getTime()) &&
      logDate.getFullYear() === refYear &&
      logDate.getMonth() === refMonth
    ) {
      totalUsedMonthEntries += 1;
      const norm = normalizeToBaseUnit(log.deductedStockQuantity, log.stockUnit);
      if (norm.baseUnit === 'Liter') {
        totalUsedMonthLiters += norm.value;
      } else {
        totalUsedMonthKg += norm.value;
      }
    }
  }

  return {
    totalChemicals: chemicals.length,
    totalStockLiters: round2(totalStockLiters),
    totalStockKg: round2(totalStockKg),
    lowStockChemicals,
    totalUsedMonthLiters: round2(totalUsedMonthLiters),
    totalUsedMonthKg: round2(totalUsedMonthKg),
    totalUsedMonthEntries,
    inventoryValueAed: Math.round(inventoryValueAed),
  };
}

/**
 * Filters usage logs by report period (daily/weekly/monthly), technician, chemical, and optional date range.
 */
export interface ReportFilterOptions {
  period: ReportPeriod;
  technicianId: string; // 'all' or specific technicianId
  chemicalId: string; // 'all' or specific chemicalId
  startDate?: string; // YYYY-MM-DD optional explicit filter
  endDate?: string; // YYYY-MM-DD optional explicit filter
  referenceDate?: Date;
}

export function filterUsageLogs(
  logs: UsageLogEntry[],
  options: ReportFilterOptions
): UsageLogEntry[] {
  const ref = options.referenceDate ?? new Date();
  const refStartOfDay = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());

  return logs.filter((log) => {
    if (options.technicianId !== 'all' && log.technicianId !== options.technicianId) {
      return false;
    }
    if (options.chemicalId !== 'all' && log.chemicalId !== options.chemicalId) {
      return false;
    }
    const logDate = new Date(log.usedAtIso);
    if (Number.isNaN(logDate.getTime())) return false;

    const logDateStr = toLocalDateKey(logDate);

    if (options.startDate && logDateStr < options.startDate) {
      return false;
    }
    if (options.endDate && logDateStr > options.endDate) {
      return false;
    }

    // If explicit date range is not provided, apply the selected period window
    if (!options.startDate && !options.endDate) {
      const logStartOfDay = new Date(
        logDate.getFullYear(),
        logDate.getMonth(),
        logDate.getDate()
      );
      const diffDays = Math.floor(
        (refStartOfDay.getTime() - logStartOfDay.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (options.period === 'daily') {
        return diffDays === 0;
      }
      if (options.period === 'weekly') {
        return diffDays >= 0 && diffDays < 7;
      }
      if (options.period === 'monthly') {
        return (
          logDate.getFullYear() === ref.getFullYear() &&
          logDate.getMonth() === ref.getMonth()
        );
      }
    }

    return true;
  });
}

/**
 * Aggregates usage logs by Technician for Bar Graphs and breakdown tables.
 */
export interface TechnicianUsageSummary {
  technicianId: string;
  technicianCode: string;
  technicianName: string;
  litersUsed: number;
  kgUsed: number;
  totalEquivalentUnits: number;
  jobCount: number;
  lastActiveIso: string | null;
}

export function aggregateTechnicianUsage(
  technicians: TechnicianProfile[],
  logs: UsageLogEntry[]
): TechnicianUsageSummary[] {
  const map = new Map<string, TechnicianUsageSummary>();

  for (const tech of technicians) {
    map.set(tech.id, {
      technicianId: tech.id,
      technicianCode: tech.techCode,
      technicianName: tech.name,
      litersUsed: 0,
      kgUsed: 0,
      totalEquivalentUnits: 0,
      jobCount: 0,
      lastActiveIso: null,
    });
  }

  for (const log of logs) {
    const existing = map.get(log.technicianId) ?? {
      technicianId: log.technicianId,
      technicianCode: log.technicianCode,
      technicianName: log.technicianName,
      litersUsed: 0,
      kgUsed: 0,
      totalEquivalentUnits: 0,
      jobCount: 0,
      lastActiveIso: null,
    };
    const norm = normalizeToBaseUnit(log.deductedStockQuantity, log.stockUnit);
    if (norm.baseUnit === 'Liter') {
      existing.litersUsed = round2(existing.litersUsed + norm.value);
    } else {
      existing.kgUsed = round2(existing.kgUsed + norm.value);
    }
    existing.totalEquivalentUnits = round2(existing.litersUsed + existing.kgUsed);
    existing.jobCount += 1;
    if (!existing.lastActiveIso || log.usedAtIso > existing.lastActiveIso) {
      existing.lastActiveIso = log.usedAtIso;
    }
    map.set(log.technicianId, existing);
  }

  return Array.from(map.values()).sort(
    (a, b) => b.totalEquivalentUnits - a.totalEquivalentUnits
  );
}

/**
 * Aggregates usage logs by Chemical for Pie Chart distribution.
 */
export interface ChemicalUsageSlice {
  chemicalId: string;
  name: string;
  category: ChemicalCategory;
  quantityNormalized: number;
  baseUnit: 'Liter' | 'KG';
  entries: number;
}

export function aggregateChemicalUsage(logs: UsageLogEntry[]): ChemicalUsageSlice[] {
  const map = new Map<string, ChemicalUsageSlice>();
  for (const log of logs) {
    const norm = normalizeToBaseUnit(log.deductedStockQuantity, log.stockUnit);
    const existing = map.get(log.chemicalId);
    if (existing) {
      existing.quantityNormalized = round2(existing.quantityNormalized + norm.value);
      existing.entries += 1;
    } else {
      map.set(log.chemicalId, {
        chemicalId: log.chemicalId,
        name: log.chemicalName,
        category: log.chemicalCategory,
        quantityNormalized: round2(norm.value),
        baseUnit: norm.baseUnit,
        entries: 1,
      });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => b.quantityNormalized - a.quantityNormalized
  );
}

/**
 * Builds daily time-series bar chart data for the last N days.
 */
export interface DailyUsagePoint {
  dateKey: string;
  label: string;
  liters: number;
  kg: number;
  jobs: number;
}

export function buildDailyUsageSeries(
  logs: UsageLogEntry[],
  days = 7,
  referenceDate: Date = new Date()
): DailyUsagePoint[] {
  const buckets = new Map<string, DailyUsagePoint>();
  const formatter = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  });

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() - i
    );
    const key = toLocalDateKey(d);
    buckets.set(key, {
      dateKey: key,
      label: formatter.format(d),
      liters: 0,
      kg: 0,
      jobs: 0,
    });
  }

  for (const log of logs) {
    const d = new Date(log.usedAtIso);
    if (Number.isNaN(d.getTime())) continue;
    const key = toLocalDateKey(d);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    const norm = normalizeToBaseUnit(log.deductedStockQuantity, log.stockUnit);
    if (norm.baseUnit === 'Liter') {
      bucket.liters = round2(bucket.liters + norm.value);
    } else {
      bucket.kg = round2(bucket.kg + norm.value);
    }
    bucket.jobs += 1;
  }

  return Array.from(buckets.values());
}

/**
 * Filters usage logs for a specific technician for today only.
 */
export function getTechnicianTodayLogs(
  logs: UsageLogEntry[],
  technicianId: string,
  referenceDate: Date = new Date()
): UsageLogEntry[] {
  const todayKey = toLocalDateKey(referenceDate);
  return logs
    .filter((log) => {
      if (log.technicianId !== technicianId) return false;
      const d = new Date(log.usedAtIso);
      if (Number.isNaN(d.getTime())) return false;
      return toLocalDateKey(d) === todayKey;
    })
    .sort((a, b) => b.usedAtIso.localeCompare(a.usedAtIso));
}

/**
 * Converts usage logs into RFC-4180 CSV string for Super Admin export.
 */
export function buildUsageReportCsv(logs: UsageLogEntry[]): string {
  const header = [
    'Date & Time',
    'Technician ID',
    'Technician Name',
    'Chemical',
    'Category',
    'Client / Site Location',
    'Quantity Used',
    'Unit Used',
    'Stock Deducted',
    'Stock Unit',
    'Area Treated',
  ];
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const rows = logs.map((l) => [
    l.usedAtIso,
    l.technicianCode,
    l.technicianName,
    l.chemicalName,
    l.chemicalCategory,
    l.clientLocation,
    l.quantityUsed,
    l.unitUsed,
    l.deductedStockQuantity,
    l.stockUnit,
    l.areaTreated,
  ]);
  return [header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
}

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-AE', {
    maximumFractionDigits: 2,
  }).format(n);
}

export function formatCurrencyAed(n: number): string {
  return `AED ${new Intl.NumberFormat('en-AE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n)}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
