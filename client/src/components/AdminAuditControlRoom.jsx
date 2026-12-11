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
import Button from './ui/Button';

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
    <div className="space-y-4 animate-page-enter">
      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="animate-stagger stagger-1 bg-white rounded-2xl border border-[#DCE3DD] p-4 shadow-[0_1px_2px_rgba(15,41,30,0.05)] flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-[#4F6258] uppercase tracking-wide">
              Total Cases
            </div>
            <div className="text-2xl font-extrabold text-[#0F1F18] mt-1 tabular-nums">
              {totalApps}
            </div>
            <div className="text-[11px] text-[#4F6258] mt-0.5">Padmanabhapuram Division</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#EFF2ED] text-[#0F291E] flex items-center justify-center shrink-0">
            <FileStack className="w-4 h-4" />
          </div>
        </div>

        <div className="animate-stagger stagger-2 bg-white rounded-2xl border border-[#DCE3DD] p-4 shadow-[0_1px_2px_rgba(15,41,30,0.05)] flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-[#4F6258] uppercase tracking-wide">
              AI Load Flags
            </div>
            <div className="text-2xl font-extrabold text-[#A91101] mt-1 tabular-nums">
              {flaggedCount}
            </div>
            <div className="text-[11px] text-[#4F6258] mt-0.5">Check-Post Interceptions</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#FEF2F2] text-[#A91101] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
        </div>

        <div className="animate-stagger stagger-3 bg-white rounded-2xl border border-[#DCE3DD] p-4 shadow-[0_1px_2px_rgba(15,41,30,0.05)] flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-[#4F6258] uppercase tracking-wide">
              Worker DBT Paid
            </div>
            <div className="text-2xl font-extrabold text-[#15803D] mt-1 tabular-nums">
              {creditedWorkers}/{totalWorkers}
            </div>
            <div className="text-[11px] text-[#4F6258] mt-0.5">PFMS Direct Transfers</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#E8F7DF] text-[#15803D] flex items-center justify-center shrink-0">
            <HardHat className="w-4 h-4" />
          </div>
        </div>

        <div className="animate-stagger stagger-4 bg-[#162A1B] text-white rounded-2xl border border-[#2B462B] p-4 shadow-[0_4px_12px_rgba(17,30,21,0.12)] flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-[#74C365] uppercase tracking-wide">
              Ledger Integrity
            </div>
            <div className="text-sm font-extrabold mt-2 text-white">
              {chainOk ? 'SHA-256 VERIFIED' : 'TAMPER DETECTED'}
            </div>
            <div className="text-[11px] text-white/70 mt-0.5 tabular-nums">
              {auditData?.verification?.totalEntries || 0} chained blocks
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-white/10 text-[#74C365] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Control Room Tabbed Shell */}
      <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] overflow-hidden">
        <div className="px-4 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-[#F7F8F5] border-b border-[#DCE3DD]">
          <div className="flex gap-1 overflow-x-auto no-scrollbar max-w-full">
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
                  className={`btn-tactile inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-3 text-xs font-bold border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#0F291E] text-[#0F1F18] bg-white'
                      : 'border-transparent text-[#4F6258] hover:text-[#0F1F18] hover:bg-white/60'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#2E6F40]' : 'text-[#4F6258]'}`} />
                  {t.label}
                </button>
              );
            })}
          </div>
          {tab === 'ALERTS' && (
            <Button
              variant="danger"
              size="sm"
              disabled={busy}
              onClick={() => onSimulateAlert(selectedApp?.id || null)}
              className="mb-2 sm:my-1.5 w-full sm:w-auto"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Simulate Live Edge Sensor Alert</span>
            </Button>
          )}
        </div>

        {tab === 'ALERTS' && (
          <div className="divide-y divide-[#DCE3DD]">
            {alerts.map((al) => (
              <div
                key={al.id}
                className={`p-4 sm:px-5 flex flex-wrap items-start justify-between gap-3 ${
                  !al.acknowledged && al.severity === 'CRITICAL' ? 'bg-[#FEF2F2]/80' : ''
                }`}
              >
                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                        al.severity === 'CRITICAL'
                          ? 'bg-[#A91101] text-white'
                          : al.severity === 'HIGH'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : 'bg-[#EFF2ED] text-[#0F1F18]'
                      }`}
                    >
                      {al.severity}
                    </span>
                    <span className="text-xs font-bold text-[#0F1F18]">{al.title}</span>
                    {al.applicationId && (
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-[#EFF2ED] text-[#0F291E] border border-[#DCE3DD]">
                        {al.applicationId}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4F6258]">{al.message}</p>
                  <div className="text-[11px] text-[#4F6258]">
                    Source: <strong className="text-[#0F1F18]">{al.source}</strong> · Zone:{' '}
                    {al.zone} · {new Date(al.timestamp).toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  {al.acknowledged ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E8F7DF] text-[#15803D] text-xs font-semibold border border-[#15803D]/25">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Acknowledged
                    </span>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={busy}
                      onClick={() => onAcknowledgeAlert(al.id)}
                    >
                      Acknowledge &amp; Dispatch
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'LEDGER' && (
          <div>
            <div className="px-5 py-2.5 bg-[#EFF2ED] border-b border-[#DCE3DD] flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0F1F18]">
                Cryptographic Hash-Chain Verification Status
              </span>
              {chainOk ? (
                <span className="font-mono text-[#15803D] font-bold">
                  ✓ 100% SHA-256 Chain Intact
                </span>
              ) : (
                <span className="font-mono text-[#A91101] font-bold">
                  <AlertTriangle className="w-3.5 h-3.5 inline" /> Chain Broken
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE3DD] bg-[#F7F8F5] text-[10px] uppercase text-[#4F6258]">
                    <th className="py-2.5 px-4">#</th>
                    <th className="py-2.5 px-4">Timestamp</th>
                    <th className="py-2.5 px-4">Actor &amp; Role</th>
                    <th className="py-2.5 px-4">Action &amp; Details</th>
                    <th className="py-2.5 px-4">SHA-256 Hash Chain</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE3DD]">
                  {(auditData?.logs || []).map((log) => (
                    <tr key={log.id} className="hover:bg-[#F7F8F5]">
                      <td className="py-2.5 px-4 font-mono text-[#4F6258] tabular-nums">
                        {log.index}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-[#4F6258] tabular-nums">
                        {new Date(log.timestamp).toLocaleString('en-IN', {
                          dateStyle: 'short',
                          timeStyle: 'medium',
                        })}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-[#0F1F18]">{log.actorName}</div>
                        <div className="text-[10px] text-[#4F6258] font-semibold">
                          {log.actorRole}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-[#2E6F40]">
                            {log.action}
                          </span>
                          {log.applicationId && (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#EFF2ED] text-[#0F291E]">
                              {log.applicationId}
                            </span>
                          )}
                        </div>
                        <div className="text-[#0F1F18]/85 mt-0.5">{log.details}</div>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[10px]">
                        <div className="text-[#0F291E] font-semibold flex items-center gap-1">
                          <Link2 className="w-3 h-3 shrink-0 text-[#2E6F40]" />
                          {log.hash.slice(0, 18)}...
                        </div>
                        <div className="text-[#4F6258]">prev: {log.prevHash.slice(0, 12)}...</div>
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
            <div className="bg-[#162A1B] text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 border border-[#2B462B]">
              <div className="space-y-1.5 max-w-2xl">
                <div className="text-[10px] uppercase tracking-widest text-[#74C365] font-bold">
                  Tamil Nadu Revenue Department · Form TC/KKH-42
                </div>
                <h3 className="text-base font-bold text-white">
                  Dual Online / Physical Office Register Copy
                </h3>
                <p className="text-xs text-white/75 leading-relaxed">
                  Renders an authoritative printable register synchronized 1:1 with the selected
                  digital record ({selectedApp?.id || 'None selected'}), including DSC signature
                  hashes, worker DBT summary, transit verification, and SHA-256 ledger anchor.
                </p>
              </div>
              <Button
                variant="accent"
                size="md"
                pill
                disabled={!selectedApp}
                onClick={() => selectedApp && onOpenRegister(selectedApp)}
              >
                <Printer className="w-4 h-4" />
                <span>Generate Physical Office Register Copy</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
