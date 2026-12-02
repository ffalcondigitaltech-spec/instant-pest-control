import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateChemicalUsage,
  aggregateTechnicianUsage,
  areUnitsCompatible,
  buildUsageReportCsv,
  calculateStockDeduction,
  computeDashboardMetrics,
  convertChemicalQuantity,
  filterUsageLogs,
  getStockRemainingPercent,
  getTechnicianTodayLogs,
  isLowStock,
  sanitizeChemicalForTechnician,
} from './inventoryLogic';
import type { ChemicalItem, CompanySettings, TechnicianProfile, UsageLogEntry } from '../types';

const sampleSettings: CompanySettings = {
  companyName: 'Instant Pest Control LLC',
  municipalityLicense: 'DM-PC-2026-4418',
  city: 'Dubai, UAE',
  lowStockPercentThreshold: 10,
  lowStockUnitThreshold: 5,
  currency: 'AED',
  dubaiSites: ['Dubai Marina Towers', 'Business Bay'],
};

const sampleLiquidChemical: ChemicalItem = {
  id: 'chem-imidacloprid',
  name: 'Imidacloprid 20% SC',
  category: 'Termite',
  unit: 'Liter',
  totalPurchased: 100,
  currentRemaining: 42.5,
  price: 185,
  supplierName: 'Al Futtaim AgroChem LLC',
  purchaseDate: '2026-06-15',
  expiryDate: '2028-06-15',
  isActive: true,
};

const sampleSolidChemical: ChemicalItem = {
  id: 'chem-boric',
  name: 'Boric Acid 99% Powder',
  category: 'Cockroach',
  unit: 'KG',
  totalPurchased: 50,
  currentRemaining: 4.5,
  price: 48,
  supplierName: 'Al Quoz Industrial Chemicals',
  purchaseDate: '2026-05-01',
  expiryDate: '2028-05-01',
  isActive: true,
};

test('unit compatibility and ML <-> Liter conversion', () => {
  assert.equal(areUnitsCompatible('ML', 'Liter'), true);
  assert.equal(areUnitsCompatible('Liter', 'ML'), true);
  assert.equal(areUnitsCompatible('KG', 'Liter'), false);
  assert.equal(convertChemicalQuantity(2500, 'ML', 'Liter'), 2.5);
  assert.equal(convertChemicalQuantity(1.5, 'Liter', 'ML'), 1500);
  assert.equal(convertChemicalQuantity(3, 'KG', 'KG'), 3);
});

test('low stock alert triggers below 10% OR below 5 Liters / 5 KG', () => {
  // 42.5 / 100 L -> nominal
  assert.equal(isLowStock(sampleLiquidChemical, sampleSettings), false);

  // 4.5 / 50 KG -> 9% and < 5 KG -> low stock
  assert.equal(isLowStock(sampleSolidChemical, sampleSettings), true);

  // 8 / 100 L -> 8% (< 10%) even though >= 5 L -> low stock
  const belowPctOnly: ChemicalItem = {
    ...sampleLiquidChemical,
    totalPurchased: 100,
    currentRemaining: 8,
  };
  assert.equal(isLowStock(belowPctOnly, sampleSettings), true);

  // 4 / 20 L -> 20% (>= 10%) but < 5 L -> low stock
  const belowFiveUnits: ChemicalItem = {
    ...sampleLiquidChemical,
    totalPurchased: 20,
    currentRemaining: 4,
  };
  assert.equal(isLowStock(belowFiveUnits, sampleSettings), true);

  // 4500 / 25000 ML -> 4.5 L (< 5 L threshold) -> low stock
  const mlBelowFiveLiters: ChemicalItem = {
    ...sampleLiquidChemical,
    unit: 'ML',
    totalPurchased: 25000,
    currentRemaining: 4500,
  };
  assert.equal(isLowStock(mlBelowFiveLiters, sampleSettings), true);
  assert.equal(getStockRemainingPercent(mlBelowFiveLiters), 18);
});

test('stock deduction converts ML to Liter and rejects incompatible or excessive usage', () => {
  const res = calculateStockDeduction(sampleLiquidChemical, 2500, 'ML');
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.deducted, 2.5);
    assert.equal(res.nextRemaining, 40);
  }

  const badUnit = calculateStockDeduction(sampleLiquidChemical, 2, 'KG');
  assert.equal(badUnit.ok, false);

  const overStock = calculateStockDeduction(sampleLiquidChemical, 50, 'Liter');
  assert.equal(overStock.ok, false);
});

test('sanitizeChemicalForTechnician strips price and supplierName', () => {
  const sanitized = sanitizeChemicalForTechnician(sampleLiquidChemical);
  assert.equal(sanitized.price, undefined);
  assert.equal(sanitized.supplierName, undefined);
  assert.equal(sanitized.name, 'Imidacloprid 20% SC');
  assert.equal(sanitized.currentRemaining, 42.5);
});

test('report filtering (daily/weekly/monthly, technician, chemical) and dashboard KPIs', () => {
  const refDate = new Date(2026, 11, 1, 14, 0, 0); // Dec 1, 2026
  const techs: TechnicianProfile[] = [
    {
      id: 'tech-1',
      techCode: 'TECH-DXB-01',
      name: 'Tariq Al Mansoori',
      phone: '+971 50 111 2222',
      email: 'tariq@instantpest.ae',
      password: 'hash',
      assignedChemicalIds: ['chem-imidacloprid'],
      status: 'Active',
    },
    {
      id: 'tech-2',
      techCode: 'TECH-DXB-02',
      name: 'Bilal Hassan',
      phone: '+971 55 333 4444',
      email: 'bilal@instantpest.ae',
      password: 'hash',
      assignedChemicalIds: ['chem-boric'],
      status: 'Active',
    },
  ];

  const logs: UsageLogEntry[] = [
    {
      id: 'log-1',
      chemicalId: 'chem-imidacloprid',
      chemicalName: 'Imidacloprid 20% SC',
      chemicalCategory: 'Termite',
      technicianId: 'tech-1',
      technicianCode: 'TECH-DXB-01',
      technicianName: 'Tariq Al Mansoori',
      clientLocation: 'Dubai Marina Towers',
      quantityUsed: 2000,
      unitUsed: 'ML',
      deductedStockQuantity: 2,
      stockUnit: 'Liter',
      areaTreated: '300 sq.m',
      usedAtIso: new Date(2026, 11, 1, 9, 30, 0).toISOString(),
    },
    {
      id: 'log-2',
      chemicalId: 'chem-boric',
      chemicalName: 'Boric Acid 99% Powder',
      chemicalCategory: 'Cockroach',
      technicianId: 'tech-2',
      technicianCode: 'TECH-DXB-02',
      technicianName: 'Bilal Hassan',
      clientLocation: 'Business Bay',
      quantityUsed: 1.5,
      unitUsed: 'KG',
      deductedStockQuantity: 1.5,
      stockUnit: 'KG',
      areaTreated: '180 sq.m',
      usedAtIso: new Date(2026, 10, 28, 11, 0, 0).toISOString(), // 3 days ago (prev month)
    },
  ];

  const daily = filterUsageLogs(logs, {
    period: 'daily',
    technicianId: 'all',
    chemicalId: 'all',
    referenceDate: refDate,
  });
  assert.equal(daily.length, 1);
  assert.equal(daily[0].id, 'log-1');

  const weekly = filterUsageLogs(logs, {
    period: 'weekly',
    technicianId: 'all',
    chemicalId: 'all',
    referenceDate: refDate,
  });
  assert.equal(weekly.length, 2);

  const byTech = filterUsageLogs(logs, {
    period: 'weekly',
    technicianId: 'tech-2',
    chemicalId: 'all',
    referenceDate: refDate,
  });
  assert.equal(byTech.length, 1);
  assert.equal(byTech[0].technicianCode, 'TECH-DXB-02');

  const todayTech1 = getTechnicianTodayLogs(logs, 'tech-1', refDate);
  assert.equal(todayTech1.length, 1);
  assert.equal(getTechnicianTodayLogs(logs, 'tech-2', refDate).length, 0);

  const metrics = computeDashboardMetrics(
    [sampleLiquidChemical, sampleSolidChemical],
    logs,
    sampleSettings,
    refDate
  );
  assert.equal(metrics.totalChemicals, 2);
  assert.equal(metrics.totalStockLiters, 42.5);
  assert.equal(metrics.totalStockKg, 4.5);
  assert.equal(metrics.lowStockChemicals.length, 1);
  assert.equal(metrics.totalUsedMonthLiters, 2);

  const techAgg = aggregateTechnicianUsage(techs, logs);
  assert.equal(techAgg[0].technicianCode, 'TECH-DXB-01');
  assert.equal(techAgg[0].litersUsed, 2);

  const chemAgg = aggregateChemicalUsage(logs);
  assert.equal(chemAgg.length, 2);

  const csv = buildUsageReportCsv(logs);
  assert.ok(csv.includes('TECH-DXB-01'));
  assert.ok(csv.includes('Imidacloprid 20% SC'));
});
