import React, { useState } from 'react';
import {
  Activity,
  ShieldCheck,
  Radio,
  CheckCircle2,
  AlertTriangle,
  Link2,
  Printer,
  Zap,
  FileStack,
  HardHat,
  ShieldAlert,
} from 'lucide-react';

export default function AdminAuditControlRoom({
  applications,
  selectedApp,
  auditData,
  alerts,
  onAcknowledgeAlert,
  onSimulateAlert,
  onOpenRegister,
  busy,
}) {
  const [tab, setTab] = useState('ALERTS'); // ALERTS | LEDGER | REGISTER
  const totalApps = applications.length;
  const flaggedCount = applications.filter(
    (a) => a.status === 'FLAGGED_AT_CHECKPOST' || a.loadComparison?.status === 'CRITICAL_DISCREPANCY'
  ).length;
  const totalWorkers = applications.reduce((s, a) => s + (a.workers?.length || 0), 0);
  const creditedWorkers = applications.reduce(
    (s, a) => s + (a.workers?.filter((w) => w.dbtStatus === 'Credited via PFMS/DBT').length || 0),
    0
  );
  const unackCount = alerts.filter((a) => !a.acknowledged).length;
  const chainOk = auditData?.verification?.valid;

  return (
    <div className="space-y-4">
      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] p-4 shadow-xs flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold text-[#55643D] uppercase tracking-wide">
              Total Cases
            </div>
            <div className="text-2xl font-extrabold text-[#1E281B] mt-1 tabular-nums">
              {totalApps}
            </div>
            <div className="text-[11px] text-[#55643D] mt-0.5">Padmanabhapuram Division</div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#EAE3D2] text-[#3B492C] flex items-center justify-center shrink-0">
            <FileStack className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] p-4 shadow-xs flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold text-[#55643D] uppercase tracking-wide">
              AI Load Flags
            </div>
            <div className="text-2xl font-extrabold text-[#6F422B] mt-1 tabular-nums">
              {flaggedCount}
            </div>
            <div className="text-[11px] text-[#55643D] mt-0.5">Check-Post Interceptions</div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#6F422B]/12 text-[#6F422B] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] p-4 shadow-xs flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold text-[#55643D] uppercase tracking-wide">
              Worker DBT Paid
            </div>
            <div className="text-2xl font-extrabold text-[#3B492C] mt-1 tabular-nums">
              {creditedWorkers}/{totalWorkers}
            </div>
            <div className="text-[11px] text-[#55643D] mt-0.5">PFMS Direct Transfers</div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#EAE3D2] text-[#3B492C] flex items-center justify-center shrink-0">
            <HardHat className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] p-4 shadow-xs flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold text-[#55643D] uppercase tracking-wide">
              Ledger Integrity
            </div>
            <div
              className={`text-sm font-extrabold mt-2 ${
                chainOk ? 'text-[#3B492C]' : 'text-[#6F422B]'
              }`}
            >
              {chainOk ? 'SHA-256 VERIFIED' : 'TAMPER DETECTED'}
            </div>
            <div className="text-[11px] text-[#55643D] mt-0.5 tabular-nums">
              {auditData?.verification?.totalEntries || 0} chained blocks
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#EAE3D2] text-[#3B492C] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Control Room Tabbed Shell */}
      <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs overflow-hidden">
        <div className="px-5 flex flex-wrap items-center justify-between gap-2 bg-[#F5F1E8] border-b border-[#D4CBB6]">
          <div className="flex flex-wrap gap-1">
            {[
              {
                id: 'ALERTS',
                label: `Live Sensor & AI Alerts (${unackCount} open)`,
                icon: Radio,
              },
              {
                id: 'LEDGER',
                label: `SHA-256 Audit Ledger (${auditData?.logs?.length || 0})`,
                icon: Activity,
              },
              {
                id: 'REGISTER',
                label: 'Physical Office Register Sync',
                icon: Printer,
              },
            ].map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-3 text-xs font-bold border-b-2 transition cursor-pointer ${
                    active
                      ? 'border-[#6F422B] text-[#1E281B] bg-[#FBF9F4]'
                      : 'border-transparent text-[#55643D] hover:text-[#1E281B] hover:bg-[#FBF9F4]/60'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#6F422B]' : 'text-[#55643D]'}`} />
                  {t.label}
                </button>
              );
            })}
          </div>
          {tab === 'ALERTS' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onSimulateAlert(selectedApp?.id || null)}
              className="my-1.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6F422B] hover:bg-[#5A3421] text-[#FBF9F4] text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Zap className="w-3.5 h-3.5" />
              Simulate Live Edge Sensor Alert
            </button>
          )}
        </div>

        {tab === 'ALERTS' && (
          <div className="divide-y divide-[#D4CBB6]/60">
            {alerts.map((al) => (
              <div
                key={al.id}
                className={`p-4 sm:px-5 flex flex-wrap items-start justify-between gap-3 ${
                  !al.acknowledged && al.severity === 'CRITICAL' ? 'bg-[#6F422B]/8' : ''
                }`}
              >
                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                        al.severity === 'CRITICAL'
                          ? 'bg-[#6F422B] text-[#FBF9F4]'
                          : al.severity === 'HIGH'
                            ? 'bg-[#6F422B]/20 text-[#5A3421]'
                            : 'bg-[#D4CBB6]/60 text-[#1E281B]'
                      }`}
                    >
                      {al.severity}
                    </span>
                    <span className="text-xs font-bold text-[#1E281B]">{al.title}</span>
                    {al.applicationId && (
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#EAE3D2] text-[#2A3623] border border-[#D4CBB6]">
                        {al.applicationId}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#1E281B]/85">{al.message}</p>
                  <div className="text-[11px] text-[#55643D]">
                    Source: <strong>{al.source}</strong> · Zone: {al.zone} ·{' '}
                    {new Date(al.timestamp).toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  {al.acknowledged ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EAE3D2] text-[#2A3623] text-xs font-semibold border border-[#7C8A62]">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Acknowledged
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onAcknowledgeAlert(al.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#3B492C] hover:bg-[#2A3623] text-[#FBF9F4] text-xs font-bold cursor-pointer"
                    >
                      Acknowledge &amp; Dispatch
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'LEDGER' && (
          <div>
            <div className="px-5 py-2.5 bg-[#EAE3D2]/60 border-b border-[#D4CBB6] flex items-center justify-between text-xs">
              <span className="font-semibold text-[#2A3623]">
                Cryptographic Hash-Chain Verification Status
              </span>
              {chainOk ? (
                <span className="font-mono text-[#3B492C] font-bold">
                  ✓ 100% SHA-256 Chain Intact
                </span>
              ) : (
                <span className="font-mono text-[#6F422B] font-bold">
                  <AlertTriangle className="w-3.5 h-3.5 inline" /> Chain Broken
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#D4CBB6] bg-[#F5F1E8] text-[10px] uppercase text-[#3B492C]">
                    <th className="py-2.5 px-4">#</th>
                    <th className="py-2.5 px-4">Timestamp</th>
                    <th className="py-2.5 px-4">Actor &amp; Role</th>
                    <th className="py-2.5 px-4">Action &amp; Details</th>
                    <th className="py-2.5 px-4">SHA-256 Hash Chain</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4CBB6]/60">
                  {(auditData?.logs || []).map((log) => (
                    <tr key={log.id} className="hover:bg-[#EAE3D2]/30">
                      <td className="py-2.5 px-4 font-mono text-[#55643D] tabular-nums">
                        {log.index}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-[#55643D] tabular-nums">
                        {new Date(log.timestamp).toLocaleString('en-IN', {
                          dateStyle: 'short',
                          timeStyle: 'medium',
                        })}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-[#1E281B]">{log.actorName}</div>
                        <div className="text-[10px] text-[#55643D] font-semibold">
                          {log.actorRole}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-[#3B492C]">
                            {log.action}
                          </span>
                          {log.applicationId && (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#EAE3D2] text-[#2A3623]">
                              {log.applicationId}
                            </span>
                          )}
                        </div>
                        <div className="text-[#1E281B]/85 mt-0.5">{log.details}</div>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[10px]">
                        <div className="text-[#3B492C] font-semibold flex items-center gap-1">
                          <Link2 className="w-3 h-3 shrink-0" />
                          {log.hash.slice(0, 18)}...
                        </div>
                        <div className="text-[#55643D]/70">prev: {log.prevHash.slice(0, 12)}...</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'REGISTER' && (
          <div className="p-6">
            <div className="bg-[#2A3623] text-[#F4EFE4] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 border border-[#3B492C]">
              <div className="space-y-1 max-w-2xl">
                <div className="text-[10px] uppercase tracking-widest text-[#D9C598] font-bold">
                  Tamil Nadu Revenue Department · Form TC/KKH-42
                </div>
                <h3 className="text-base font-bold text-[#FBF9F4]">
                  Dual Online / Physical Office Register Copy
                </h3>
                <p className="text-xs text-[#F4EFE4]/85">
                  Renders an authoritative printable register synchronized 1:1 with the selected
                  digital record ({selectedApp?.id || 'None selected'}), including DSC signature
                  hashes, worker DBT summary, transit verification, and SHA-256 ledger anchor.
                </p>
              </div>
              <button
                type="button"
                disabled={!selectedApp}
                onClick={() => selectedApp && onOpenRegister(selectedApp)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FBF9F4] hover:bg-white text-[#6F422B] text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                <Printer className="w-4 h-4" />
                Generate Physical Office Register Copy
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
