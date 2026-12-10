import React, { useState } from 'react';
import {
  ShieldCheck,
  Shuffle,
  CheckCircle2,
  XCircle,
  PauseCircle,
  FileBadge,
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

  if (!application) {
    return (
      <div className="bg-[#FBF9F4] p-10 rounded-xl border border-[#D4CBB6] text-center text-sm text-[#55643D]">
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
    <div className="space-y-4">
      {/* Executive Case Context Banner & Tabs */}
      <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs overflow-hidden">
        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold text-[#2A3623] bg-[#EAE3D2] px-2.5 py-0.5 rounded-md border border-[#D4CBB6]">
                  {application.id}
                </span>
                <span className="text-[11px] px-2.5 py-0.5 rounded-md bg-[#6F422B]/12 text-[#6F422B] font-bold">
                  {application.status.replace(/_/g, ' ')}
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#F5F1E8] text-[#55643D] border border-[#D4CBB6] font-medium">
                  {application.applicantCategory}
                </span>
              </div>
              <h2 className="text-xl font-extrabold text-[#1E281B]">
                {application.applicantName}
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#55643D]">
                <span>
                  {application.village}, {application.taluk} · Sy. {application.surveyNumber}
                </span>
                <span className="font-mono text-[11px] text-[#3B492C] inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {application.gpsPolygon}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F5F1E8] border border-[#D4CBB6] text-xs font-semibold text-[#2A3623] cursor-pointer">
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
                  className="accent-[#3B492C]"
                />
                <Trees className="w-3.5 h-3.5 text-[#55643D]" />
                Forest Dept Clearance
              </label>

              <button
                type="button"
                onClick={() => onOpenRegister(application)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3B492C] hover:bg-[#2A3623] text-[#FBF9F4] text-xs font-bold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Office Register Copy
              </button>
            </div>
          </div>

          {/* Executive Key Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <div className="px-3 py-2 rounded-lg bg-[#F5F1E8] border border-[#D4CBB6]">
              <div className="text-[10px] uppercase font-semibold text-[#55643D]">Trees Requested</div>
              <div className="text-sm font-bold text-[#1E281B] tabular-nums">
                {totalTrees} ({application.requestedTrees?.map((t) => `${t.count} ${t.species}`).join(', ')})
              </div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#F5F1E8] border border-[#D4CBB6]">
              <div className="text-[10px] uppercase font-semibold text-[#55643D]">AI Vision Estimate</div>
              <div className="text-sm font-bold text-[#3B492C] tabular-nums">
                {application.aiAnalysis?.detectedTreeCount || totalTrees} trees ·{' '}
                {application.aiAnalysis?.totalEstimatedVolumeCuFt || '—'} cu.ft
              </div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#F5F1E8] border border-[#D4CBB6]">
              <div className="text-[10px] uppercase font-semibold text-[#55643D]">Worker Safety Gate</div>
              <div className={`text-sm font-bold ${workersSafe ? 'text-[#3B492C]' : 'text-[#6F422B]'}`}>
                {workersSafe
                  ? `Verified (${application.workers.length} crew)`
                  : `Incomplete (${application.workers?.length || 0} crew)`}
              </div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#F5F1E8] border border-[#D4CBB6]">
              <div className="text-[10px] uppercase font-semibold text-[#55643D]">Inspector Assignment</div>
              <div className="text-sm font-bold text-[#1E281B] truncate">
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
                    className="p-2 rounded-lg border border-dashed border-[#D4CBB6] bg-[#F5F1E8]/60 text-[11px] text-[#7C8A62]"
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
                  className={`p-2 rounded-lg border text-[11px] ${
                    done
                      ? 'bg-[#EAE3D2] border-[#7C8A62] text-[#2A3623]'
                      : current
                        ? 'bg-[#6F422B]/12 border-[#6F422B] text-[#5A3421] font-semibold'
                        : 'bg-[#F5F1E8] border-[#D4CBB6] text-[#7C8A62]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    {done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#3B492C] shrink-0" />
                    ) : (
                      <span className="w-4 h-4 rounded-full bg-[#FBF9F4] border border-current text-[10px] inline-flex items-center justify-center shrink-0">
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
        <div className="px-5 flex flex-wrap gap-1 bg-[#F5F1E8] border-t border-[#D4CBB6]/70">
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
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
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
      </div>

      {tab === 'DESK' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Official Signing Desk */}
            <div className="lg:col-span-7 bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4CBB6]/70 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#EAE3D2] text-[#3B492C] flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#1E281B]">Official Verification Desk</h3>
                    <div className="text-[11px] text-[#55643D]">
                      Acting as: <strong className="text-[#2A3623]">{officialDisplayNames[officialPersona]}</strong>
                    </div>
                  </div>
                </div>
                {!isTurn && !application.permit && (
                  <span className="text-[11px] px-2.5 py-0.5 rounded-md bg-[#6F422B]/12 text-[#6F422B] font-semibold">
                    Awaiting {application.status.replace('PENDING_', '').replace(/_/g, ' ')}
                  </span>
                )}
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-[#6F422B]/12 border border-[#6F422B] text-xs text-[#5A3421] font-semibold">
                  {error}
                </div>
              )}

              {isTurn ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#3B492C] mb-1">
                      Official Remarks * (Generates SHA-256 DSC Signature Hash)
                    </label>
                    <textarea
                      rows={3}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder={`Enter ${officialPersona} site verification findings, title remarks, or permit conditions...`}
                      className="w-full px-3 py-2 text-xs bg-white border border-[#D4CBB6] rounded-lg focus:outline-none focus:border-[#3B492C]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction('APPROVE')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#3B492C] hover:bg-[#2A3623] text-[#FBF9F4] text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#D9C598]" />
                      {officialPersona === 'Sub-Collector'
                        ? 'Approve & Issue QR Permit'
                        : `Sign & Forward (${officialPersona})`}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction('HOLD')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#EAE3D2] hover:bg-[#D4CBB6] text-[#1E281B] text-xs font-bold cursor-pointer"
                    >
                      <PauseCircle className="w-4 h-4" /> Hold
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction('REJECT')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#6F422B]/15 hover:bg-[#6F422B]/25 text-[#6F422B] text-xs font-bold cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" /> Reject
                    </button>
                  </div>
                </div>
              ) : application.permit ? (
                <div className="p-3.5 rounded-lg bg-[#EAE3D2]/80 border border-[#7C8A62] text-xs text-[#2A3623] font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#3B492C] shrink-0" />
                  Final Cutting Permit Issued ({application.permit.permitNumber}). Printable QR
                  Permit is ready below.
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-[#F5F1E8] border border-[#D4CBB6] text-xs text-[#55643D]">
                  Currently at stage <strong>{application.status.replace(/_/g, ' ')}</strong>. Use
                  the <strong>Tier</strong> dropdown in the top Role Switcher bar to act as the
                  responsible official.
                </div>
              )}
            </div>

            {/* Anti-Collusion Randomizer Card */}
            <div className="lg:col-span-5 bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-[#D4CBB6]/70 pb-3">
                <div className="w-7 h-7 rounded-lg bg-[#6F422B]/12 text-[#6F422B] flex items-center justify-center">
                  <Shuffle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1E281B]">Anti-Collusion Engine</h3>
                  <div className="text-[11px] text-[#55643D]">
                    Unbiased cross-zone inspector allocation
                  </div>
                </div>
              </div>

              {application.assignedInspector ? (
                <div className="p-3 rounded-lg bg-[#EAE3D2]/65 border border-[#7C8A62] text-xs space-y-1">
                  <div className="font-bold text-[#2A3623]">{application.assignedInspector.name}</div>
                  <div className="text-[#55643D]">{application.assignedInspector.title}</div>
                  <div className="font-mono text-[10px] text-[#3B492C]">
                    {application.assignedInspector.method}
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-[#6F422B]/10 border border-[#6F422B]/25 text-xs text-[#5A3421]">
                  No field inspector assigned yet. Run CSPRNG draw to assign an unbiased cross-zone
                  VAO.
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => onAssignInspector(application.id)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#3B492C] hover:bg-[#2A3623] text-[#FBF9F4] text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#D9C598]" />
                Randomized Inspector Assignment
              </button>
            </div>
          </div>

          {/* Printable QR-Coded Cutting Permit */}
          {application.permit && (
            <div className="print-sheet bg-white rounded-xl border-2 border-[#2A3623] shadow-sm overflow-hidden">
              <div className="bg-[#2A3623] text-[#F4EFE4] px-5 py-3 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#6F422B]">
                <div className="flex items-center gap-2">
                  <FileBadge className="w-5 h-5 text-[#D9C598]" />
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-[#D9C598] font-semibold">
                      Government of Tamil Nadu · Sub-Collector Office, Padmanabhapuram
                    </div>
                    <h3 className="text-sm font-extrabold">
                      DIGITAL TREE-CUTTING PERMIT ({application.permit.permitNumber})
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6F422B] hover:bg-[#5A3421] text-[#FBF9F4] text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / Save PDF Permit
                </button>
              </div>
              <div className="p-5 flex flex-col sm:flex-row items-start justify-between gap-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-xs flex-1">
                  <div>
                    <span className="text-[#55643D] block text-[10px] uppercase">Permit Holder</span>
                    <strong className="text-[#1E281B]">{application.applicantName}</strong>
                  </div>
                  <div>
                    <span className="text-[#55643D] block text-[10px] uppercase">Location &amp; Survey</span>
                    <strong>
                      {application.village}, {application.taluk} (Sy. {application.surveyNumber})
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#55643D] block text-[10px] uppercase">
                      Permitted Species &amp; Count
                    </span>
                    <strong className="text-[#3B492C]">
                      {application.permit.permittedTrees
                        .map((t) => `${t.count} ${t.species}`)
                        .join(', ')}{' '}
                      (Total: {application.permit.totalPermittedCount} trees / Max{' '}
                      {application.permit.maxVolumeCuFt} cu.ft)
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#55643D] block text-[10px] uppercase">Valid Dates</span>
                    <strong className="tabular-nums">
                      {application.permit.validFrom} to {application.permit.validTo}
                    </strong>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[#55643D] block text-[10px] uppercase">
                      Authorized GPS Polygon
                    </span>
                    <span className="font-mono">{application.permit.gpsPolygon}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[#55643D] block text-[10px] uppercase">
                      Issuing Authority &amp; DSC
                    </span>
                    <span>{application.permit.issuedBy}</span> ·{' '}
                    <span className="font-mono font-bold text-[#3B492C]">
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
        <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#D4CBB6]/70 flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#55643D]" />
            <h3 className="text-sm font-bold text-[#1E281B]">
              Signed Workflow Approvals (Digital Signature Hashes)
            </h3>
          </div>
          <div className="divide-y divide-[#D4CBB6]/60">
            {application.workflowHistory?.map((step, i) => (
              <div key={i} className="p-4 text-xs flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-bold text-[#3B492C]">{step.stage.replace(/_/g, ' ')}</span>{' '}
                  <span className="text-[#55643D]">by {step.actorName}</span>
                  <div className="text-[#1E281B] mt-1">{step.remarks}</div>
                </div>
                <div className="text-right font-mono text-[10px] text-[#55643D]">
                  <div className="text-[#3B492C] font-semibold flex items-center gap-1 justify-end">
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
