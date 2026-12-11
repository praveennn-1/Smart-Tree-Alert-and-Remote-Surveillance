import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Shuffle,
  CheckCircle2,
  XCircle,
  PauseCircle,
  Printer,
  Lock,
  Trees,
  Cpu,
  HardHat,
  History,
  MapPin,
} from 'lucide-react';
import AiTreeAnalyzerCard from './AiTreeAnalyzerCard';
import WorkerDbtPanel from './WorkerDbtPanel';
import QrCodeBox from './QrCodeBox';
import Button from './ui/Button';
import { StatusBadge } from './ui/Badge';
import TreeHandsLogo from './ui/TreeHandsLogo';

const STAGES = [
  { key: 'SUBMITTED', label: 'Submitted' },
  { key: 'PENDING_VAO', label: 'VAO Site Check' },
  { key: 'PENDING_TAHSILDAR', label: 'Tahsildar Review' },
  { key: 'PENDING_FOREST', label: 'Forest NOC', optional: true },
  { key: 'PENDING_SUB_COLLECTOR', label: 'Sub-Collector' },
  { key: 'APPROVED_PERMIT_ISSUED', label: 'QR Permit' },
];

function getStageProgress(app) {
  const status = app.status;
  if (
    ['APPROVED_PERMIT_ISSUED', 'IN_TRANSIT', 'FLAGGED_AT_CHECKPOST', 'CLEARED_COMPLETED'].includes(
      status
    )
  ) {
    return 5;
  }
  if (status === 'PENDING_SUB_COLLECTOR') return 4;
  if (status === 'PENDING_FOREST') return 3;
  if (status === 'PENDING_TAHSILDAR') return 2;
  if (status === 'PENDING_VAO' || status === 'HOLD_CLARIFICATION') return 1;
  return 0;
}

export default function OfficialWorkflowPanel({
  application,
  officialPersona,
  onSelectPersona,
  onAssignInspector,
  onToggleForest,
  onAdvance,
  onRunAi,
  onSaveWorkers,
  onUpdateDbt,
  onOpenRegister,
  busy,
}) {
  const [tab, setTab] = useState('DESK'); // DESK | AI | WORKERS | TRAIL
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setRemarks('');
    setError('');
  }, [application?.id]);

  if (!application) {
    return (
      <div className="bg-white p-10 rounded-2xl border border-[#DCE3DD] text-center text-sm text-[#4F6258]">
        Select an application from the Case Directory to inspect and sign.
      </div>
    );
  }

  const progressIdx = getStageProgress(application);

  const personaStageMap = {
    VAO: 'PENDING_VAO',
    Tahsildar: 'PENDING_TAHSILDAR',
    'Forest Officer': 'PENDING_FOREST',
    'Sub-Collector': 'PENDING_SUB_COLLECTOR',
  };

  const stageToPersona = {
    PENDING_VAO: 'VAO',
    HOLD_CLARIFICATION: 'VAO',
    PENDING_TAHSILDAR: 'Tahsildar',
    PENDING_FOREST: 'Forest Officer',
    PENDING_SUB_COLLECTOR: 'Sub-Collector',
  };
  const responsiblePersona = stageToPersona[application.status];

  const expectedStageForPersona = personaStageMap[officialPersona];
  const isTurn =
    application.status === expectedStageForPersona ||
    (officialPersona === 'VAO' && application.status === 'HOLD_CLARIFICATION');

  const officialDisplayNames = {
    VAO: application.assignedInspector?.name || 'R. Muthukumar (VAO, Thuckalay)',
    Tahsildar: 'Tmt. P. Kavitha (Tahsildar, Kalkulam)',
    'Forest Officer': 'Thiru. N. Aravind, IFS (Forest Range Officer)',
    'Sub-Collector': 'Dr. R. Subramanian, IAS (Sub-Collector, Padmanabhapuram)',
  };

  const totalTrees = application.requestedTrees?.reduce((s, t) => s + Number(t.count || 0), 0) || 0;
  const workersSafe =
    application.workers?.length > 0 &&
    application.workers.every((w) => w.safety?.helmet && w.safety?.firstAid && w.safety?.insuranceActive);

  async function handleAction(decision) {
    setError('');
    if (!remarks.trim()) {
      setError('Official remarks are mandatory before generating a Digital Signature.');
      return;
    }
    try {
      await onAdvance(application.id, {
        decision,
        actorRole: officialPersona,
        actorName: officialDisplayNames[officialPersona],
        remarks: remarks.trim(),
      });
      setRemarks('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-4 animate-page-enter">
      {/* Executive Case Context Banner & Tabs */}
      <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] overflow-hidden">
        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold text-[#0F291E] bg-[#EFF2ED] px-2.5 py-0.5 rounded-md border border-[#DCE3DD]">
                  {application.id}
                </span>
                <StatusBadge status={application.status} />
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#F7F8F5] text-[#4F6258] border border-[#DCE3DD] font-medium">
                  {application.applicantCategory}
                </span>
              </div>
              <h2 className="text-xl font-extrabold text-[#0F1F18] tracking-tight">
                {application.applicantName}
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#4F6258]">
                <span>
                  {application.village}, {application.taluk} · Sy. {application.surveyNumber}
                </span>
                <span className="font-mono text-[11px] text-[#2E6F40] inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {application.gpsPolygon}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 h-8 rounded-[10px] bg-[#F7F8F5] border border-[#DCE3DD] text-xs font-semibold text-[#0F1F18] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(application.requiresForestClearance)}
                  onChange={(e) =>
                    onToggleForest(
                      application.id,
                      e.target.checked,
                      officialPersona,
                      officialDisplayNames[officialPersona]
                    )
                  }
                  className="accent-[#0F291E]"
                />
                <Trees className="w-3.5 h-3.5 text-[#2E6F40]" />
                <span>Forest Dept Clearance</span>
              </label>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => onOpenRegister(application)}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Office Register Copy</span>
              </Button>
            </div>
          </div>

          {/* Executive Key Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <div className="px-3.5 py-2.5 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
              <div className="text-[10px] uppercase font-bold text-[#4F6258]">Trees Requested</div>
              <div className="text-sm font-bold text-[#0F1F18] tabular-nums mt-0.5">
                {totalTrees} ({application.requestedTrees?.map((t) => `${t.count} ${t.species}`).join(', ')})
              </div>
            </div>
            <div className="px-3.5 py-2.5 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
              <div className="text-[10px] uppercase font-bold text-[#4F6258]">AI Vision Estimate</div>
              <div className="text-sm font-bold text-[#15803D] tabular-nums mt-0.5">
                {application.aiAnalysis?.detectedTreeCount || totalTrees} trees ·{' '}
                {application.aiAnalysis?.totalEstimatedVolumeCuFt || '—'} cu.ft
              </div>
            </div>
            <div className="px-3.5 py-2.5 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
              <div className="text-[10px] uppercase font-bold text-[#4F6258]">Worker Safety Gate</div>
              <div className={`text-sm font-bold mt-0.5 ${workersSafe ? 'text-[#15803D]' : 'text-[#A91101]'}`}>
                {workersSafe
                  ? `Verified (${application.workers.length} crew)`
                  : `Incomplete (${application.workers?.length || 0} crew)`}
              </div>
            </div>
            <div className="px-3.5 py-2.5 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
              <div className="text-[10px] uppercase font-bold text-[#4F6258]">Inspector Assignment</div>
              <div className="text-sm font-bold text-[#0F1F18] truncate mt-0.5">
                {application.assignedInspector?.name || 'Pending Random Draw'}
              </div>
            </div>
          </div>

          {/* Sequential Workflow Stepper */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1">
            {STAGES.map((st, idx) => {
              if (st.optional && !application.requiresForestClearance) {
                return (
                  <div
                    key={st.key}
                    className="p-2.5 rounded-xl border border-dashed border-[#DCE3DD] bg-[#F7F8F5]/70 text-[11px] text-[#4F6258]"
                  >
                    <div className="font-semibold">Forest NOC</div>
                    <div className="text-[10px]">Skipped (Exempt)</div>
                  </div>
                );
              }
              const done =
                progressIdx > idx ||
                application.status === 'APPROVED_PERMIT_ISSUED' ||
                progressIdx === 5;
              const current =
                progressIdx === idx &&
                application.status !== 'APPROVED_PERMIT_ISSUED' &&
                progressIdx < 5;
              return (
                <div
                  key={st.key}
                  className={`p-2.5 rounded-xl border text-[11px] ${
                    done
                      ? 'bg-[#E8F7DF] border-[#15803D]/30 text-[#162A1B]'
                      : current
                        ? 'bg-[#162A1B] border-[#162A1B] text-white font-semibold'
                        : 'bg-[#F7F8F5] border-[#DCE3DD] text-[#4F6258]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    {done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                    ) : (
                      <span
                        className={`w-4 h-4 rounded-full text-[10px] inline-flex items-center justify-center shrink-0 ${
                          current
                            ? 'bg-[#4A5D23] text-white'
                            : 'bg-white border border-current'
                        }`}
                      >
                        {idx + 1}
                      </span>
                    )}
                    <span className="truncate">{st.label}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Workspace Tab Bar */}
        <div className="px-4 sm:px-5 flex gap-1 bg-[#F7F8F5] border-t border-[#DCE3DD] overflow-x-auto no-scrollbar">
          {[
            { id: 'DESK', label: 'Approval & Permit Desk', icon: ShieldCheck },
            {
              id: 'AI',
              label: `AI Vision Evidence (${application.photos?.length || 0})`,
              icon: Cpu,
            },
            {
              id: 'WORKERS',
              label: `Workers & DBT Gate (${application.workers?.length || 0})`,
              icon: HardHat,
            },
            {
              id: 'TRAIL',
              label: `DSC Signature Log (${application.workflowHistory?.length || 0})`,
              icon: History,
            },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`btn-tactile inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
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
      </div>

      {tab === 'DESK' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Official Signing Desk */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3DD] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#EFF2ED] text-[#0F291E] flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0F1F18]">Official Verification Desk</h3>
                    <div className="text-[11px] text-[#4F6258]">
                      Acting as: <strong className="text-[#0F1F18]">{officialDisplayNames[officialPersona]}</strong>
                    </div>
                  </div>
                </div>
                {!isTurn && !application.permit && (
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] font-semibold">
                    Awaiting {application.status.replace('PENDING_', '').replace(/_/g, ' ')}
                  </span>
                )}
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#A91101] font-semibold">
                  {error}
                </div>
              )}

              {isTurn ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F1F18] mb-1">
                      Official Remarks * (Generates SHA-256 DSC Signature Hash)
                    </label>
                    <textarea
                      rows={3}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder={`Enter ${officialPersona} site verification findings, title remarks, or permit conditions...`}
                      className="kkh-input w-full px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="primary"
                      size="md"
                      disabled={busy}
                      onClick={() => handleAction('APPROVE')}
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#74C365]" />
                      <span>
                        {officialPersona === 'Sub-Collector'
                          ? 'Approve & Issue QR Permit'
                          : `Sign & Forward (${officialPersona})`}
                      </span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      disabled={busy}
                      onClick={() => handleAction('HOLD')}
                    >
                      <PauseCircle className="w-4 h-4" />
                      <span>Hold</span>
                    </Button>
                    <Button
                      variant="dangerSoft"
                      size="md"
                      disabled={busy}
                      onClick={() => handleAction('REJECT')}
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Reject</span>
                    </Button>
                  </div>
                </div>
              ) : application.permit ? (
                <div className="p-3.5 rounded-xl bg-[#E8F7DF] border border-[#15803D]/25 text-xs text-[#0F291E] font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
                  Final Cutting Permit Issued ({application.permit.permitNumber}). Printable QR
                  Permit is ready below.
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD] text-xs text-[#4F6258] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Currently at stage <strong>{application.status.replace(/_/g, ' ')}</strong>.
                    {responsiblePersona
                      ? ` Responsible official: ${responsiblePersona}.`
                      : ' No further signing action required.'}
                  </span>
                  {responsiblePersona && onSelectPersona && (
                    <Button
                      variant="primary"
                      size="xs"
                      onClick={() => onSelectPersona(responsiblePersona)}
                    >
                      Switch to {responsiblePersona}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Anti-Collusion Randomizer Card */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] p-5 space-y-3">
              <div className="flex items-center gap-2.5 border-b border-[#DCE3DD] pb-3">
                <div className="w-8 h-8 rounded-xl bg-[#EFF2ED] text-[#2E6F40] flex items-center justify-center">
                  <Shuffle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0F1F18]">Anti-Collusion Engine</h3>
                  <div className="text-[11px] text-[#4F6258]">
                    Unbiased cross-zone inspector allocation
                  </div>
                </div>
              </div>

              {application.assignedInspector ? (
                <div className="p-3.5 rounded-xl bg-[#E8F7DF] border border-[#15803D]/25 text-xs space-y-1">
                  <div className="font-bold text-[#0F291E]">{application.assignedInspector.name}</div>
                  <div className="text-[#4F6258]">{application.assignedInspector.title}</div>
                  <div className="font-mono text-[10px] text-[#15803D] font-semibold">
                    {application.assignedInspector.method}
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#FEF3C7]/70 border border-[#F59E0B]/30 text-xs text-[#92400E]">
                  No field inspector assigned yet. Run CSPRNG draw to assign an unbiased cross-zone
                  VAO.
                </div>
              )}

              <Button
                variant="primary"
                size="md"
                disabled={busy}
                onClick={() => onAssignInspector(application.id)}
                className="w-full"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#74C365]" />
                <span>Randomized Inspector Assignment</span>
              </Button>
            </div>
          </div>

          {/* Printable QR-Coded Cutting Permit */}
          {application.permit && (
            <div className="print-sheet bg-white rounded-2xl border-2 border-[#162A1B] shadow-[0_4px_14px_rgba(17,30,21,0.08)] overflow-hidden">
              <div className="bg-[#162A1B] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-black border border-white/20 flex items-center justify-center shrink-0">
                    <TreeHandsLogo
                      className="w-6 h-6"
                      trunkColor="#F2E4D8"
                      leafColor="#B7E4AE"
                      accentLeafColor="#74C365"
                    />
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-[#74C365] font-semibold">
                      Government of Tamil Nadu · Sub-Collector Office, Padmanabhapuram
                    </div>
                    <h3 className="text-sm font-extrabold">
                      DIGITAL TREE-CUTTING PERMIT ({application.permit.permitNumber})
                    </h3>
                  </div>
                </div>
                <Button
                  variant="accent"
                  size="sm"
                  pill
                  onClick={() => window.print()}
                  className="no-print"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF Permit</span>
                </Button>
              </div>
              <div className="p-5 flex flex-col sm:flex-row items-start justify-between gap-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-xs flex-1">
                  <div>
                    <span className="text-[#4F6258] block text-[10px] uppercase font-semibold">
                      Permit Holder
                    </span>
                    <strong className="text-[#0F1F18]">{application.applicantName}</strong>
                  </div>
                  <div>
                    <span className="text-[#4F6258] block text-[10px] uppercase font-semibold">
                      Location &amp; Survey
                    </span>
                    <strong>
                      {application.village}, {application.taluk} (Sy. {application.surveyNumber})
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#4F6258] block text-[10px] uppercase font-semibold">
                      Permitted Species &amp; Count
                    </span>
                    <strong className="text-[#15803D]">
                      {application.permit.permittedTrees
                        .map((t) => `${t.count} ${t.species}`)
                        .join(', ')}{' '}
                      (Total: {application.permit.totalPermittedCount} trees / Max{' '}
                      {application.permit.maxVolumeCuFt} cu.ft)
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#4F6258] block text-[10px] uppercase font-semibold">
                      Valid Dates
                    </span>
                    <strong className="tabular-nums">
                      {application.permit.validFrom} to {application.permit.validTo}
                    </strong>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[#4F6258] block text-[10px] uppercase font-semibold">
                      Authorized GPS Polygon
                    </span>
                    <span className="font-mono">{application.permit.gpsPolygon}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[#4F6258] block text-[10px] uppercase font-semibold">
                      Issuing Authority &amp; DSC
                    </span>
                    <span>{application.permit.issuedBy}</span> ·{' '}
                    <span className="font-mono font-bold text-[#2E6F40]">
                      {application.permit.signatureHash}
                    </span>
                  </div>
                </div>
                <QrCodeBox
                  size={112}
                  label={application.permit.permitNumber}
                  value={JSON.stringify({
                    permit: application.permit.permitNumber,
                    appId: application.id,
                    trees: application.permit.totalPermittedCount,
                    dsc: application.permit.signatureHash,
                  })}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'AI' && (
        <AiTreeAnalyzerCard
          application={application}
          onRunAnalysis={() => onRunAi(application.id)}
          busy={busy}
        />
      )}

      {tab === 'WORKERS' && (
        <WorkerDbtPanel
          application={application}
          onSaveWorkers={(w) => onSaveWorkers(application.id, w)}
          onUpdateDbt={(wid, payload) => onUpdateDbt(application.id, wid, payload)}
          busy={busy}
        />
      )}

      {tab === 'TRAIL' && (
        <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DCE3DD] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#2E6F40]" />
            <h3 className="text-sm font-bold text-[#0F1F18]">
              Signed Workflow Approvals (Digital Signature Hashes)
            </h3>
          </div>
          <div className="divide-y divide-[#DCE3DD]">
            {application.workflowHistory?.map((step, i) => (
              <div key={i} className="p-4 text-xs flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-bold text-[#0F291E]">{step.stage.replace(/_/g, ' ')}</span>{' '}
                  <span className="text-[#4F6258]">by {step.actorName}</span>
                  <div className="text-[#0F1F18] mt-1">{step.remarks}</div>
                </div>
                <div className="text-right font-mono text-[10px] text-[#4F6258]">
                  <div className="text-[#15803D] font-semibold flex items-center gap-1 justify-end">
                    <Lock className="w-3 h-3" /> {step.signatureHash}
                  </div>
                  <div className="tabular-nums">{new Date(step.timestamp).toLocaleString('en-IN')}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
