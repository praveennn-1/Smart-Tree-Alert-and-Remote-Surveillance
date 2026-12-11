import React, { useEffect, useState, useCallback, useRef } from 'react';
import { api } from './api';
import RoleSwitcherBanner from './components/RoleSwitcherBanner';
import ApplicantPortal from './components/ApplicantPortal';
import OfficialWorkflowPanel from './components/OfficialWorkflowPanel';
import TransitAndCheckPostPanel from './components/TransitAndCheckPostPanel';
import AdminAuditControlRoom from './components/AdminAuditControlRoom';
import PhysicalRegisterModal from './components/PhysicalRegisterModal';
import OverviewPage from './pages/OverviewPage';
import CorridorMapPage from './pages/CorridorMapPage';
import AnalyticsPage from './pages/AnalyticsPage';
import GuidelinesPage from './pages/GuidelinesPage';
import { StatusBadge } from './components/ui/Badge';
import TreeHandsLogo from './components/ui/TreeHandsLogo';
import {
  FileStack,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Trees,
  Search,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const HASH_TO_PAGE = {
  '#overview': 'OVERVIEW',
  '#workspace': 'WORKSPACE',
  '#corridor': 'CORRIDOR',
  '#analytics': 'ANALYTICS',
  '#guidelines': 'GUIDELINES',
};

function getInitialPage() {
  if (typeof window !== 'undefined') {
    const h = window.location.hash.toLowerCase();
    if (HASH_TO_PAGE[h]) return HASH_TO_PAGE[h];
  }
  return 'OVERVIEW';
}

export default function App() {
  const [activePage, setActivePage] = useState(getInitialPage);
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
  const toastTimerRef = useRef(null);
  const [registerModalApp, setRegisterModalApp] = useState(null);
  const [mobileDirectoryOpen, setMobileDirectoryOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4200);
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

  useEffect(() => {
    const onHashChange = () => {
      const h = window.location.hash.toLowerCase();
      if (HASH_TO_PAGE[h]) setActivePage(HASH_TO_PAGE[h]);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function navigateToPage(nextPage, optionalRole) {
    setActivePage(nextPage);
    if (typeof window !== 'undefined') {
      const nextHash = `#${nextPage.toLowerCase()}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', nextHash);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (optionalRole) {
      handleRoleSwitch(optionalRole);
    }
  }

  function syncPersonaForApp(app) {
    if (!app) return;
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

  function handleRoleSwitch(nextRole) {
    setActiveRole(nextRole);
    const currentApp = applications.find((a) => a.id === selectedId);
    if (nextRole === 'CHECKPOST') {
      if (currentApp?.permit || currentApp?.transitPass) return;
      const flaggedOrTransit = applications.find(
        (a) =>
          a.status === 'FLAGGED_AT_CHECKPOST' ||
          a.status === 'IN_TRANSIT' ||
          a.status === 'APPROVED_PERMIT_ISSUED'
      );
      if (flaggedOrTransit) setSelectedId(flaggedOrTransit.id);
    } else if (nextRole === 'OFFICIALS') {
      if (currentApp) {
        syncPersonaForApp(currentApp);
        return;
      }
      const ready = applications.find((a) => a.status === 'PENDING_SUB_COLLECTOR') || applications[0];
      if (ready) {
        setSelectedId(ready.id);
        syncPersonaForApp(ready);
      }
    }
  }

  function handleSelectApplication(id) {
    setSelectedId(id);
    setMobileDirectoryOpen(false);
    const app = applications.find((a) => a.id === id);
    syncPersonaForApp(app);
  }

  function handleSelectCaseInWorkspace(id, role) {
    if (id) handleSelectApplication(id);
    setActivePage('WORKSPACE');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '#workspace');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (role) setActiveRole(role);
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
    <div className="min-h-dvh flex flex-col bg-[#F7F8F5] text-[#0F1F18]">
      <RoleSwitcherBanner
        activePage={activePage}
        onPageChange={(p) => navigateToPage(p)}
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
          className={`no-print animate-toast-enter fixed bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-50 px-4 py-3 rounded-xl shadow-[0_8px_24px_rgba(17,30,21,0.18)] border text-xs font-semibold flex items-center gap-2.5 ${
            toast.type === 'error'
              ? 'bg-[#A91101] text-white border-[#FECACA]/40'
              : 'bg-[#162A1B] text-white border-[#4A5D23]/40'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-white shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#74C365] shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      <main className="no-print max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 flex-1">
        {loading ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-[#DCE3DD] text-sm font-medium text-[#4F6258] shadow-[0_1px_2px_rgba(15,41,30,0.05)] flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-black border border-white/20 flex items-center justify-center">
              <TreeHandsLogo
                className="w-8 h-8"
                trunkColor="#F2E4D8"
                leafColor="#B7E4AE"
                accentLeafColor="#74C365"
              />
            </div>
            <span>Loading Smart Tree Alert &amp; Remote Surveillance Platform...</span>
          </div>
        ) : (
          <>
            {activePage === 'OVERVIEW' && (
              <OverviewPage
                applications={applications}
                alerts={alerts}
                auditData={auditData}
                onNavigate={navigateToPage}
                onSelectCaseInWorkspace={handleSelectCaseInWorkspace}
              />
            )}

            {activePage === 'CORRIDOR' && (
              <CorridorMapPage
                reference={reference}
                applications={applications}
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
                onSelectCaseInWorkspace={handleSelectCaseInWorkspace}
              />
            )}

            {activePage === 'ANALYTICS' && (
              <AnalyticsPage
                applications={applications}
                reference={reference}
                auditData={auditData}
                alerts={alerts}
                onSelectCaseInWorkspace={handleSelectCaseInWorkspace}
              />
            )}

            {activePage === 'GUIDELINES' && (
              <GuidelinesPage reference={reference} onNavigate={navigateToPage} />
            )}

            {activePage === 'WORKSPACE' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
                {/* Mobile Collapsible Case Switcher Trigger */}
                <div className="lg:hidden bg-white rounded-2xl border border-[#DCE3DD] p-3.5 shadow-[0_1px_2px_rgba(15,41,30,0.05)] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[11px] font-bold text-[#162A1B]">
                        {selectedApp?.id || 'Select Case'}
                      </span>
                      {selectedApp && <StatusBadge status={selectedApp.status} />}
                    </div>
                    <div className="text-xs font-bold text-[#111E15] truncate mt-0.5">
                      {selectedApp
                        ? `${selectedApp.applicantName} · ${selectedApp.village}`
                        : `${applications.length} cases available`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileDirectoryOpen((open) => !open)}
                    className="btn-tactile shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[#EFF2ED] border border-[#DCE3DD] text-xs font-bold text-[#162A1B] cursor-pointer"
                  >
                    <FileStack className="w-3.5 h-3.5" />
                    <span>{mobileDirectoryOpen ? 'Hide' : `Cases (${filteredApps.length})`}</span>
                    {mobileDirectoryOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Executive Left Case Directory */}
                <aside
                  className={`${
                    mobileDirectoryOpen ? 'block' : 'hidden'
                  } lg:block lg:col-span-4 xl:col-span-3 space-y-3 lg:sticky lg:top-32`}
                >
                  <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-[#DCE3DD] bg-white">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-[#EFF2ED] text-[#0F291E] flex items-center justify-center">
                            <FileStack className="w-4 h-4" />
                          </div>
                          <div>
                            <h2 className="text-xs font-extrabold text-[#0F1F18] uppercase tracking-wider">
                              Case Directory
                            </h2>
                            <div className="text-[11px] text-[#4F6258] tabular-nums">
                              {filteredApps.length} of {applications.length} records
                            </div>
                          </div>
                        </div>
                        <select
                          value={talukFilter}
                          onChange={(e) => setTalukFilter(e.target.value)}
                          className="kkh-input bg-[#F7F8F5] text-[11px] font-semibold text-[#0F1F18] px-2 h-7 cursor-pointer"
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
                      <div className="relative mt-3">
                        <Search className="w-3.5 h-3.5 text-[#4F6258] absolute left-2.5 top-2.5" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search ID, applicant, village, survey..."
                          className="kkh-input w-full pl-8 pr-2.5 h-8 text-xs bg-[#F7F8F5]"
                        />
                      </div>

                      {/* Mini Status Strip */}
                      <div className="grid grid-cols-3 gap-1.5 mt-3 text-[10px] text-center">
                        <div className="bg-[#EFF2ED] rounded-lg py-1.5 px-1.5 text-[#111E15] font-bold tabular-nums">
                          {applications.length} Total
                        </div>
                        <div className="bg-[#FEF2F2] rounded-lg py-1.5 px-1.5 text-[#A91101] font-bold tabular-nums">
                          {flaggedCount} Flagged
                        </div>
                        <div className="bg-[#E8F7DF] rounded-lg py-1.5 px-1.5 text-[#15803D] font-bold tabular-nums">
                          {clearedCount} Cleared
                        </div>
                      </div>
                    </div>

                    <div className="divide-y divide-[#DCE3DD] max-h-[55vh] lg:max-h-[60vh] overflow-y-auto overscroll-contain">
                      {filteredApps.map((app) => {
                        const active = app.id === selectedId;
                        const treeCount = app.requestedTrees?.reduce((s, t) => s + t.count, 0) || 0;
                        return (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => handleSelectApplication(app.id)}
                            className={`btn-tactile w-full text-left px-3.5 py-3 cursor-pointer border-l-[3px] ${
                              active
                                ? 'bg-[#EFF2ED] border-l-[#162A1B]'
                                : 'bg-white hover:bg-[#F7F8F5] border-l-transparent'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-mono text-[11px] font-bold text-[#162A1B] tabular-nums">
                                {app.id}
                              </span>
                              <StatusBadge status={app.status} />
                            </div>
                            <div className="font-bold text-xs text-[#111E15] mt-1.5 truncate">
                              {app.applicantName}
                            </div>
                            <div className="text-[11px] text-[#4F6258] truncate mt-0.5">
                              {app.village}, {app.taluk.split(' ')[0]} · Sy. {app.surveyNumber}
                            </div>
                            <div className="flex items-center justify-between mt-2 text-[10px] text-[#4F6258] tabular-nums">
                              <span className="inline-flex items-center gap-1 font-semibold text-[#2E6F40]">
                                <Trees className="w-3 h-3" />
                                {treeCount} trees
                              </span>
                              {app.loadComparison?.status === 'CRITICAL_DISCREPANCY' ? (
                                <span className="inline-flex items-center gap-0.5 text-[#A91101] font-bold">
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
                        <div className="p-6 text-center text-xs text-[#4F6258]">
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
                        withAction(async () => {
                          const updated = await api.toggleForest(id, reqForest, role, name);
                          syncPersonaForApp(updated);
                          return updated;
                        }, `Forest Dept clearance ${reqForest ? 'enabled' : 'disabled'}.`)
                      }
                      onAdvance={(id, payload) =>
                        withAction(async () => {
                          const updated = await api.advanceWorkflow(id, payload);
                          syncPersonaForApp(updated);
                          return updated;
                        }, `Signed with DSC hash & advanced (${payload.decision}).`)
                      }
                      onSelectPersona={setOfficialPersona}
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
          </>
        )}
      </main>

      <footer className="no-print bg-[#162A1B] text-white/75 text-xs py-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] px-4 sm:px-6 border-t border-white/10">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-6 h-6 rounded-md bg-black border border-white/20 inline-flex items-center justify-center shrink-0">
              <TreeHandsLogo
                className="w-4 h-4"
                trunkColor="#F2E4D8"
                leafColor="#B7E4AE"
                accentLeafColor="#74C365"
              />
            </span>
            <span>
              Smart Tree Alert &amp; Remote Surveillance · Pilot: Padmanabhapuram Sub-Collector&apos;s
              Office, Kanniyakumari
            </span>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-mono text-white/60">
            <button
              type="button"
              onClick={() => navigateToPage('GUIDELINES')}
              className="hover:text-[#74C365] transition-colors cursor-pointer"
            >
              Statutory SOPs &amp; Rules
            </button>
            <span>KKH-42 v2.4</span>
          </div>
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
