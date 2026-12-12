import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowRight, AlertTriangle, Lock, QrCode } from 'lucide-react';
import { api } from '../api';
import Button from '../components/ui/Button';
import TreeHandsLogo from '../components/ui/TreeHandsLogo';

export default function LoginPage({ onLoginSuccess }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [qrInput, setQrInput] = useState('ORD-2026-1001');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getDemoAccounts()
      .then((list) => setDemoAccounts((list || []).filter((acc) => acc.role !== 'ADMIN')))
      .catch(() => {});
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await api.login(email, password);
      onLoginSuccess(data);
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  }

  async function quickLogin(accountEmail) {
    setEmail(accountEmail);
    setPassword('arbor-demo-pass');
    setError('');
    setBusy(true);
    try {
      const data = await api.login(accountEmail, 'arbor-demo-pass');
      onLoginSuccess(data);
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[#F7F8F5] flex flex-col justify-center p-4 sm:p-6">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-[#DCE3DD] shadow-[0_12px_32px_rgba(17,30,21,0.12)] bg-white">
        {/* Left Brand Panel */}
        <div className="lg:col-span-5 bg-[#162A1B] text-white p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-black border border-white/20 flex items-center justify-center">
              <TreeHandsLogo
                className="w-10 h-10"
                trunkColor="#F2E4D8"
                leafColor="#B7E4AE"
                accentLeafColor="#74C365"
              />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#74C365]">
                Padmanabhapuram Sub-Collector&apos;s Office · KKH-42
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
                ARBOR-KK
              </h1>
              <p className="text-xs text-white/75 leading-relaxed mt-2">
                Digital Tree-Cutting Permission Workflow (Revenue &amp; Forest Parallel Channels),
                Hill Area Committee Governance &amp; Real-Time Edge Sensor Monitoring for
                Kanniyakumari District.
              </p>
            </div>

            {/* Public QR Order Check Widget */}
            <div className="rounded-xl bg-black/40 border border-white/15 p-3.5 space-y-2">
              <div className="text-[11px] font-bold text-[#B7E4AE] flex items-center gap-1.5">
                <QrCode className="w-3.5 h-3.5" /> Public Permit Order QR Verification
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Order No (e.g. ORD-2026-1001)"
                  className="flex-1 bg-white/10 border border-white/20 rounded-lg px-2.5 h-8 text-xs text-white placeholder:text-white/50 font-mono"
                />
                <Button
                  size="xs"
                  variant="accent"
                  onClick={() => navigate(`/verify/${encodeURIComponent(qrInput.trim())}`)}
                >
                  Verify QR
                </Button>
              </div>
              <div className="text-[10px] text-white/60">
                Displays order validity, village &amp; approved trees only (zero personal data).
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-white/8 border border-white/15 p-3.5 text-[11px] text-white/85 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-[#B7E4AE]">
              <ShieldCheck className="w-4 h-4" /> Decision Authority Principle
            </div>
            <p className="leading-relaxed text-white/75">
              The system supports officials. The competent authority decides. Dummy/sample data only.
            </p>
          </div>
        </div>

        {/* Right Sign-in & Dummy Role Switcher */}
        <div className="lg:col-span-7 p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="text-lg font-extrabold text-[#111E15]">Official &amp; Citizen Sign-In</h2>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#A91101] font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-semibold text-[#4F6258] mb-1">Email Address</label>
              <input
                type="email"
                required
                placeholder="role@arbor-kk.example"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="kkh-input w-full px-3 h-9 text-xs"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-semibold text-[#4F6258] mb-1">Password</label>
              <input
                type="password"
                required
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="kkh-input w-full px-3 h-9 text-xs"
              />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" variant="primary" size="sm" pill className="w-full h-9" disabled={busy}>
                <Lock className="w-3 h-3 text-[#74C365]" />
                <span>Sign In</span>
                <ArrowRight className="w-3 h-3" />
              </Button>
            </div>
          </form>

          {demoAccounts.length > 0 && (
            <div className="pt-4 border-t border-[#DCE3DD] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#4F6258]">
                  One-Click Sample Role Logins ({demoAccounts.length} Roles · Password: arbor-demo-pass)
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[340px] overflow-y-auto pr-1">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={busy}
                    onClick={() => quickLogin(acc.email)}
                    className="btn-tactile text-left px-3 py-2 rounded-xl border border-[#DCE3DD] bg-[#F7F8F5] hover:bg-[#EFF2ED] cursor-pointer"
                  >
                    <div className="text-[11px] font-extrabold text-[#162A1B] truncate">
                      {acc.role}
                    </div>
                    <div className="text-[11px] text-[#111E15] font-medium truncate">
                      {acc.name}
                    </div>
                    <div className="text-[10px] font-mono text-[#4F6258] truncate">
                      {acc.departmentTitle || acc.email}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
