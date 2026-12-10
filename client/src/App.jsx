import React, { useEffect, useState, useCallback } from 'react';
import { api } from './api';
import RoleSwitcherBanner from './components/RoleSwitcherBanner';
import ApplicantPortal from './components/ApplicantPortal';
import OfficialWorkflowPanel from './components/OfficialWorkflowPanel';
import TransitAndCheckPostPanel from './components/TransitAndCheckPostPanel';
import AdminAuditControlRoom from './components/AdminAuditControlRoom';
import PhysicalRegisterModal from './components/PhysicalRegisterModal';
import {
  FileStack,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Trees,
  Search,
} from 'lucide-react';

const STATUS_BADGE = {
  PENDING_VAO: { label: 'Pending VAO', cls: 'bg-[#6F422B]/12 text-[#6F422B] border-[#6F422B]/30' },
  PENDING_TAHSILDAR: { label: 'Pending Tahsildar', cls: 'bg-[#6F422B]/12 text-[#6F422B] border-[#6F422B]/30' },
  PENDING_FOREST: { label: 'Pending Forest NOC', cls: 'bg-[#EAE3D2] text-[#3B492C] border-[#7C8A62]' },
  PENDING_SUB_COLLECTOR: { label: 'Ready: Sub-Collector', cls: 'bg-[#55643D]/18 text-[#1E281B] border-[#55643D]/40' },
  APPROVED_PERMIT_ISSUED: { label: 'Permit Issued', cls: 'bg-[#EAE3D2] text-[#2A3623] border-[#55643D]/45' },
  IN_TRANSIT: { label: 'In Transit', cls: 'bg-[#3B492C]/15 text-[#2A3623] border-[#3B492C]/35' },
  FLAGGED_AT_CHECKPOST: { label: 'AI Flagged', cls: 'bg-[#6F422B] text-[#FBF9F4] border-[#6F422B]' },
  CLEARED_COMPLETED: { label: 'Cleared', cls: 'bg-[#2A3623] text-[#F4EFE4] border-[#1E281B]' },
  HOLD_CLARIFICATION: { label: 'On Hold', cls: 'bg-[#D4CBB6]/50 text-[#1E281B] border-[#D4CBB6]' },
  REJECTED: { label: 'Rejected', cls: 'bg-[#6F422B]/25 text-[#4E2815] border-[#6F422B]' },
};

export default function App() {
  const [activeRole, setActiveRole] = useState('OFFICIALS');
  const [officialPersona, setOfficialPersona] = useState('Sub-Collector');
  const [reference, setReference] = useState(null);
  const [applications, setApplications] = useState([]);
  const [selectedId, setSelectedId] = useState('KKH42-2026-0102');
  const [talukFilter, setTalukFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [auditData, setAuditData] = useState({ verification: { valid: true, totalEntries: 0 }, logs: [] });
  const [alerts, setAlerts] = useState([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [registerModalApp, setRegisterModalApp] = useState(null);
  const [loading, setLoading] = useState(true);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4200);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [ref, apps, audit, alertList] = await Promise.all([
        api.getReference(),
        api.getApplications(),
        api.getAudit(),
        api.getAlerts(),
      ]);
      setReference(ref);
      setApplications(apps);
      setAuditData(audit);
      setAlerts(alertList);
      setSelectedId((prev) => {
        if (prev && apps.some((a) => a.id === prev)) return prev;
        return apps[0]?.id || null;
      });
    } catch (err) {
      showToast(err.message || 'Failed to reach KKH-42 backend', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  function handleRoleSwitch(nextRole) {
    setActiveRole(nextRole);
    if (nextRole === 'CHECKPOST') {
      const flaggedOrTransit = applications.find(
        (a) => a.status === 'FLAGGED_AT_CHECKPOST' || a.status === 'IN_TRANSIT'
      );
      if (flaggedOrTransit) setSelectedId(flaggedOrTransit.id);
    } else if (nextRole === 'OFFICIALS') {
      const ready = applications.find((a) => a.status === 'PENDING_SUB_COLLECTOR');
      if (ready) {
        setSelectedId(ready.id);
        setOfficialPersona('Sub-Collector');
      }
    }
  }

  function handleSelectApplication(id) {
    setSelectedId(id);
    const app = applications.find((a) => a.id === id);
    if (app) {
      if (app.status === 'PENDING_VAO' || app.status === 'HOLD_CLARIFICATION') {
        setOfficialPersona('VAO');
      } else if (app.status === 'PENDING_TAHSILDAR') {
        setOfficialPersona('Tahsildar');
      } else if (app.status === 'PENDING_FOREST') {
        setOfficialPersona('Forest Officer');
      } else if (app.status === 'PENDING_SUB_COLLECTOR') {
        setOfficialPersona('Sub-Collector');
      }
    }
  }

  async function withAction(fn, successMsg) {
    setBusy(true);
    try {
      const res = await fn();
      await refreshAll();
      if (successMsg) showToast(successMsg);
      return res;
    } catch (err) {
      showToast(err.message, 'error');
      throw err;
    } finally {
      setBusy(false);
    }
  }

  const filteredApps = applications.filter((a) => {
    if (talukFilter !== 'ALL' && a.taluk !== talukFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      a.id.toLowerCase().includes(q) ||
      a.applicantName.toLowerCase().includes(q) ||
      a.village.toLowerCase().includes(q) ||
      a.surveyNumber.toLowerCase().includes(q)
    );
  });

  const selectedApp = applications.find((a) => a.id === selectedId) || null;
  const unackAlertCount = alerts.filter((a) => !a.acknowledged).length;
  const latestAuditHash = auditData?.logs?.[0]?.hash || null;
  const flaggedCount = applications.filter((a) => a.status === 'FLAGGED_AT_CHECKPOST').length;
  const clearedCount = applications.filter((a) => a.status === 'CLEARED_COMPLETED').length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F1E8]">
      <RoleSwitcherBanner
        activeRole={activeRole}
        onRoleChange={handleRoleSwitch}
        officialPersona={officialPersona}
        onOfficialPersonaChange={setOfficialPersona}
        alertCount={unackAlertCount}
        isResetting={busy}
        onResetDemo={() =>
          withAction(async () => {
            await api.resetDemo();
            setSelectedId('KKH42-2026-0102');
          }, 'Reset to clean Kanniyakumari seeded demo dataset.')
        }
      />

      {toast && (
        <div
          className={`no-print fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2.5 ${
            toast.type === 'error'
              ? 'bg-[#6F422B] text-[#FBF9F4] border-[#D9C598]/40'
              : 'bg-[#2A3623] text-[#F4EFE4] border-[#7C8A62]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-[#F4EFE4] shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#D9C598] shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      <main className="no-print max-w-[1440px] w-full mx-auto px-4 py-5 flex-1">
        {loading ? (
          <div className="bg-[#FBF9F4] rounded-xl p-12 text-center border border-[#D4CBB6] text-sm text-[#3B492C]">
            Loading Smart Tree Alert &amp; Remote Surveillance Platform...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Executive Left Case Directory */}
            <aside className="lg:col-span-4 xl:col-span-3 space-y-3 lg:sticky lg:top-20">
              <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs overflow-hidden">
                <div className="px-4 py-3 border-b border-[#D4CBB6]/70 bg-[#FBF9F4]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-[#EAE3D2] text-[#3B492C] flex items-center justify-center">
                        <FileStack className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-xs font-bold text-[#1E281B] uppercase tracking-wider">
                          Case Directory
                        </h2>
                        <div className="text-[11px] text-[#55643D] tabular-nums">
                          {filteredApps.length} of {applications.length} records
                        </div>
                      </div>
                    </div>
                    <select
                      value={talukFilter}
                      onChange={(e) => setTalukFilter(e.target.value)}
                      className="bg-[#EAE3D2] text-[11px] font-semibold text-[#2A3623] px-2 py-1 rounded-lg border border-[#D4CBB6] focus:outline-none cursor-pointer"
                    >
                      <option value="ALL">All Taluks</option>
                      {(reference?.taluks || []).map((t) => (
                        <option key={t.name} value={t.name}>
                          {t.name.split(' ')[0]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Directory Search */}
                  <div className="relative mt-2.5">
                    <Search className="w-3.5 h-3.5 text-[#55643D] absolute left-2.5 top-2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search ID, applicant, village, survey..."
                      className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#F5F1E8] border border-[#D4CBB6] rounded-lg focus:outline-none focus:border-[#3B492C]"
                    />
                  </div>

                  {/* Mini Status Strip */}
                  <div className="grid grid-cols-3 gap-1.5 mt-2.5 text-[10px] text-center">
                    <div className="bg-[#EAE3D2]/75 rounded-md py-1 px-1.5 text-[#2A3623] font-semibold tabular-nums">
                      {applications.length} Total
                    </div>
                    <div className="bg-[#6F422B]/12 rounded-md py-1 px-1.5 text-[#6F422B] font-semibold tabular-nums">
                      {flaggedCount} Flagged
                    </div>
                    <div className="bg-[#55643D]/15 rounded-md py-1 px-1.5 text-[#1E281B] font-semibold tabular-nums">
                      {clearedCount} Cleared
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-[#D4CBB6]/60 max-h-[62vh] overflow-y-auto">
                  {filteredApps.map((app) => {
                    const active = app.id === selectedId;
                    const badge = STATUS_BADGE[app.status] || {
                      label: app.status,
                      cls: 'bg-[#EAE3D2] text-[#1E281B] border-[#D4CBB6]',
                    };
                    const treeCount = app.requestedTrees?.reduce((s, t) => s + t.count, 0) || 0;
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => handleSelectApplication(app.id)}
                        className={`w-full text-left px-3.5 py-3 transition cursor-pointer border-l-[3px] ${
                          active
                            ? 'bg-[#EAE3D2]/65 border-l-[#6F422B]'
                            : 'bg-[#FBF9F4] hover:bg-[#EAE3D2]/30 border-l-transparent'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-[#3B492C] tabular-nums">
                            {app.id}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-md border font-semibold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <div className="font-semibold text-xs text-[#1E281B] mt-1 truncate">
                          {app.applicantName}
                        </div>
                        <div className="text-[11px] text-[#55643D] truncate mt-0.5">
                          {app.village}, {app.taluk.split(' ')[0]} · Sy. {app.surveyNumber}
                        </div>
                        <div className="flex items-center justify-between mt-2 text-[10px] text-[#55643D] tabular-nums">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#3B492C]">
                            <Trees className="w-3 h-3" />
                            {treeCount} trees
                          </span>
                          {app.loadComparison?.status === 'CRITICAL_DISCREPANCY' ? (
                            <span className="inline-flex items-center gap-0.5 text-[#6F422B] font-bold">
                              <ShieldAlert className="w-3 h-3" /> Load Alert
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {new Date(app.createdAt).toLocaleDateString('en-IN')}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                  {filteredApps.length === 0 && (
                    <div className="p-6 text-center text-xs text-slate-500">
                      No matching cases found.
                    </div>
                  )}
                </div>
              </div>
            </aside>

            {/* Main Role Workspace */}
            <section className="lg:col-span-8 xl:col-span-9 min-w-0">
              {activeRole === 'APPLICANT' && (
                <ApplicantPortal
                  reference={reference}
                  selectedApp={selectedApp}
                  busy={busy}
                  onCreateApplication={(payload) =>
                    withAction(async () => {
                      const created = await api.createApplication(payload);
                      setSelectedId(created.id);
                      return created;
                    }, 'Application submitted & analyzed by AI CanopyVision.')
                  }
                  onRunAi={(id) =>
                    withAction(() => api.analyzeAi(id), 'AI Tree Evidence scan updated.')
                  }
                  onSaveWorkers={(id, workers) =>
                    withAction(
                      () =>
                        api.updateWorkers(id, {
                          workers,
                          actorRole: 'Applicant',
                          actorName: selectedApp?.applicantName,
                        }),
                      'Worker roster & safety checklist saved.'
                    )
                  }
                  onUpdateDbt={(id, workerId, payload) =>
                    withAction(
                      () => api.updateWorkerDbt(id, workerId, payload),
                      'Worker attendance & PFMS DBT payout updated.'
                    )
                  }
                />
              )}

              {activeRole === 'OFFICIALS' && (
                <OfficialWorkflowPanel
                  application={selectedApp}
                  officialPersona={officialPersona}
                  busy={busy}
                  onAssignInspector={(id) =>
                    withAction(
                      () => api.assignInspector(id),
                      'Unbiased cross-zone inspector assigned via CSPRNG Anti-Collusion Engine.'
                    )
                  }
                  onToggleForest={(id, reqForest, role, name) =>
                    withAction(
                      () => api.toggleForest(id, reqForest, role, name),
                      `Forest Dept clearance ${reqForest ? 'enabled' : 'disabled'}.`
                    )
                  }
                  onAdvance={(id, payload) =>
                    withAction(
                      () => api.advanceWorkflow(id, payload),
                      `Signed with DSC hash & advanced (${payload.decision}).`
                    )
                  }
                  onRunAi={(id) =>
                    withAction(() => api.analyzeAi(id), 'AI Tree Evidence scan refreshed.')
                  }
                  onSaveWorkers={(id, workers) =>
                    withAction(
                      () =>
                        api.updateWorkers(id, {
                          workers,
                          actorRole: officialPersona,
                        }),
                      'Worker safety checklist updated.'
                    )
                  }
                  onUpdateDbt={(id, workerId, payload) =>
                    withAction(
                      () => api.updateWorkerDbt(id, workerId, payload),
                      'Worker DBT status updated.'
                    )
                  }
                  onOpenRegister={(app) => setRegisterModalApp(app)}
                />
              )}

              {activeRole === 'CHECKPOST' && (
                <TransitAndCheckPostPanel
                  application={selectedApp}
                  allApplications={applications}
                  reference={reference}
                  busy={busy}
                  onSelectApp={handleSelectApplication}
                  onLogLoad={(id, payload) =>
                    withAction(
                      () => api.logLoad(id, payload),
                      'Load evaluated by AI Comparator & Digital Transit Pass issued.'
                    )
                  }
                  onVerifyCheckPost={(id, payload) =>
                    withAction(
                      () => api.verifyCheckPost(id, payload),
                      `Check-Post verification logged: ${payload.status}.`
                    )
                  }
                  onSaveImportExport={(id, payload) =>
                    withAction(
                      () => api.saveImportExport(id, payload),
                      'Customs / Port & Certificate of Origin attached.'
                    )
                  }
                />
              )}

              {activeRole === 'ADMIN' && (
                <AdminAuditControlRoom
                  applications={applications}
                  selectedApp={selectedApp}
                  auditData={auditData}
                  alerts={alerts}
                  busy={busy}
                  onAcknowledgeAlert={(id) =>
                    withAction(
                      () => api.acknowledgeAlert(id, 'District Control Room Officer'),
                      'Alert acknowledged & patrol logged in SHA-256 ledger.'
                    )
                  }
                  onSimulateAlert={(appId) =>
                    withAction(
                      () => api.simulateAlert(appId),
                      'Simulated live edge-sensor IoT alert ingested.'
                    )
                  }
                  onOpenRegister={(app) => setRegisterModalApp(app)}
                />
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="no-print bg-[#1E281B] text-[#D4CBB6] text-[11px] py-3 px-4 border-t border-[#3B492C]">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>
            Smart Tree Alert &amp; Remote Surveillance · Pilot: Padmanabhapuram Sub-Collector&apos;s
            Office, Kanniyakumari
          </span>
        </div>
      </footer>

      {registerModalApp && (
        <PhysicalRegisterModal
          application={registerModalApp}
          latestHash={latestAuditHash}
          onClose={() => setRegisterModalApp(null)}
        />
      )}
    </div>
  );
}
