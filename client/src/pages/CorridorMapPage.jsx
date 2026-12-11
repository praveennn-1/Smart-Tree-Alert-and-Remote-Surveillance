import React, { useState } from 'react';
import {
  MapPin,
  Truck,
  Radio,
  ShieldAlert,
  CheckCircle2,
  ArrowRight,
  Navigation,
  Zap,
  ShieldCheck,
} from 'lucide-react';
import Button from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';

const CP_COORDS = {
  'CP-01': { x: 115, y: 90, label: 'Kaliyakkavilai (NH-66)' },
  'CP-02': { x: 465, y: 120, label: 'Aralvaimozhi (NH-44)' },
  'CP-03': { x: 185, y: 150, label: 'Kuzhithurai (SH-45)' },
  'CP-04': { x: 240, y: 270, label: 'Colachel Port Gate' },
};

const TALUK_NODES = [
  { name: 'Vilavancode', x: 165, y: 115 },
  { name: 'Padmanabhapuram', x: 275, y: 190 },
  { name: 'Kalkulam', x: 300, y: 245 },
  { name: 'Thovalai', x: 425, y: 165 },
];

export default function CorridorMapPage({
  reference,
  applications,
  alerts,
  busy,
  onAcknowledgeAlert,
  onSimulateAlert,
  onSelectCaseInWorkspace,
}) {
  const [selectedCpId, setSelectedCpId] = useState('ALL');
  const checkPosts = reference?.checkPosts || [];

  const transitCases = applications.filter((a) => a.transitPass || a.checkPostVerification);
  const visibleTransit =
    selectedCpId === 'ALL'
      ? transitCases
      : transitCases.filter(
          (a) =>
            a.transitPass?.checkPostId === selectedCpId ||
            a.checkPostVerification?.checkPostId === selectedCpId
        );

  return (
    <div className="space-y-6 pb-8 animate-page-enter">
      {/* Page Header */}
      <div className="bg-white rounded-2xl border border-[#DCE3DD] p-6 flex flex-wrap items-center justify-between gap-4 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#4A5D23]">
            Geo-Surveillance Network · Kanniyakumari District
          </div>
          <h1 className="text-2xl font-extrabold text-[#111E15] tracking-tight">
            Timber Transit Corridors &amp; Check-Post Telemetry
          </h1>
          <p className="text-xs text-[#4F6258]">
            Monitor NH-66, NH-44, SH-45, and Colachel Port check-posts alongside live acoustic &amp;
            ANPR edge-sensor alerts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="dangerSoft"
            size="sm"
            disabled={busy}
            onClick={() => onSimulateAlert(applications[0]?.id || null)}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Simulate Edge Sensor Alert</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() =>
              onSelectCaseInWorkspace(transitCases[0]?.id || applications[0]?.id, 'CHECKPOST')
            }
          >
            <span>Open Check-Post Console</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Interactive Corridor Map + Check-Post Selector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-[#162A1B] text-white rounded-2xl border border-[#2B462B] p-5 space-y-4 shadow-[0_8px_24px_rgba(17,30,21,0.14)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Navigation className="w-4 h-4 text-[#74C365]" />
              <span className="text-xs font-bold uppercase tracking-wider">
                Live District Corridor Vector Map
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-white/75">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4A5D23]" /> Check-Post
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#A91101]" /> Flagged Load
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#0E1C12] border border-white/12 p-3 overflow-hidden">
            <svg viewBox="0 0 560 320" className="w-full h-auto">
              <defs>
                <pattern id="mapGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path
                    d="M 40 0 L 0 0 0 40"
                    fill="none"
                    stroke="rgba(255,255,255,0.05)"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>
              <rect width="560" height="320" fill="url(#mapGrid)" />

              {/* District coastline / Western Ghats contour */}
              <path
                d="M55 75 Q180 35 330 60 T515 110 L495 245 Q360 285 235 295 Q130 270 70 190 Z"
                fill="rgba(46, 111, 64, 0.22)"
                stroke="rgba(116, 195, 101, 0.35)"
                strokeWidth="1.5"
              />

              {/* Highway Corridors */}
              <path
                d="M115 90 L185 150 L275 190 L425 165 L465 120"
                fill="none"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />
              <path
                d="M275 190 L300 245 L240 270"
                fill="none"
                stroke="rgba(255,255,255,0.24)"
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />

              {/* Highway Labels */}
              <text x="128" y="135" fill="rgba(255,255,255,0.5)" fontSize="9" fontFamily="monospace">
                NH-66
              </text>
              <text x="385" y="138" fill="rgba(255,255,255,0.5)" fontSize="9" fontFamily="monospace">
                NH-44
              </text>
              <text x="275" y="268" fill="rgba(255,255,255,0.5)" fontSize="9" fontFamily="monospace">
                Port Rd
              </text>

              {/* Taluk Headquarters */}
              {TALUK_NODES.map((t) => (
                <g key={t.name}>
                  <circle cx={t.x} cy={t.y} r="4.5" fill="#FFFFFF" opacity="0.7" />
                  <text
                    x={t.x + 8}
                    y={t.y + 3}
                    fill="rgba(255,255,255,0.75)"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {t.name}
                  </text>
                </g>
              ))}

              {/* Check-Post Nodes (crisp matte vector rings, no glow) */}
              {checkPosts.map((cp) => {
                const pos = CP_COORDS[cp.id] || { x: 250, y: 160 };
                const active = selectedCpId === cp.id;
                const hasFlagged = applications.some(
                  (a) =>
                    a.status === 'FLAGGED_AT_CHECKPOST' &&
                    (a.transitPass?.checkPostId === cp.id ||
                      a.checkPostVerification?.checkPostId === cp.id)
                );
                return (
                  <g
                    key={cp.id}
                    onClick={() => setSelectedCpId(active ? 'ALL' : cp.id)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={active ? 15 : 12}
                      fill="none"
                      stroke={hasFlagged ? '#FECACA' : '#74C365'}
                      strokeWidth={active ? '2' : '1'}
                      opacity={active ? '0.9' : '0.45'}
                    />
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r="7"
                      fill={hasFlagged ? '#A91101' : '#4A5D23'}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    <text
                      x={pos.x}
                      y={pos.y - 16}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="9.5"
                      fontWeight="700"
                      fontFamily="monospace"
                    >
                      {cp.id}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/75">
            <span>Click any Check-Post node (CP-01 – CP-04) to filter active transit vehicles.</span>
            {selectedCpId !== 'ALL' && (
              <Button variant="darkOutline" size="xs" pill onClick={() => setSelectedCpId('ALL')}>
                Show All Gates
              </Button>
            )}
          </div>
        </div>

        {/* Check-Post Cards List */}
        <div className="lg:col-span-5 space-y-3">
          {checkPosts.map((cp, idx) => {
            const isSelected = selectedCpId === cp.id;
            const gateVehicles = applications.filter(
              (a) =>
                a.transitPass?.checkPostId === cp.id ||
                a.checkPostVerification?.checkPostId === cp.id
            );
            const flaggedHere = gateVehicles.some((a) => a.status === 'FLAGGED_AT_CHECKPOST');
            return (
              <button
                key={cp.id}
                type="button"
                onClick={() => setSelectedCpId(isSelected ? 'ALL' : cp.id)}
                className={`w-full text-left card-interactive animate-stagger stagger-${idx + 1} rounded-2xl border p-4 cursor-pointer ${
                  isSelected
                    ? 'bg-[#162A1B] text-white border-[#162A1B]'
                    : 'bg-white text-[#111E15] border-[#DCE3DD]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-md ${
                          isSelected
                            ? 'bg-[#4A5D23] text-white'
                            : 'bg-[#EFF2ED] text-[#162A1B]'
                        }`}
                      >
                        {cp.id}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          isSelected ? 'text-white/75' : 'text-[#4F6258]'
                        }`}
                      >
                        {cp.highway}
                      </span>
                    </div>
                    <div className="text-sm font-bold">{cp.name}</div>
                    <div
                      className={`text-xs flex flex-wrap items-center gap-3 ${
                        isSelected ? 'text-white/70' : 'text-[#4F6258]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                        <MapPin className="w-3 h-3" /> {cp.gps}
                      </span>
                      <span>Officer: {cp.officer}</span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    {flaggedHere ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#A91101] text-white text-[10px] font-bold">
                        <ShieldAlert className="w-3 h-3" /> Alert
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isSelected
                            ? 'bg-white/15 text-[#B7E4AE]'
                            : 'bg-[#E8F7DF] text-[#15803D]'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" /> Online
                      </span>
                    )}
                    <div
                      className={`text-[11px] mt-1.5 font-mono tabular-nums ${
                        isSelected ? 'text-white/75' : 'text-[#4F6258]'
                      }`}
                    >
                      {gateVehicles.length} logged load(s)
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Split: Active Transit Vehicles & Edge Acoustic/ANPR Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#DCE3DD] p-5 space-y-4 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="flex items-center justify-between border-b border-[#DCE3DD] pb-3">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#2E6F40]" />
              <h2 className="text-sm font-bold text-[#111E15]">
                Tracked Timber Consignments ({visibleTransit.length})
              </h2>
            </div>
            <span className="text-[11px] font-mono text-[#4F6258]">
              Filter: {selectedCpId}
            </span>
          </div>

          <div className="space-y-3">
            {visibleTransit.map((app) => (
              <div
                key={app.id}
                className="rounded-xl border border-[#DCE3DD] bg-[#F7F8F5] p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-[#162A1B]">
                      {app.transitPass?.passId || app.id}
                    </span>
                    <StatusBadge status={app.status} />
                  </div>
                  <div className="text-xs font-bold text-[#111E15]">
                    {app.loadDetails?.vehicleReg} · {app.applicantName}
                  </div>
                  <div className="text-[11px] text-[#4F6258]">
                    {app.transitPass?.checkPostName} · {app.loadDetails?.logCount} logs (
                    {app.loadDetails?.volumeCuFt} cu.ft)
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onSelectCaseInWorkspace(app.id, 'CHECKPOST')}
                >
                  <span>Inspect Load</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
            {visibleTransit.length === 0 && (
              <div className="py-8 text-center text-xs text-[#4F6258]">
                No transit loads currently routed through {selectedCpId}.
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#DCE3DD] p-5 space-y-4 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="flex items-center justify-between border-b border-[#DCE3DD] pb-3">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#A91101]" />
              <h2 className="text-sm font-bold text-[#111E15]">
                Acoustic &amp; ANPR Edge Sensor Stream ({alerts.length})
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-[#4F6258]">
              {alerts.filter((a) => !a.acknowledged).length} open
            </span>
          </div>

          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
            {alerts.map((al) => (
              <div
                key={al.id}
                className={`rounded-xl border p-3.5 flex flex-wrap items-start justify-between gap-3 ${
                  !al.acknowledged && al.severity === 'CRITICAL'
                    ? 'bg-[#FEF2F2] border-[#FECACA]'
                    : 'bg-[#F7F8F5] border-[#DCE3DD]'
                }`}
              >
                <div className="space-y-1 flex-1 min-w-[200px]">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        al.severity === 'CRITICAL'
                          ? 'bg-[#A91101] text-white'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {al.severity}
                    </span>
                    <span className="text-xs font-bold text-[#111E15]">{al.title}</span>
                  </div>
                  <p className="text-xs text-[#4F6258]">{al.message}</p>
                  <div className="text-[10px] font-mono text-[#4F6258]">
                    {al.source} · {al.zone}
                  </div>
                </div>
                {al.acknowledged ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E8F7DF] text-[#15803D] text-[11px] font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" /> Dispatched
                  </span>
                ) : (
                  <Button
                    variant="primary"
                    size="xs"
                    disabled={busy}
                    onClick={() => onAcknowledgeAlert(al.id)}
                  >
                    Dispatch
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
