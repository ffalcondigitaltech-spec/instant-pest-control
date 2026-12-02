import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  createInitialUsageLogs,
  DEFAULT_COMPANY_SETTINGS,
  INITIAL_CHEMICALS,
  INITIAL_TECHNICIANS,
} from '../data/seedData';
import type {
  AuthSession,
  ChemicalItem,
  ChemicalUnit,
  CompanySettings,
  TechnicianProfile,
  UsageLogEntry,
} from '../types';
import {
  calculateStockDeduction,
  sanitizeChemicalForTechnician,
} from '../utils/inventoryLogic';

const STORAGE_KEYS = {
  chemicals: 'ipcms_v1_chemicals',
  technicians: 'ipcms_v1_technicians',
  usageLogs: 'ipcms_v1_usage_logs',
  settings: 'ipcms_v1_settings',
  demoSession: 'ipcms_v1_demo_session',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

async function hashPassword(plain: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(`ipcms_dxb_salt_${plain}`);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `hash_${plain.length}_${plain.split('').reverse().join('')}`;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export interface AddChemicalInput {
  name: string;
  category: ChemicalItem['category'];
  unit: ChemicalUnit;
  totalPurchased: number;
  currentRemaining: number;
  price: number;
  supplierName: string;
  purchaseDate: string;
  expiryDate: string;
}

export interface AddTechnicianInput {
  name: string;
  phone: string;
  techCode: string;
  password: string;
  email?: string;
  assignedChemicalIds: string[];
}

export interface SubmitUsageInput {
  chemicalId: string;
  clientLocation: string;
  quantityUsed: number;
  unitUsed: ChemicalUnit;
  areaTreated: string;
  photoDataUrl?: string;
  technicianIdOverride?: string;
}

interface AppDataContextValue {
  session: AuthSession | null;
  authLoading: boolean;
  dataLoading: boolean;
  cloudError: string | null;
  chemicals: ChemicalItem[];
  technicians: TechnicianProfile[];
  usageLogs: UsageLogEntry[];
  settings: CompanySettings;
  activeTechnician: TechnicianProfile | null;
  signInWithGoogleAdmin: () => Promise<{ ok: boolean; error?: string }>;
  signInDemoAdmin: () => void;
  signInTechnician: (
    techCode: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  addChemical: (input: AddChemicalInput) => Promise<{ ok: boolean; error?: string }>;
  updateChemical: (
    id: string,
    input: AddChemicalInput
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteChemical: (id: string) => Promise<{ ok: boolean; error?: string }>;
  addTechnician: (input: AddTechnicianInput) => Promise<{ ok: boolean; error?: string }>;
  updateTechnicianAssignments: (
    techId: string,
    chemicalIds: string[],
    status: 'Active' | 'Inactive'
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteTechnician: (techId: string) => Promise<{ ok: boolean; error?: string }>;
  submitUsageEntry: (
    input: SubmitUsageInput
  ) => Promise<{ ok: boolean; error?: string; deducted?: number }>;
  updateCompanySettings: (
    next: CompanySettings
  ) => Promise<{ ok: boolean; error?: string }>;
  resetDemoData: () => void;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const [session, setSession] = useState<AuthSession | null>(() =>
    readStorage<AuthSession | null>(STORAGE_KEYS.demoSession, null)
  );

  const [rawChemicals, setRawChemicals] = useState<ChemicalItem[]>(() =>
    readStorage<ChemicalItem[]>(STORAGE_KEYS.chemicals, INITIAL_CHEMICALS)
  );
  const [technicians, setTechnicians] = useState<TechnicianProfile[]>(() =>
    readStorage<TechnicianProfile[]>(STORAGE_KEYS.technicians, INITIAL_TECHNICIANS)
  );
  const [usageLogs, setUsageLogs] = useState<UsageLogEntry[]>(() =>
    readStorage<UsageLogEntry[]>(STORAGE_KEYS.usageLogs, createInitialUsageLogs())
  );
  const [settings, setSettings] = useState<CompanySettings>(() =>
    readStorage<CompanySettings>(STORAGE_KEYS.settings, DEFAULT_COMPANY_SETTINGS)
  );

  // Persist local demo state
  useEffect(() => {
    if (session?.mode !== 'firebase') {
      writeStorage(STORAGE_KEYS.chemicals, rawChemicals);
    }
  }, [rawChemicals, session?.mode]);

  useEffect(() => {
    if (session?.mode !== 'firebase') {
      writeStorage(STORAGE_KEYS.technicians, technicians);
    }
  }, [technicians, session?.mode]);

  useEffect(() => {
    if (session?.mode !== 'firebase') {
      writeStorage(STORAGE_KEYS.usageLogs, usageLogs);
    }
  }, [usageLogs, session?.mode]);

  useEffect(() => {
    if (session?.mode !== 'firebase') {
      writeStorage(STORAGE_KEYS.settings, settings);
    }
  }, [settings, session?.mode]);

  // Support ?autostart=admin or ?autostart=tech for instant preview / testing
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart');
    if (autostart === 'admin' || autostart === '1') {
      const demoAdmin: AuthSession = {
        role: 'super_admin',
        displayName: 'Khalid Al Suwaidi',
        email: BOOTSTRAPPED_ADMIN_EMAIL,
        mode: 'demo',
      };
      setSession(demoAdmin);
      writeStorage(STORAGE_KEYS.demoSession, demoAdmin);
    } else if (autostart === 'tech') {
      const tech = technicians[0] ?? INITIAL_TECHNICIANS[0];
      const techSession: AuthSession = {
        role: 'technician',
        displayName: tech.name,
        technicianId: tech.id,
        techCode: tech.techCode,
        mode: 'demo',
      };
      setSession(techSession);
      writeStorage(STORAGE_KEYS.demoSession, techSession);
    }
  }, []);

  // Seed Firestore automatically when Super Admin logs in to an empty cloud DB
  const seedCloudIfEmpty = useCallback(async (uid: string) => {
    try {
      const existingChems = await getDocs(collection(db, 'chemicals'));
      if (!existingChems.empty) return;

      const batch = writeBatch(db);
      for (const chem of INITIAL_CHEMICALS) {
        const chemRef = doc(db, 'chemicals', chem.id);
        batch.set(chemRef, {
          id: chem.id,
          name: chem.name.slice(0, 120),
          category: chem.category,
          unit: chem.unit,
          totalPurchased: chem.totalPurchased,
          currentRemaining: chem.currentRemaining,
          purchaseDate: chem.purchaseDate,
          expiryDate: chem.expiryDate,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const priceRef = doc(db, 'chemicalPricing', chem.id);
        batch.set(priceRef, {
          chemicalId: chem.id,
          price: chem.price ?? 0,
          currency: 'AED',
          supplierName: (chem.supplierName ?? 'Dubai Approved Supplier').slice(0, 160),
          updatedAt: serverTimestamp(),
        });
      }

      for (const tech of INITIAL_TECHNICIANS) {
        const techRef = doc(db, 'technicians', tech.id);
        batch.set(techRef, {
          id: tech.id,
          techCode: tech.techCode,
          name: tech.name,
          assignedChemicalIds: tech.assignedChemicalIds,
          status: tech.status,
          authUid: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const credRef = doc(db, 'technicians', tech.id, 'private', 'credentials');
        const pwHash = await hashPassword(tech.password);
        batch.set(credRef, {
          phone: tech.phone,
          passwordHash: pwHash,
          email: tech.email,
          updatedAt: serverTimestamp(),
        });
      }

      const settingsRef = doc(db, 'settings', 'company');
      batch.set(settingsRef, {
        ...DEFAULT_COMPANY_SETTINGS,
        updatedAt: serverTimestamp(),
      });

      const initialLogs = createInitialUsageLogs();
      for (const log of initialLogs) {
        const logRef = doc(db, 'usageLogs', log.id);
        batch.set(logRef, {
          id: log.id,
          chemicalId: log.chemicalId,
          chemicalName: log.chemicalName,
          technicianId: log.technicianId,
          technicianCode: log.technicianCode,
          technicianName: log.technicianName,
          technicianAuthUid: uid,
          clientLocation: log.clientLocation,
          quantityUsed: log.quantityUsed,
          unitUsed: log.unitUsed,
          deductedStockQuantity: log.deductedStockQuantity,
          stockUnit: log.stockUnit,
          areaTreated: log.areaTreated,
          photoUrl: '',
          usedAtIso: log.usedAtIso,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'chemicals');
    }
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.emailVerified) {
        const isBootstrappedAdmin =
          user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
        let isAdminDoc = false;
        if (!isBootstrappedAdmin) {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', user.uid));
            isAdminDoc = adminSnap.exists();
          } catch {
            isAdminDoc = false;
          }
        }
        const isAdminUser = isBootstrappedAdmin || isAdminDoc;
        if (isAdminUser) {
          setSession({
            role: 'super_admin',
            displayName: user.displayName || 'Super Admin',
            email: user.email || BOOTSTRAPPED_ADMIN_EMAIL,
            mode: 'firebase',
            uid: user.uid,
          });
          await seedCloudIfEmpty(user.uid);
        } else {
          setSession({
            role: 'technician',
            displayName: user.displayName || 'Field Technician',
            email: user.email || undefined,
            technicianId: user.uid,
            techCode: `TECH-${user.uid.slice(0, 6).toUpperCase()}`,
            mode: 'firebase',
            uid: user.uid,
          });
        }
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, [seedCloudIfEmpty]);

  // Real-time Firestore listeners when authenticated in Firebase cloud mode
  useEffect(() => {
    if (!firebaseUser || session?.mode !== 'firebase') {
      return;
    }

    setDataLoading(true);
    setCloudError(null);
    const unsubscribers: Array<() => void> = [];
    const pricingMap = new Map<string, { price: number; supplierName: string }>();

    const mergePricing = (items: ChemicalItem[]): ChemicalItem[] =>
      items.map((c) => {
        const p = pricingMap.get(c.id);
        return p ? { ...c, price: p.price, supplierName: p.supplierName } : c;
      });

    // 1. Operational Chemicals listener (scoped to isActive == true for technicians)
    const chemQuery =
      session.role === 'super_admin'
        ? collection(db, 'chemicals')
        : query(collection(db, 'chemicals'), where('isActive', '==', true));

    unsubscribers.push(
      onSnapshot(
        chemQuery,
        (snap) => {
          const loaded: ChemicalItem[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: String(data.name ?? ''),
              category: data.category as ChemicalItem['category'],
              unit: data.unit as ChemicalUnit,
              totalPurchased: Number(data.totalPurchased ?? 0),
              currentRemaining: Number(data.currentRemaining ?? 0),
              purchaseDate: String(data.purchaseDate ?? ''),
              expiryDate: String(data.expiryDate ?? ''),
              isActive: Boolean(data.isActive ?? true),
            };
          });
          setRawChemicals(mergePricing(loaded));
          setDataLoading(false);
        },
        (error) => {
          setCloudError(error.message);
          handleFirestoreError(error, OperationType.LIST, 'chemicals');
        }
      )
    );

    // 2. Super Admin ONLY: Chemical Pricing listener
    if (session.role === 'super_admin') {
      unsubscribers.push(
        onSnapshot(
          collection(db, 'chemicalPricing'),
          (snap) => {
            pricingMap.clear();
            snap.docs.forEach((d) => {
              const data = d.data();
              pricingMap.set(d.id, {
                price: Number(data.price ?? 0),
                supplierName: String(data.supplierName ?? ''),
              });
            });
            setRawChemicals((prev) => mergePricing(prev));
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, 'chemicalPricing');
          }
        )
      );
    }

    // 3. Technicians listener (scoped for non-admin)
    const techQuery =
      session.role === 'super_admin'
        ? collection(db, 'technicians')
        : query(collection(db, 'technicians'), where('authUid', '==', firebaseUser.uid));

    unsubscribers.push(
      onSnapshot(
        techQuery,
        async (snap) => {
          const loaded: TechnicianProfile[] = await Promise.all(
            snap.docs.map(async (d) => {
              const data = d.data();
              let phone = '';
              let email = '';
              try {
                const credSnap = await getDoc(
                  doc(db, 'technicians', d.id, 'private', 'credentials')
                );
                if (credSnap.exists()) {
                  phone = String(credSnap.data().phone ?? '');
                  email = String(credSnap.data().email ?? '');
                }
              } catch {
                // Restricted for non-owner
              }
              return {
                id: d.id,
                techCode: String(data.techCode ?? ''),
                name: String(data.name ?? ''),
                phone,
                email,
                password: '',
                assignedChemicalIds: Array.isArray(data.assignedChemicalIds)
                  ? data.assignedChemicalIds.map(String)
                  : [],
                status: (data.status as 'Active' | 'Inactive') ?? 'Active',
                authUid: String(data.authUid ?? ''),
              };
            })
          );
          setTechnicians(loaded);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'technicians');
        }
      )
    );

    // 4. Usage Logs listener (strictly scoped to own UID for technicians)
    const logsQuery =
      session.role === 'super_admin'
        ? collection(db, 'usageLogs')
        : query(
            collection(db, 'usageLogs'),
            where('technicianAuthUid', '==', firebaseUser.uid)
          );

    unsubscribers.push(
      onSnapshot(
        logsQuery,
        (snap) => {
          const loaded: UsageLogEntry[] = snap.docs
            .map((d) => {
              const data = d.data();
              const matchedChem = INITIAL_CHEMICALS.find(
                (c) => c.id === data.chemicalId
              );
              return {
                id: d.id,
                chemicalId: String(data.chemicalId ?? ''),
                chemicalName: String(data.chemicalName ?? ''),
                chemicalCategory: matchedChem?.category ?? 'General Pest',
                technicianId: String(data.technicianId ?? ''),
                technicianCode: String(data.technicianCode ?? ''),
                technicianName: String(data.technicianName ?? ''),
                clientLocation: String(data.clientLocation ?? ''),
                quantityUsed: Number(data.quantityUsed ?? 0),
                unitUsed: data.unitUsed as ChemicalUnit,
                deductedStockQuantity: Number(data.deductedStockQuantity ?? 0),
                stockUnit: data.stockUnit as ChemicalUnit,
                areaTreated: String(data.areaTreated ?? ''),
                photoDataUrl: data.photoUrl ? String(data.photoUrl) : undefined,
                usedAtIso: String(data.usedAtIso ?? new Date().toISOString()),
              };
            })
            .sort((a, b) => b.usedAtIso.localeCompare(a.usedAtIso));
          setUsageLogs(loaded);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'usageLogs');
        }
      )
    );

    // 5. Company Settings listener
    unsubscribers.push(
      onSnapshot(
        doc(db, 'settings', 'company'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            setSettings({
              companyName: String(data.companyName ?? DEFAULT_COMPANY_SETTINGS.companyName),
              municipalityLicense: String(
                data.municipalityLicense ?? DEFAULT_COMPANY_SETTINGS.municipalityLicense
              ),
              city: String(data.city ?? DEFAULT_COMPANY_SETTINGS.city),
              lowStockPercentThreshold: Number(data.lowStockPercentThreshold ?? 10),
              lowStockUnitThreshold: Number(data.lowStockUnitThreshold ?? 5),
              currency: 'AED',
              dubaiSites: Array.isArray(data.dubaiSites)
                ? data.dubaiSites.map(String)
                : DEFAULT_COMPANY_SETTINGS.dubaiSites,
            });
          }
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, 'settings/company');
        }
      )
    );

    return () => {
      unsubscribers.forEach((fn) => fn());
    };
  }, [firebaseUser, session?.mode, session?.role]);

  // Active Technician record for Technician Role
  const activeTechnician = useMemo(() => {
    if (!session || session.role !== 'technician') return null;
    return (
      technicians.find(
        (t) =>
          t.id === session.technicianId ||
          t.techCode.toUpperCase() === (session.techCode ?? '').toUpperCase()
      ) ?? null
    );
  }, [session, technicians]);

  // Role-filtered & price-sanitized chemicals
  const chemicals = useMemo(() => {
    if (session?.role === 'technician') {
      const assignedIds = activeTechnician?.assignedChemicalIds ?? [];
      const filtered =
        assignedIds.length > 0
          ? rawChemicals.filter((c) => c.isActive && assignedIds.includes(c.id))
          : rawChemicals.filter((c) => c.isActive);
      return filtered.map(sanitizeChemicalForTechnician);
    }
    return rawChemicals;
  }, [rawChemicals, session?.role, activeTechnician]);

  // Authentication Actions
  const signInWithGoogleAdmin = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      return { ok: true };
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Google sign-in was cancelled or blocked.';
      return { ok: false, error: msg };
    }
  }, []);

  const signInDemoAdmin = useCallback(() => {
    const demoAdmin: AuthSession = {
      role: 'super_admin',
      displayName: 'Khalid Al Suwaidi',
      email: BOOTSTRAPPED_ADMIN_EMAIL,
      mode: 'demo',
    };
    setSession(demoAdmin);
    writeStorage(STORAGE_KEYS.demoSession, demoAdmin);
  }, []);

  const signInTechnician = useCallback(
    async (techCode: string, password: string) => {
      const cleanedCode = techCode.trim().toUpperCase();
      const cleanedPw = password.trim();
      if (!cleanedCode || !cleanedPw) {
        return { ok: false, error: 'Please enter both Technician ID and Password.' };
      }

      const matched = technicians.find(
        (t) => t.techCode.toUpperCase() === cleanedCode
      );
      if (!matched) {
        return {
          ok: false,
          error: `Technician ID "${cleanedCode}" not found. Check with your Super Admin.`,
        };
      }
      if (matched.status !== 'Active') {
        return {
          ok: false,
          error: 'This technician account is currently inactive.',
        };
      }
      if (matched.password !== cleanedPw) {
        return { ok: false, error: 'Incorrect password. Please try again.' };
      }

      const techSession: AuthSession = {
        role: 'technician',
        displayName: matched.name,
        email: matched.email,
        technicianId: matched.id,
        techCode: matched.techCode,
        mode: 'demo',
      };
      setSession(techSession);
      writeStorage(STORAGE_KEYS.demoSession, techSession);
      return { ok: true };
    },
    [technicians]
  );

  const logout = useCallback(async () => {
    if (auth.currentUser) {
      await firebaseSignOut(auth);
    }
    setSession(null);
    window.localStorage.removeItem(STORAGE_KEYS.demoSession);
  }, []);

  // Chemical CRUD (Super Admin ONLY)
  const addChemical = useCallback(
    async (input: AddChemicalInput) => {
      if (session?.role !== 'super_admin') {
        return { ok: false, error: 'Only Super Admin can add chemicals.' };
      }
      const name = input.name.trim().slice(0, 120);
      const supplierName = input.supplierName.trim().slice(0, 160);
      if (name.length < 2) return { ok: false, error: 'Chemical name is required.' };
      if (input.totalPurchased <= 0) {
        return { ok: false, error: 'Total quantity purchased must be greater than zero.' };
      }
      if (input.currentRemaining < 0 || input.currentRemaining > input.totalPurchased) {
        return {
          ok: false,
          error: 'Current remaining cannot exceed total purchased or be negative.',
        };
      }

      const id = generateId('chem');
      const newChem: ChemicalItem = {
        id,
        name,
        category: input.category,
        unit: input.unit,
        totalPurchased: Number(input.totalPurchased),
        currentRemaining: Number(input.currentRemaining),
        price: Number(input.price),
        supplierName: supplierName || 'Approved UAE Supplier',
        purchaseDate: input.purchaseDate,
        expiryDate: input.expiryDate,
        isActive: true,
      };

      if (session.mode === 'firebase') {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'chemicals', id), {
            id,
            name: newChem.name,
            category: newChem.category,
            unit: newChem.unit,
            totalPurchased: newChem.totalPurchased,
            currentRemaining: newChem.currentRemaining,
            purchaseDate: newChem.purchaseDate,
            expiryDate: newChem.expiryDate,
            isActive: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'chemicalPricing', id), {
            chemicalId: id,
            price: newChem.price ?? 0,
            currency: 'AED',
            supplierName: newChem.supplierName ?? 'Approved UAE Supplier',
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `chemicals/${id}`);
        }
      } else {
        setRawChemicals((prev) => [newChem, ...prev]);
      }
      return { ok: true };
    },
    [session]
  );

  const updateChemical = useCallback(
    async (id: string, input: AddChemicalInput) => {
      if (session?.role !== 'super_admin') {
        return { ok: false, error: 'Only Super Admin can edit chemical stock.' };
      }
      if (input.totalPurchased <= 0) {
        return { ok: false, error: 'Total quantity purchased must be greater than zero.' };
      }
      if (input.currentRemaining < 0 || input.currentRemaining > input.totalPurchased) {
        return {
          ok: false,
          error: 'Current remaining cannot exceed total purchased or be negative.',
        };
      }

      const name = input.name.trim().slice(0, 120);
      const supplierName = input.supplierName.trim().slice(0, 160);

      if (session.mode === 'firebase') {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'chemicals', id), {
            name,
            category: input.category,
            unit: input.unit,
            totalPurchased: Number(input.totalPurchased),
            currentRemaining: Number(input.currentRemaining),
            purchaseDate: input.purchaseDate,
            expiryDate: input.expiryDate,
            updatedAt: serverTimestamp(),
          });
          batch.set(
            doc(db, 'chemicalPricing', id),
            {
              chemicalId: id,
              price: Number(input.price),
              currency: 'AED',
              supplierName: supplierName || 'Approved UAE Supplier',
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `chemicals/${id}`);
        }
      } else {
        setRawChemicals((prev) =>
          prev.map((c) =>
            c.id === id
              ? {
                  ...c,
                  name,
                  category: input.category,
                  unit: input.unit,
                  totalPurchased: Number(input.totalPurchased),
                  currentRemaining: Number(input.currentRemaining),
                  price: Number(input.price),
                  supplierName,
                  purchaseDate: input.purchaseDate,
                  expiryDate: input.expiryDate,
                }
              : c
          )
        );
      }
      return { ok: true };
    },
    [session]
  );

  const deleteChemical = useCallback(
    async (id: string) => {
      if (session?.role !== 'super_admin') {
        return { ok: false, error: 'Only Super Admin can delete chemicals.' };
      }
      if (session.mode === 'firebase') {
        try {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'chemicals', id));
          batch.delete(doc(db, 'chemicalPricing', id));
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `chemicals/${id}`);
        }
      } else {
        setRawChemicals((prev) => prev.filter((c) => c.id !== id));
      }
      return { ok: true };
    },
    [session]
  );

  // Technician Management (Super Admin ONLY)
  const addTechnician = useCallback(
    async (input: AddTechnicianInput) => {
      if (session?.role !== 'super_admin') {
        return { ok: false, error: 'Only Super Admin can add technicians.' };
      }
      const cleanName = input.name.trim().slice(0, 120);
      const cleanPhone = input.phone.trim().slice(0, 32);
      const cleanCode = input.techCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      const cleanPassword = input.password.trim();

      if (cleanName.length < 2) return { ok: false, error: 'Technician name is required.' };
      if (cleanPhone.length < 7) return { ok: false, error: 'Valid UAE phone number is required.' };
      if (cleanCode.length < 3) return { ok: false, error: 'Technician ID must be at least 3 characters.' };
      if (cleanPassword.length < 6) return { ok: false, error: 'Password must be at least 6 characters.' };
      if (technicians.some((t) => t.techCode.toUpperCase() === cleanCode)) {
        return { ok: false, error: `Technician ID "${cleanCode}" already exists.` };
      }

      const id = generateId('tech');
      const assigned = input.assignedChemicalIds.slice(0, 50);
      const email =
        input.email?.trim() ||
        `${cleanCode.toLowerCase()}@instantpest.ae`;

      const newTech: TechnicianProfile = {
        id,
        techCode: cleanCode,
        name: cleanName,
        phone: cleanPhone,
        email,
        password: cleanPassword,
        assignedChemicalIds: assigned,
        status: 'Active',
      };

      if (session.mode === 'firebase') {
        try {
          const pwHash = await hashPassword(cleanPassword);
          const batch = writeBatch(db);
          batch.set(doc(db, 'technicians', id), {
            id,
            techCode: cleanCode,
            name: cleanName,
            assignedChemicalIds: assigned,
            status: 'Active',
            authUid: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'technicians', id, 'private', 'credentials'), {
            phone: cleanPhone,
            passwordHash: pwHash,
            email,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `technicians/${id}`);
        }
      } else {
        setTechnicians((prev) => [...prev, newTech]);
      }
      return { ok: true };
    },
    [session, technicians]
  );

  const updateTechnicianAssignments = useCallback(
    async (techId: string, chemicalIds: string[], status: 'Active' | 'Inactive') => {
      if (session?.role !== 'super_admin') {
        return { ok: false, error: 'Only Super Admin can modify technicians.' };
      }
      const boundedIds = chemicalIds.slice(0, 50);
      if (session.mode === 'firebase') {
        try {
          await updateDoc(doc(db, 'technicians', techId), {
            assignedChemicalIds: boundedIds,
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `technicians/${techId}`);
        }
      } else {
        setTechnicians((prev) =>
          prev.map((t) =>
            t.id === techId
              ? { ...t, assignedChemicalIds: boundedIds, status }
              : t
          )
        );
      }
      return { ok: true };
    },
    [session]
  );

  const deleteTechnician = useCallback(
    async (techId: string) => {
      if (session?.role !== 'super_admin') {
        return { ok: false, error: 'Only Super Admin can delete technicians.' };
      }
      if (session.mode === 'firebase') {
        try {
          await deleteDoc(doc(db, 'technicians', techId, 'private', 'credentials'));
          await deleteDoc(doc(db, 'technicians', techId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `technicians/${techId}`);
        }
      } else {
        setTechnicians((prev) => prev.filter((t) => t.id !== techId));
      }
      return { ok: true };
    },
    [session]
  );

  // Daily Usage Entry + Automatic Main Stock Deduction
  const submitUsageEntry = useCallback(
    async (input: SubmitUsageInput) => {
      if (!session) return { ok: false, error: 'Please sign in first.' };

      const targetChem = rawChemicals.find((c) => c.id === input.chemicalId);
      if (!targetChem) {
        return { ok: false, error: 'Selected chemical could not be found.' };
      }

      const cleanSite = input.clientLocation.trim().slice(0, 200);
      const cleanArea = input.areaTreated.trim().slice(0, 180);
      if (cleanSite.length < 2) {
        return { ok: false, error: 'Please select or enter a client/site location.' };
      }
      if (cleanArea.length < 2) {
        return { ok: false, error: 'Please specify the area treated.' };
      }

      const deduction = calculateStockDeduction(
        targetChem,
        input.quantityUsed,
        input.unitUsed
      );
      if (!deduction.ok) {
        return { ok: false, error: deduction.error };
      }

      const resolvedTech =
        session.role === 'technician'
          ? activeTechnician ?? {
              id: session.technicianId ?? 'tech-field',
              techCode: session.techCode ?? 'TECH-DXB',
              name: session.displayName,
            }
          : technicians.find((t) => t.id === input.technicianIdOverride) ??
            technicians[0] ?? {
              id: 'tech-admin',
              techCode: 'ADMIN-OP',
              name: session.displayName,
            };

      const logId = generateId('log');
      const nowIso = new Date().toISOString();
      const safePhoto =
        input.photoDataUrl && input.photoDataUrl.length <= 145000
          ? input.photoDataUrl
          : '';

      const newLog: UsageLogEntry = {
        id: logId,
        chemicalId: targetChem.id,
        chemicalName: targetChem.name,
        chemicalCategory: targetChem.category,
        technicianId: resolvedTech.id,
        technicianCode: resolvedTech.techCode,
        technicianName: resolvedTech.name,
        clientLocation: cleanSite,
        quantityUsed: Number(input.quantityUsed),
        unitUsed: input.unitUsed,
        deductedStockQuantity: deduction.deducted,
        stockUnit: targetChem.unit,
        areaTreated: cleanArea,
        photoDataUrl: safePhoto || undefined,
        usedAtIso: nowIso,
      };

      if (session.mode === 'firebase') {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'usageLogs', logId), {
            id: logId,
            chemicalId: newLog.chemicalId,
            chemicalName: newLog.chemicalName,
            technicianId: newLog.technicianId,
            technicianCode: newLog.technicianCode,
            technicianName: newLog.technicianName,
            technicianAuthUid: auth.currentUser?.uid ?? 'admin',
            clientLocation: newLog.clientLocation,
            quantityUsed: newLog.quantityUsed,
            unitUsed: newLog.unitUsed,
            deductedStockQuantity: newLog.deductedStockQuantity,
            stockUnit: newLog.stockUnit,
            areaTreated: newLog.areaTreated,
            photoUrl: safePhoto,
            usedAtIso: nowIso,
            createdAt: serverTimestamp(),
          });
          batch.update(doc(db, 'chemicals', targetChem.id), {
            currentRemaining: deduction.nextRemaining,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `usageLogs/${logId}`);
        }
      } else {
        setRawChemicals((prev) =>
          prev.map((c) =>
            c.id === targetChem.id
              ? { ...c, currentRemaining: deduction.nextRemaining }
              : c
          )
        );
        setUsageLogs((prev) => [newLog, ...prev]);
      }

      return { ok: true, deducted: deduction.deducted };
    },
    [session, rawChemicals, activeTechnician, technicians]
  );

  // Settings Update (Super Admin ONLY)
  const updateCompanySettings = useCallback(
    async (next: CompanySettings) => {
      if (session?.role !== 'super_admin') {
        return { ok: false, error: 'Only Super Admin can update system settings.' };
      }
      const sanitized: CompanySettings = {
        companyName: next.companyName.trim().slice(0, 140),
        municipalityLicense: next.municipalityLicense.trim().slice(0, 80),
        city: next.city.trim().slice(0, 80),
        lowStockPercentThreshold: Math.min(50, Math.max(1, Number(next.lowStockPercentThreshold))),
        lowStockUnitThreshold: Math.min(100, Math.max(1, Number(next.lowStockUnitThreshold))),
        currency: 'AED',
        dubaiSites: next.dubaiSites
          .map((s) => s.trim().slice(0, 160))
          .filter(Boolean)
          .slice(0, 50),
      };

      if (session.mode === 'firebase') {
        try {
          await setDoc(doc(db, 'settings', 'company'), {
            ...sanitized,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'settings/company');
        }
      } else {
        setSettings(sanitized);
      }
      return { ok: true };
    },
    [session]
  );

  const resetDemoData = useCallback(() => {
    setRawChemicals(INITIAL_CHEMICALS);
    setTechnicians(INITIAL_TECHNICIANS);
    setUsageLogs(createInitialUsageLogs());
    setSettings(DEFAULT_COMPANY_SETTINGS);
  }, []);

  const value = useMemo<AppDataContextValue>(
    () => ({
      session,
      authLoading,
      dataLoading,
      cloudError,
      chemicals,
      technicians,
      usageLogs,
      settings,
      activeTechnician,
      signInWithGoogleAdmin,
      signInDemoAdmin,
      signInTechnician,
      logout,
      addChemical,
      updateChemical,
      deleteChemical,
      addTechnician,
      updateTechnicianAssignments,
      deleteTechnician,
      submitUsageEntry,
      updateCompanySettings,
      resetDemoData,
    }),
    [
      session,
      authLoading,
      dataLoading,
      cloudError,
      chemicals,
      technicians,
      usageLogs,
      settings,
      activeTechnician,
      signInWithGoogleAdmin,
      signInDemoAdmin,
      signInTechnician,
      logout,
      addChemical,
      updateChemical,
      deleteChemical,
      addTechnician,
      updateTechnicianAssignments,
      deleteTechnician,
      submitUsageEntry,
      updateCompanySettings,
      resetDemoData,
    ]
  );

  return (
    <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
  );
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used inside AppDataProvider');
  }
  return ctx;
}
