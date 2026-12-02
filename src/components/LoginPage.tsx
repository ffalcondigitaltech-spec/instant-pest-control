import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';

const HERO_IMAGE = '/src/assets/images/login_dubai_facility_1796188652801.jpg';

export function LoginPage() {
  const { signInWithGoogleAdmin, signInDemoAdmin, signInTechnician } = useAppData();
  const [portalTab, setPortalTab] = useState<'admin' | 'technician'>('admin');
  const [techCode, setTechCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleGoogleLogin = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    const res = await signInWithGoogleAdmin();
    if (!res.ok) {
      setErrorMsg(res.error || 'Unable to sign in with Google.');
    }
    setSubmitting(false);
  };

  const handleTechSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    const res = await signInTechnician(techCode, password);
    if (!res.ok) {
      setErrorMsg(res.error || 'Invalid credentials.');
    }
    setSubmitting(false);
  };

  const fillDemoTech = (code: string) => {
    setTechCode(code);
    setPassword('Dubai@2026');
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen bg-[#F7F9FB] flex flex-col lg:flex-row">
      {/* Left Architectural Brand Panel (Desktop) */}
      <div className="relative lg:w-[46%] xl:w-[48%] bg-[#0B1F3A] text-white flex flex-col justify-between overflow-hidden min-h-[260px] lg:min-h-screen">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE}
            alt="Dubai commercial headquarters served by Instant Pest Control"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0B1F3A] via-[#0F2C4D] to-[#114232]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#08172B] via-[#0B1F3A]/65 to-[#0B1F3A]/45" />

        {/* Brand Mark */}
        <div className="relative z-10 p-8 lg:p-12 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#16A34A] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <div>
            <p className="font-display font-bold text-lg tracking-tight text-white leading-tight">
              Instant Pest Control
            </p>
            <p className="text-xs text-slate-300">
              Dubai Chemical & Field Operations
            </p>
          </div>
        </div>

        {/* Bottom Editorial Context */}
        <div className="relative z-10 p-8 lg:p-12 max-w-xl">
          <p className="text-xs font-medium text-emerald-300 mb-3">
            Dubai Municipality Approved Operations · DM-PC-2026-4418
          </p>
          <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight mb-4">
            Precision Chemical Inventory &amp; Field Consumption Control
          </h1>
          <p className="text-sm lg:text-base text-slate-200 leading-relaxed mb-8">
            Centralize main warehouse stock across termiticides, larvicides, and rodenticides while field technicians log daily Dubai site treatments with automatic real-time stock deduction.
          </p>

          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/15">
            <div>
              <p className="font-mono text-xl font-semibold text-white tabular-nums">12+</p>
              <p className="text-xs text-slate-300 mt-1">Approved Chemicals</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold text-emerald-400 tabular-nums">Auto</p>
              <p className="text-xs text-slate-300 mt-1">Stock Deduction</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold text-white tabular-nums">&lt;10%</p>
              <p className="text-xs text-slate-300 mt-1">Red Alert Guard</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <main className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <p className="text-xs font-medium text-emerald-700 mb-2">
              Instant Pest Control Management System
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
              Sign in to your workspace
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Select your operational role to access inventory controls or daily field usage logging.
            </p>
          </div>

          {/* Role Switcher Tabs */}
          <div
            role="tablist"
            aria-label="Login role portal"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-200/80 rounded-lg mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={portalTab === 'admin'}
              onClick={() => {
                setPortalTab('admin');
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                portalTab === 'admin'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-slate-700 hover:text-[#0B1F3A]'
              }`}
            >
              <Building2 className="w-4 h-4 shrink-0" />
              Super Admin
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={portalTab === 'technician'}
              onClick={() => {
                setPortalTab('technician');
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                portalTab === 'technician'
                  ? 'bg-[#15803D] text-white'
                  : 'text-slate-700 hover:text-[#0B1F3A]'
              }`}
            >
              <UserCheck className="w-4 h-4 shrink-0" />
              Technician
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
            >
              {errorMsg}
            </div>
          )}

          {portalTab === 'admin' ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
              <div>
                <h3 className="text-base font-semibold text-[#0B1F3A]">
                  Super Admin Control Center
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Full access to chemical stock, AED purchase pricing, supplier records, technician accounts, and compliance reports.
                </p>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleLogin}
                className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-lg bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#132E52] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                {submitting ? 'Connecting to Firebase...' : 'Sign in with Google (Firebase Cloud)'}
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200" />
                <span className="px-3 text-xs text-slate-500">or test immediately</span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              <button
                type="button"
                onClick={signInDemoAdmin}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#15803D] text-white text-sm font-semibold hover:bg-[#166534] transition-colors cursor-pointer"
              >
                Launch Super Admin Workspace
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <p className="text-xs text-slate-500 leading-relaxed pt-1">
                Cloud login syncs live with Firestore using verified Google credentials. Demo workspace preloads 12 Dubai chemicals and sample usage logs locally.
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleTechSubmit}
              className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
            >
              <div>
                <h3 className="text-base font-semibold text-[#0B1F3A]">
                  Field Technician Mobile Login
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  View today&apos;s site treatments and log chemical consumption with automatic main stock deduction.
                </p>
              </div>

              <div>
                <label
                  htmlFor="tech-id-input"
                  className="block text-sm font-medium text-[#0B1F3A] mb-1.5"
                >
                  Technician ID
                </label>
                <input
                  id="tech-id-input"
                  type="text"
                  value={techCode}
                  onChange={(e) => setTechCode(e.target.value)}
                  placeholder="e.g. TECH-DXB-01"
                  autoComplete="username"
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0B1F3A] font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                />
              </div>

              <div>
                <label
                  htmlFor="tech-password-input"
                  className="block text-sm font-medium text-[#0B1F3A] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="tech-password-input"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter technician password"
                    autoComplete="current-password"
                    required
                    className="w-full pl-3.5 pr-11 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-[#0B1F3A] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#15803D] text-white text-sm font-semibold hover:bg-[#166534] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4 shrink-0" />
                {submitting ? 'Verifying...' : 'Sign In as Technician'}
              </button>

              <div className="pt-4 border-t border-slate-200">
                <p className="text-xs font-medium text-slate-600 mb-2.5">
                  Quick-fill test credentials (Password: <span className="font-mono text-[#0B1F3A]">Dubai@2026</span>)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => fillDemoTech('TECH-DXB-01')}
                    className="py-2 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-left transition-colors cursor-pointer"
                  >
                    <span className="block font-mono text-xs font-semibold text-[#0B1F3A]">
                      TECH-DXB-01
                    </span>
                    <span className="block text-xs text-slate-600 truncate">
                      Tariq Al Mansoori
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoTech('TECH-DXB-02')}
                    className="py-2 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-left transition-colors cursor-pointer"
                  >
                    <span className="block font-mono text-xs font-semibold text-[#0B1F3A]">
                      TECH-DXB-02
                    </span>
                    <span className="block text-xs text-slate-600 truncate">
                      Bilal Hassan
                    </span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
