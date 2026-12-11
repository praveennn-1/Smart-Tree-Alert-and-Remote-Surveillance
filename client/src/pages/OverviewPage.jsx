import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ShieldCheck,
  Cpu,
  Truck,
  Radio,
  CheckCircle2,
  AlertTriangle,
  Lock,
  MapPin,
  Trees,
  Sparkles,
  FileCheck2,
  Activity,
} from 'lucide-react';
import Button from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';
import TreeHandsLogo from '../components/ui/TreeHandsLogo';

const MODULES = [
  {
    num: '01',
    title: 'Citizen & Institutional Intake',
    desc: 'Dynamic Patta, Chitta, Trust & Work-Order document checklists paired with instant AI CanopyVision photo analysis.',
    role: 'APPLICANT',
    page: 'WORKSPACE',
    icon: FileCheck2,
    tag: 'Intake + AI Vision',
  },
  {
    num: '02',
    title: 'Anti-Collusion Field Workflow',
    desc: 'Sequential VAO → Tahsildar → Forest NOC → Sub-Collector signing with CSPRNG unbiased inspector allocation.',
    role: 'OFFICIALS',
    page: 'WORKSPACE',
    icon: ShieldCheck,
    tag: 'DSC SHA-256',
  },
  {
    num: '03',
    title: 'Check-Post & Load Comparator',
    desc: 'QR digital transit passes with real-time AI log count vs. permit ceiling verification at NH-66 & NH-44 gates.',
    role: 'CHECKPOST',
    page: 'WORKSPACE',
    icon: Truck,
    tag: 'Highway Gates',
  },
  {
    num: '04',
    title: 'Edge Acoustic & Audit Ledger',
    desc: '24/7 chainsaw acoustic sensors, ANPR camera alerts, and tamper-evident SHA-256 hash-chained governance logs.',
    role: 'ADMIN',
    page: 'WORKSPACE',
    icon: Radio,
    tag: 'Live Telemetry',
  },
];

function PineTree({ x, baseY, h, w, fill, trunkFill, opacity = 1 }) {
  return (
    <g opacity={opacity}>
      <rect
        x={x - w * 0.08}
        y={baseY - h * 0.16}
        width={w * 0.16}
        height={h * 0.18}
        fill={trunkFill || fill}
      />
      <polygon
        points={`${x},${baseY - h} ${x - w * 0.28},${baseY - h * 0.64} ${x + w * 0.28},${baseY - h * 0.64}`}
        fill={fill}
      />
      <polygon
        points={`${x},${baseY - h * 0.78} ${x - w * 0.38},${baseY - h * 0.38} ${x + w * 0.38},${baseY - h * 0.38}`}
        fill={fill}
      />
      <polygon
        points={`${x},${baseY - h * 0.54} ${x - w * 0.5},${baseY - h * 0.12} ${x + w * 0.5},${baseY - h * 0.12}`}
        fill={fill}
      />
    </g>
  );
}

function MistyForestBackdrop() {
  const backTrees = [
    { x: 60, h: 170, w: 66 },
    { x: 145, h: 210, w: 74 },
    { x: 240, h: 165, w: 62 },
    { x: 340, h: 235, w: 80 },
    { x: 455, h: 195, w: 70 },
    { x: 560, h: 250, w: 86 },
    { x: 670, h: 190, w: 68 },
    { x: 785, h: 240, w: 82 },
    { x: 905, h: 205, w: 72 },
    { x: 1020, h: 260, w: 88 },
    { x: 1135, h: 195, w: 70 },
    { x: 1245, h: 235, w: 82 },
    { x: 1355, h: 185, w: 68 },
  ];

  const frontTrees = [
    { x: 25, h: 215, w: 82 },
    { x: 110, h: 185, w: 72 },
    { x: 200, h: 230, w: 86 },
    { x: 300, h: 195, w: 76 },
    { x: 405, h: 245, w: 90 },
    { x: 515, h: 180, w: 70 },
    { x: 625, h: 235, w: 86 },
    { x: 740, h: 200, w: 76 },
    { x: 850, h: 255, w: 92 },
    { x: 965, h: 215, w: 80 },
    { x: 1080, h: 245, w: 90 },
    { x: 1190, h: 195, w: 76 },
    { x: 1300, h: 250, w: 90 },
    { x: 1405, h: 210, w: 80 },
  ];

  return (
    <svg
      viewBox="0 0 1440 460"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mistySky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#B3BAB4" />
          <stop offset="42%" stopColor="#5D6F5B" />
          <stop offset="100%" stopColor="#1D3320" />
        </linearGradient>
        <linearGradient id="mistLayer" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#B3BAB4" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#2B462B" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Atmospheric misty pine forest sky */}
      <rect width="1440" height="460" fill="url(#mistySky)" />

      {/* Distant misty ridge */}
      <path
        d="M0 245 Q240 205 490 238 T980 218 T1440 242 L1440 460 L0 460 Z"
        fill="#395238"
        opacity="0.7"
      />

      {/* Distant pine treeline */}
      {backTrees.map((t, i) => (
        <PineTree key={`b-${i}`} x={t.x} baseY={370} h={t.h} w={t.w} fill="#2A442A" opacity={0.85} />
      ))}

      {/* Soft mist veil between ridges */}
      <rect y="220" width="1440" height="160" fill="url(#mistLayer)" />

      {/* Mid/Foreground lush evergreen pine & Nutmeg Brown trunks */}
      {frontTrees.map((t, i) => (
        <PineTree
          key={`f-${i}`}
          x={t.x}
          baseY={440}
          h={t.h}
          w={t.w}
          fill="#1B351E"
          trunkFill="#7E4528"
          opacity={0.95}
        />
      ))}

      {/* Broadleaf canopy mounds along bottom edge (like uploaded tree image) */}
      <path
        d="M0 390 Q90 345 190 385 Q290 330 400 380 Q520 335 640 385 Q760 340 880 390 Q1000 335 1120 382 Q1260 340 1440 388 L1440 460 L0 460 Z"
        fill="#2E562E"
        opacity="0.88"
      />
      <path
        d="M0 415 Q160 380 320 412 Q520 375 720 416 Q940 378 1160 414 Q1310 385 1440 412 L1440 460 L0 460 Z"
        fill="#162A1B"
      />
    </svg>
  );
}

function LeafCornerMotif() {
  return (
    <svg
      viewBox="0 0 220 90"
      className="w-44 h-20 text-[#4A5D23]/14 pointer-events-none select-none"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M10 0 C35 28, 70 36, 98 18 C75 48, 36 52, 10 0 Z" />
      <path d="M72 0 C96 34, 136 42, 168 20 C140 56, 98 58, 72 0 Z" />
      <path d="M138 0 C162 28, 194 34, 218 14 C196 46, 160 48, 138 0 Z" />
    </svg>
  );
}

export default function OverviewPage({
  applications,
  alerts,
  auditData,
  onNavigate,
  onSelectCaseInWorkspace,
}) {
  const [caseFilter, setCaseFilter] = useState('ALL');

  const totalApps = applications.length;
  const flaggedApps = applications.filter((a) => a.status === 'FLAGGED_AT_CHECKPOST');
  const transitApps = applications.filter(
    (a) => a.status === 'IN_TRANSIT' || a.status === 'FLAGGED_AT_CHECKPOST'
  );
  const readyApps = applications.filter((a) => a.status === 'PENDING_SUB_COLLECTOR');
  const openAlerts = alerts.filter((a) => !a.acknowledged);
  const totalTrees = applications.reduce(
    (sum, a) => sum + (a.requestedTrees?.reduce((s, t) => s + t.count, 0) || 0),
    0
  );
  const totalBlocks = auditData?.verification?.totalEntries || auditData?.logs?.length || 0;
  const chainValid = auditData?.verification?.valid !== false;

  const featuredCase = flaggedApps[0] || readyApps[0] || applications[0];

  const showcaseApps = applications.filter((app) => {
    if (caseFilter === 'FLAGGED') return app.status === 'FLAGGED_AT_CHECKPOST';
    if (caseFilter === 'TRANSIT') {
      return app.status === 'IN_TRANSIT' || app.status === 'FLAGGED_AT_CHECKPOST';
    }
    if (caseFilter === 'PENDING') {
      return app.status.startsWith('PENDING_');
    }
    return true;
  });

  return (
    <div className="space-y-8 sm:space-y-12 pb-6 sm:pb-8 animate-page-enter">
      {/* Misty Pine Forest Hero (Inspired by uploaded evergreen tree reference, zero glow) */}
      <section className="relative overflow-hidden rounded-2xl bg-[#162A1B] text-white border border-[#2B462B] shadow-[0_12px_32px_rgba(17,30,21,0.16)]">
        <MistyForestBackdrop />
        {/* Clean matte readability scrim (no glow) */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#111E15]/82 via-[#162A1B]/58 to-[#162A1B]/42 pointer-events-none" />

        <div className="relative p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Editorial Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#162A1B]/75 border border-white/20 text-[11px] font-semibold tracking-wide text-[#B7E4AE]">
              <TreeHandsLogo className="w-4 h-4 text-[#74C365] shrink-0" />
              <span>PADMANABHAPURAM SUB-COLLECTOR&apos;S OFFICE · KKH-42</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-extrabold tracking-tight leading-[1.06] text-white">
              Protecting{' '}
              <span className="font-editorial italic font-normal text-[#B7E4AE] tracking-normal">
                Living Canopy
              </span>{' '}
              with Verified Governance.
            </h1>

            <p className="text-sm sm:text-base text-white/85 max-w-xl leading-relaxed">
              End-to-end digital tree-cutting permits, AI CanopyVision tree counting, unbiased
              cross-zone inspector allocation, and highway check-post load surveillance across
              Kanniyakumari District.
            </p>

            {/* Matte Evergreen Leaf Pill CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                variant="accent"
                size="lg"
                pill
                onClick={() => onNavigate('WORKSPACE', 'OFFICIALS')}
              >
                <span>Open Operations Desk</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
              </Button>
              <Button
                variant="lightSolid"
                size="lg"
                pill
                onClick={() => onNavigate('WORKSPACE', 'APPLICANT')}
              >
                <span>New Permit Intake</span>
                <ArrowUpRight className="w-4 h-4" />
              </Button>
              <Button
                variant="darkOutline"
                size="lg"
                pill
                onClick={() => onNavigate('CORRIDOR')}
              >
                <MapPin className="w-4 h-4 text-[#B7E4AE]" />
                <span>Corridor Map</span>
              </Button>
            </div>

            {/* Agency Trust Strip */}
            <div className="pt-4 border-t border-[#B3BAB4]/25 flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] font-semibold uppercase tracking-wider text-[#B3BAB4]">
              <span className="text-[#B3BAB4]/75">Integrated Agencies:</span>
              <span className="text-white/95">TN Revenue Dept</span>
              <span className="text-white/95">Kanniyakumari Forest Div</span>
              <span className="text-white/95">PFMS / DBT Treasury</span>
              <span className="text-white/95">NH-66 Check-Posts</span>
            </div>
          </div>

          {/* Right Elevated SaaS Telemetry Preview Card */}
          <div className="lg:col-span-5 relative">
            <div className="bg-white text-[#111E15] rounded-2xl border border-[#DCE3DD] shadow-[0_16px_40px_rgba(0,0,0,0.24)] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#DCE3DD] pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#162A1B] text-[#74C365] flex items-center justify-center">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#111E15]">District Command Pulse</div>
                    <div className="text-[10px] text-[#4F6258] font-mono">
                      LIVE TELEMETRY · SYNCED
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E8F7DF] text-[#15803D] text-[10px] font-bold border border-[#15803D]/25">
                  <CheckCircle2 className="w-3 h-3" />
                  {chainValid ? 'SHA-256 OK' : 'CHECK CHAIN'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
                  <div className="text-[10px] font-bold uppercase text-[#4F6258]">Active Cases</div>
                  <div className="text-2xl font-extrabold text-[#4A5D23] mt-0.5 tabular-nums">
                    {totalApps}
                  </div>
                  <div className="text-[11px] text-[#7E4528] font-semibold tabular-nums">
                    {totalTrees} trees tracked
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA]">
                  <div className="text-[10px] font-bold uppercase text-[#A91101]">
                    Check-Post Alerts
                  </div>
                  <div className="text-2xl font-extrabold text-[#A91101] mt-0.5 tabular-nums">
                    {openAlerts.length}
                  </div>
                  <div className="text-[11px] text-[#8C0E01] font-medium tabular-nums">
                    {flaggedApps.length} load violation(s)
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
                  <div className="text-[10px] font-bold uppercase text-[#4F6258]">In Transit</div>
                  <div className="text-xl font-extrabold text-[#111E15] mt-0.5 tabular-nums">
                    {transitApps.length}
                  </div>
                  <div className="text-[11px] text-[#4F6258]">GPS-tracked loads</div>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
                  <div className="text-[10px] font-bold uppercase text-[#4F6258]">Audit Blocks</div>
                  <div className="text-xl font-extrabold text-[#111E15] mt-0.5 tabular-nums">
                    {totalBlocks}
                  </div>
                  <div className="text-[11px] text-[#4F6258]">Immutable entries</div>
                </div>
              </div>

              {featuredCase && (
                <div className="rounded-xl bg-[#162A1B] text-white p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#74C365]">
                        {featuredCase.id}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white/90 font-semibold">
                        {featuredCase.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="text-xs font-bold truncate mt-1">
                      {featuredCase.applicantName}
                    </div>
                    <div className="text-[11px] text-white/70 truncate">
                      {featuredCase.village} · {featuredCase.taluk.split(' ')[0]}
                    </div>
                  </div>
                  <Button
                    variant="accent"
                    size="sm"
                    pill
                    onClick={() =>
                      onSelectCaseInWorkspace(
                        featuredCase.id,
                        featuredCase.status === 'FLAGGED_AT_CHECKPOST' ? 'CHECKPOST' : 'OFFICIALS'
                      )
                    }
                  >
                    <span>Inspect</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Numbered 01-04 Governance Architecture with Botanical Leaf Accent */}
      <section className="relative space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#4A5D23]">
              01 — 04 / Platform Architecture
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111E15] tracking-tight">
              Four synchronized pillars from{' '}
              <span className="font-editorial italic font-normal text-[#2E6F40]">
                canopy survey
              </span>{' '}
              to border clearance.
            </h2>
          </div>
          <Button
            variant="secondary"
            size="sm"
            pill
            onClick={() => onNavigate('ANALYTICS')}
          >
            <span>Explore Analytics &amp; Ledger</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {MODULES.map((mod, idx) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.num}
                className={`card-interactive animate-stagger stagger-${idx + 1} bg-white rounded-2xl border border-[#DCE3DD] p-6 flex flex-col justify-between gap-5 shadow-[0_1px_2px_rgba(17,30,21,0.05)]`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#4F6258]">
                      {mod.num} /
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EFF2ED] text-[#162A1B] text-[10px] font-bold uppercase tracking-wider">
                      {mod.tag}
                    </span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#EFF2ED] border border-[#DCE3DD] text-[#2E6F40] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-[#111E15] tracking-tight">
                      {mod.title}
                    </h3>
                    <p className="text-xs text-[#4F6258] leading-relaxed">{mod.desc}</p>
                  </div>
                </div>

                <Button
                  variant="subtle"
                  size="sm"
                  className="w-full justify-between"
                  onClick={() => onNavigate(mod.page, mod.role)}
                >
                  <span>Open Module</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                </Button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Case Showcase Strip with Subtle Top Botanical Leaf Framing */}
      <section className="relative overflow-hidden bg-white rounded-2xl border border-[#DCE3DD] p-6 sm:p-8 space-y-6 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
        <div className="absolute top-0 left-0 pointer-events-none">
          <LeafCornerMotif />
        </div>
        <div className="absolute top-0 right-0 pointer-events-none scale-x-[-1]">
          <LeafCornerMotif />
        </div>

        <div className="relative flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE3DD] pb-5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#4A5D23]">
              Live Kanniyakumari Registry
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#111E15] tracking-tight mt-0.5">
              Active Cases &amp; Check-Post Dispatches
            </h2>
          </div>

          <div className="flex items-center gap-1.5 bg-[#F7F8F5] p-1 rounded-full border border-[#DCE3DD] overflow-x-auto no-scrollbar max-w-full">
            {[
              { id: 'ALL', label: `All (${applications.length})` },
              { id: 'PENDING', label: 'Pending Review' },
              { id: 'TRANSIT', label: 'In Transit' },
              { id: 'FLAGGED', label: `AI Flagged (${flaggedApps.length})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setCaseFilter(f.id)}
                className={`btn-tactile px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  caseFilter === f.id
                    ? 'bg-[#162A1B] text-white'
                    : 'text-[#4F6258] hover:text-[#111E15]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative grid grid-cols-1 md:grid-cols-2 gap-4">
          {showcaseApps.map((app) => {
            const treeCount = app.requestedTrees?.reduce((s, t) => s + t.count, 0) || 0;
            const targetRole =
              app.status === 'FLAGGED_AT_CHECKPOST' || app.status === 'IN_TRANSIT'
                ? 'CHECKPOST'
                : app.status === 'CLEARED_COMPLETED'
                  ? 'ADMIN'
                  : 'OFFICIALS';
            return (
              <div
                key={app.id}
                className="card-interactive rounded-xl border border-[#DCE3DD] bg-[#F7F8F5]/75 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#162A1B] bg-white px-2.5 py-1 rounded-md border border-[#DCE3DD]">
                      {app.id}
                    </span>
                    <StatusBadge status={app.status} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#111E15]">{app.applicantName}</h3>
                    <div className="text-xs text-[#4F6258] mt-0.5">
                      {app.applicantCategory} · {app.village}, {app.taluk} · Sy. {app.surveyNumber}
                    </div>
                  </div>
                  <p className="text-xs text-[#111E15]/80 line-clamp-2 leading-relaxed">
                    {app.reason}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#DCE3DD] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-xs text-[#4F6258] tabular-nums">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#7E4528]">
                      <Trees className="w-3.5 h-3.5 text-[#7E4528]" />
                      {treeCount} trees
                    </span>
                    {app.aiAnalysis && (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                        <Cpu className="w-3.5 h-3.5 text-[#2E6F40]" />
                        {app.aiAnalysis.overallConfidence}% AI conf.
                      </span>
                    )}
                    {app.loadComparison?.status === 'CRITICAL_DISCREPANCY' && (
                      <span className="inline-flex items-center gap-1 text-[#A91101] font-bold">
                        <AlertTriangle className="w-3.5 h-3.5" /> Excess Load
                      </span>
                    )}
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onSelectCaseInWorkspace(app.id, targetRole)}
                  >
                    <span>Open Case</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Deep Forest Bottom CTA Band */}
      <section className="rounded-2xl bg-[#162A1B] text-white p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6 border border-[#2B462B]">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#74C365]">
            <Lock className="w-3.5 h-3.5" /> Cryptographically Anchored Governance
          </div>
          <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Need statutory procedures or scheduled timber rules?
          </h3>
          <p className="text-xs sm:text-sm text-white/75">
            Review Padmanabhapuram Sub-Division SOPs, Scheduled vs. Exempt species thresholds, and
            download district compliance reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="accent" size="md" pill onClick={() => onNavigate('GUIDELINES')}>
            <Sparkles className="w-4 h-4" />
            <span>Statutory SOPs &amp; Rules</span>
          </Button>
          <Button variant="timber" size="md" pill onClick={() => onNavigate('ANALYTICS')}>
            <span>View Compliance Reports</span>
          </Button>
        </div>
      </section>
    </div>
  );
}
