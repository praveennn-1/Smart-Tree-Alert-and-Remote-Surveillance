import React from 'react';
import {
  BarChart3,
  Download,
  ShieldCheck,
  Trees,
  HardHat,
  AlertTriangle,
  FileStack,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import Button from '../components/ui/Button';

export default function AnalyticsPage({
  applications,
  reference,
  auditData,
  alerts,
  onSelectCaseInWorkspace,
}) {
  const totalCases = applications.length;
  const totalTreesDeclared = applications.reduce(
    (s, a) => s + (a.requestedTrees?.reduce((ts, t) => ts + t.count, 0) || 0),
    0
  );
  const totalEstVolume = applications.reduce(
    (s, a) => s + Number(a.aiAnalysis?.totalEstimatedVolumeCuFt || 0),
    0
  );
  const totalWorkers = applications.reduce((s, a) => s + (a.workers?.length || 0), 0);
  const creditedWorkers = applications.reduce(
    (s, a) => s + (a.workers?.filter((w) => w.dbtStatus === 'Credited via PFMS/DBT').length || 0),
    0
  );
  const totalWages = applications.reduce(
    (s, a) => s + (a.workers?.reduce((ws, w) => ws + Number(w.wageAmount || 0), 0) || 0),
    0
  );

  // Species aggregation
  const speciesMap = {};
  for (const app of applications) {
    for (const t of app.requestedTrees || []) {
      if (!speciesMap[t.species]) {
        speciesMap[t.species] = { species: t.species, declared: 0, detected: 0, volume: 0 };
      }
      speciesMap[t.species].declared += Number(t.count || 0);
    }
    for (const sb of app.aiAnalysis?.speciesBreakdown || []) {
      if (!speciesMap[sb.species]) {
        speciesMap[sb.species] = { species: sb.species, declared: 0, detected: 0, volume: 0 };
      }
      speciesMap[sb.species].detected += Number(sb.detectedCount || 0);
      speciesMap[sb.species].volume += Number(sb.estimatedVolumeCuFt || 0);
    }
  }
  const speciesList = Object.values(speciesMap).sort((a, b) => b.declared - a.declared);
  const maxSpeciesCount = Math.max(...speciesList.map((s) => Math.max(s.declared, s.detected)), 1);

  // Pipeline counts
  const pipelineStages = [
    { key: 'PENDING_VAO', label: 'Pending VAO Field Check', color: 'bg-[#B45309]' },
    { key: 'HOLD_CLARIFICATION', label: 'On Hold (Clarification)', color: 'bg-[#4F6258]' },
    { key: 'PENDING_TAHSILDAR', label: 'Pending Tahsildar Review', color: 'bg-[#D97706]' },
    { key: 'PENDING_FOREST', label: 'Pending Forest NOC', color: 'bg-[#2E6F40]' },
    { key: 'PENDING_SUB_COLLECTOR', label: 'Ready: Sub-Collector', color: 'bg-[#162A1B]' },
    { key: 'APPROVED_PERMIT_ISSUED', label: 'QR Permit Issued', color: 'bg-[#4A5D23]' },
    { key: 'IN_TRANSIT', label: 'In Highway Transit', color: 'bg-[#2E6F40]' },
    { key: 'FLAGGED_AT_CHECKPOST', label: 'Flagged at Check-Post', color: 'bg-[#A91101]' },
    { key: 'CLEARED_COMPLETED', label: 'Cleared & Completed', color: 'bg-[#162A1B]' },
    { key: 'REJECTED', label: 'Rejected', color: 'bg-[#A91101]' },
  ].map((st) => ({
    ...st,
    count: applications.filter((a) => a.status === st.key).length,
  }));

  // Taluk breakdown
  const taluks = (reference?.taluks || []).map((t) => {
    const matches = applications.filter((a) => a.taluk === t.name);
    const trees = matches.reduce(
      (s, a) => s + (a.requestedTrees?.reduce((ts, tr) => ts + tr.count, 0) || 0),
      0
    );
    return { name: t.name, cases: matches.length, trees };
  });

  function exportJsonReport() {
    const payload = {
      generatedAt: new Date().toISOString(),
      office: "Padmanabhapuram Sub-Collector's Office, Kanniyakumari",
      summary: {
        totalCases,
        totalTreesDeclared,
        totalEstVolumeCuFt: Number(totalEstVolume.toFixed(1)),
        workersRegistered: totalWorkers,
        dbtCredited: creditedWorkers,
        auditChainValid: auditData?.verification?.valid,
        auditEntries: auditData?.verification?.totalEntries || 0,
        openAlerts: alerts.filter((a) => !a.acknowledged).length,
      },
      speciesSummary: speciesList,
      taluks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kkh42-compliance-report-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const chainOk = auditData?.verification?.valid !== false;

  return (
    <div className="space-y-6 pb-8 animate-page-enter">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-[#DCE3DD] p-6 flex flex-wrap items-center justify-between gap-4 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#4A5D23]">
            Executive Intelligence · Padmanabhapuram Division
          </div>
          <h1 className="text-2xl font-extrabold text-[#111E15] tracking-tight">
            Compliance Analytics, Timber Volume &amp; PFMS Audit
          </h1>
          <p className="text-xs text-[#4F6258]">
            Live operational metrics derived from verified applications, AI CanopyVision estimates,
            and the SHA-256 governance ledger.
          </p>
        </div>
        <Button variant="primary" size="md" pill onClick={exportJsonReport}>
          <Download className="w-4 h-4 text-[#74C365]" />
          <span>Export Compliance Snapshot (JSON)</span>
        </Button>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="animate-stagger stagger-1 bg-white rounded-2xl border border-[#DCE3DD] p-5 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="flex items-center justify-between text-xs font-bold text-[#4F6258] uppercase">
            <span>Permitted &amp; Pending</span>
            <FileStack className="w-4 h-4 text-[#2E6F40]" />
          </div>
          <div className="text-3xl font-extrabold text-[#4A5D23] mt-2 tabular-nums">
            {totalCases}
          </div>
          <div className="text-xs text-[#4F6258] mt-1 tabular-nums">
            {totalTreesDeclared} trees · {totalEstVolume.toFixed(1)} cu.ft est.
          </div>
        </div>

        <div className="animate-stagger stagger-2 bg-white rounded-2xl border border-[#DCE3DD] p-5 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="flex items-center justify-between text-xs font-bold text-[#4F6258] uppercase">
            <span>Worker PFMS DBT</span>
            <HardHat className="w-4 h-4 text-[#2E6F40]" />
          </div>
          <div className="text-3xl font-extrabold text-[#111E15] mt-2 tabular-nums">
            {creditedWorkers}/{totalWorkers}
          </div>
          <div className="text-xs text-[#4F6258] mt-1 tabular-nums">
            ₹{totalWages.toLocaleString('en-IN')} registered wage pool
          </div>
        </div>

        <div className="animate-stagger stagger-3 bg-white rounded-2xl border border-[#DCE3DD] p-5 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="flex items-center justify-between text-xs font-bold text-[#4F6258] uppercase">
            <span>Check-Post Flags</span>
            <AlertTriangle className="w-4 h-4 text-[#A91101]" />
          </div>
          <div className="text-3xl font-extrabold text-[#A91101] mt-2 tabular-nums">
            {applications.filter((a) => a.status === 'FLAGGED_AT_CHECKPOST').length}
          </div>
          <div className="text-xs text-[#4F6258] mt-1 tabular-nums">
            {alerts.filter((a) => !a.acknowledged).length} open edge sensor alerts
          </div>
        </div>

        <div className="animate-stagger stagger-4 bg-[#162A1B] text-white rounded-2xl border border-[#2B462B] p-5 shadow-[0_4px_14px_rgba(17,30,21,0.12)]">
          <div className="flex items-center justify-between text-xs font-bold text-[#74C365] uppercase">
            <span>SHA-256 Chain</span>
            <ShieldCheck className="w-4 h-4 text-[#74C365]" />
          </div>
          <div className="text-xl font-extrabold mt-2.5 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-[#74C365]" />
            <span>{chainOk ? '100% Verified' : 'Tamper Alert'}</span>
          </div>
          <div className="text-xs text-white/70 mt-1.5 font-mono tabular-nums">
            {auditData?.verification?.totalEntries || 0} immutable ledger blocks
          </div>
        </div>
      </div>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Species & Volume Breakdown */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#DCE3DD] p-6 space-y-5 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="flex items-center justify-between border-b border-[#DCE3DD] pb-3">
            <div className="flex items-center gap-2">
              <Trees className="w-4 h-4 text-[#7E4528]" />
              <h2 className="text-sm font-bold text-[#111E15]">
                Species Inventory: Declared vs. AI CanopyVision
              </h2>
            </div>
            <span className="text-[11px] font-mono text-[#7E4528] font-semibold">cu.ft volume</span>
          </div>

          <div className="space-y-4">
            {speciesList.map((sp) => {
              const declaredPct = Math.round((sp.declared / maxSpeciesCount) * 100);
              const detectedPct = Math.round((sp.detected / maxSpeciesCount) * 100);
              return (
                <div key={sp.species} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#111E15]">{sp.species}</span>
                    <span className="font-mono text-[11px] text-[#4F6258] tabular-nums">
                      {sp.declared} declared · {sp.detected} AI detected · {sp.volume.toFixed(1)}{' '}
                      cu.ft
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2.5 w-full bg-[#B3BAB4]/35 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#7E4528] rounded-full transition-[width] duration-300 ease-out"
                        style={{ width: `${declaredPct}%` }}
                      />
                    </div>
                    <div className="h-2 w-full bg-[#B3BAB4]/35 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#4A5D23] rounded-full transition-[width] duration-300 ease-out"
                        style={{ width: `${detectedPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-5 pt-2 text-[11px] text-[#4F6258]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2 rounded-full bg-[#7E4528]" /> Applicant Declared
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2 rounded-full bg-[#4A5D23]" /> AI CanopyVision Detected
            </span>
          </div>
        </div>

        {/* Workflow Pipeline Funnel */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#DCE3DD] p-6 space-y-4 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="flex items-center gap-2 border-b border-[#DCE3DD] pb-3">
            <BarChart3 className="w-4 h-4 text-[#2E6F40]" />
            <h2 className="text-sm font-bold text-[#111E15]">Approval &amp; Transit Pipeline</h2>
          </div>

          <div className="space-y-2.5">
            {pipelineStages.map((st) => (
              <div
                key={st.key}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD] text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${st.color}`} />
                  <span className="font-semibold text-[#111E15]">{st.label}</span>
                </div>
                <span className="font-mono font-bold text-[#162A1B] tabular-nums">{st.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Taluk Jurisdiction Summary */}
      <div className="bg-white rounded-2xl border border-[#DCE3DD] p-6 space-y-4 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3DD] pb-3">
          <h2 className="text-sm font-bold text-[#111E15]">
            Taluk-wise Distribution (Kanniyakumari District)
          </h2>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onSelectCaseInWorkspace(applications[0]?.id, 'ADMIN')}
          >
            <span>Open Full Audit Ledger</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {taluks.map((t) => (
            <div
              key={t.name}
              className="rounded-xl border border-[#DCE3DD] bg-[#F7F8F5] p-4 space-y-1"
            >
              <div className="text-xs font-bold text-[#111E15]">{t.name}</div>
              <div className="text-2xl font-extrabold text-[#4A5D23] tabular-nums">{t.cases}</div>
              <div className="text-[11px] text-[#4F6258] tabular-nums">
                {t.trees} trees under governance
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
