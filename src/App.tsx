import React, { useEffect, useState } from 'react';
import { AppDataProvider, useAppData } from './context/AppDataContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPage } from './components/LoginPage';
import { AppShell } from './components/AppShell';
import { AdminDashboardPage } from './components/AdminDashboardPage';
import { TechnicianDashboardPage } from './components/TechnicianDashboardPage';
import { InventoryPage } from './components/InventoryPage';
import { UsageEntryPage } from './components/UsageEntryPage';
import { TechniciansPage } from './components/TechniciansPage';
import { ReportsPage } from './components/ReportsPage';
import { SettingsPage } from './components/SettingsPage';
import type { NavSection } from './types';

function WorkspaceRouter() {
  const { session, authLoading } = useAppData();
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [addChemicalTrigger, setAddChemicalTrigger] = useState(0);

  // Enforce role access boundaries whenever role changes
  useEffect(() => {
    if (!session) {
      setActiveSection('dashboard');
      return;
    }
    if (
      session.role === 'technician' &&
      !(['dashboard', 'usage', 'inventory'] as NavSection[]).includes(activeSection)
    ) {
      setActiveSection('dashboard');
    }
  }, [session, activeSection]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F7F9FB] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-9 h-9 border-2 border-[#0B1F3A] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">
            Loading Instant Pest Control workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginPage />;
  }

  const isAdmin = session.role === 'super_admin';

  // Contextual single primary top-bar action per section
  let primaryActionLabel: string | undefined;
  let onPrimaryAction: (() => void) | undefined;

  if (isAdmin) {
    if (activeSection === 'dashboard') {
      primaryActionLabel = 'Log Usage';
      onPrimaryAction = () => setActiveSection('usage');
    } else if (activeSection === 'inventory') {
      primaryActionLabel = 'Add Chemical';
      onPrimaryAction = () => setAddChemicalTrigger((c) => c + 1);
    }
  } else if (activeSection === 'inventory') {
    primaryActionLabel = 'Log Usage';
    onPrimaryAction = () => setActiveSection('usage');
  }

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      primaryActionLabel={primaryActionLabel}
      onPrimaryAction={onPrimaryAction}
    >
      {activeSection === 'dashboard' &&
        (isAdmin ? (
          <AdminDashboardPage onNavigate={setActiveSection} />
        ) : (
          <TechnicianDashboardPage onNavigate={setActiveSection} />
        ))}

      {activeSection === 'inventory' && (
        <InventoryPage openAddTrigger={addChemicalTrigger} />
      )}

      {activeSection === 'usage' && <UsageEntryPage />}

      {isAdmin && activeSection === 'technicians' && <TechniciansPage />}

      {isAdmin && activeSection === 'reports' && <ReportsPage />}

      {isAdmin && activeSection === 'settings' && <SettingsPage />}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppDataProvider>
        <WorkspaceRouter />
      </AppDataProvider>
    </ErrorBoundary>
  );
}
