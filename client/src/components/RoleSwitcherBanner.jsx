import React, { useState } from 'react';
import {
  UserCheck,
  ShieldCheck,
  Truck,
  Activity,
  RotateCcw,
  Bell,
  ArrowUpRight,
  Leaf,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';

export const ROLES = [
  {
    id: 'APPLICANT',
    label: 'Applicant',
    fullLabel: 'Applicant Portal',
    icon: UserCheck,
  },
  {
    id: 'OFFICIALS',
    label: 'Officials',
    fullLabel: 'Field & Revenue Officials',
    icon: ShieldCheck,
  },
  {
    id: 'CHECKPOST',
    label: 'Check-Post',
    fullLabel: 'Check-Post & Transit',
    icon: Truck,
  },
  {
    id: 'ADMIN',
    label: 'Surveillance & AI',
    fullLabel: 'Smart Tree Alert & AI Control Room',
    icon: Activity,
  },
];

export const OFFICIAL_PERSONAS = [
  { id: 'VAO', label: 'VAO · Field Verification', defaultName: 'R. Muthukumar (VAO, Thuckalay)' },
  { id: 'Tahsildar', label: 'Tahsildar · Taluk Review', defaultName: 'Tmt. P. Kavitha (Tahsildar, Kalkulam)' },
  { id: 'Forest Officer', label: 'Forest Officer · Scheduled NOC', defaultName: 'Thiru. N. Aravind, IFS (Range Officer)' },
  { id: 'Sub-Collector', label: 'Sub-Collector · Final Authority', defaultName: 'Dr. R. Subramanian, IAS (Sub-Collector)' },
];

function SunHillsMark() {
  return (
    <svg viewBox="0 0 36 36" className="w-7 h-7 text-[#F4EFE4] shrink-0" fill="none">
      <circle cx="18" cy="11" r="4.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M18 3v2M11 6l1.4 1.4M25 6l-1.4 1.4M8 12h2M26 12h2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M5 24c4.5-4.5 9.5-5.5 13-2.5 4-3 8.5-2.5 13 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7 28.5c5-3 17-3 22 0" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.75" />
    </svg>
  );
}

function HeroLandscapeBackdrop() {
  return (
    <svg
      viewBox="0 0 1440 420"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="sunGlow" cx="18%" cy="18%" r="75%">
          <stop offset="0%" stopColor="#F5E8C3" />
          <stop offset="32%" stopColor="#C8C49B" />
          <stop offset="70%" stopColor="#6D7A54" />
          <stop offset="100%" stopColor="#2B3723" />
        </radialGradient>
        <linearGradient id="hillFar" x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stopColor="#9FA57F" />
          <stop offset="55%" stopColor="#69754D" />
          <stop offset="100%" stopColor="#3F4D30" />
        </linearGradient>
        <linearGradient id="hillMid" x1="0" y1="0" x2="1" y2="0.5">
          <stop offset="0%" stopColor="#C8BA89" />
          <stop offset="45%" stopColor="#7C8A56" />
          <stop offset="100%" stopColor="#3B492A" />
        </linearGradient>
        <linearGradient id="hillNear" x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#5D6E3D" />
          <stop offset="55%" stopColor="#42512B" />
          <stop offset="100%" stopColor="#1F2918" />
        </linearGradient>
      </defs>

      {/* Golden-hour atmospheric sky */}
      <rect width="1440" height="420" fill="url(#sunGlow)" />

      {/* Distant misty Western Ghats ridge */}
      <path
        d="M0 130 Q180 95 360 120 T760 88 T1150 112 T1440 82 L1440 420 L0 420 Z"
        fill="url(#hillFar)"
        opacity="0.82"
      />

      {/* Mid sunlit rolling slopes */}
      <path
        d="M0 175 Q240 125 520 178 T1040 155 T1440 190 L1440 420 L0 420 Z"
        fill="url(#hillMid)"
      />

      {/* Warm golden light band across valley */}
      <path
        d="M0 245 Q310 195 620 255 T1180 230 T1440 250 L1440 420 L0 420 Z"
        fill="#BDAE79"
        opacity="0.48"
      />

      {/* Foreground lush terraced canopy hills */}
      <path
        d="M0 275 Q340 235 690 295 T1440 268 L1440 420 L0 420 Z"
        fill="url(#hillNear)"
      />

      {/* Subtle terraced plantation rows */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path
          key={i}
          d={`M0 ${298 + i * 20} Q360 ${265 + i * 19} 720 ${316 + i * 18} T1440 ${292 + i * 19}`}
          fill="none"
          stroke="#8FA061"
          strokeWidth="2.5"
          opacity={0.22 + i * 0.04}
        />
      ))}

      {/* Heritage Terracotta-Roofed Forest Outpost on right ridge (Casa Monteverde motif) */}
      <g transform="translate(935, 198)">
        <rect x="0" y="18" width="76" height="32" fill="#D2BFA0" />
        <rect x="52" y="8" width="32" height="42" fill="#C4AE8B" />
        <polygon points="-6,18 38,2 82,18" fill="#6F422B" />
        <polygon points="48,8 68,-3 88,8" fill="#5D3521" />
        {[10, 24, 38, 60, 72].map((wx) => (
          <rect key={wx} x={wx} y="26" width="5" height="9" rx="1" fill="#2A3623" opacity="0.8" />
        ))}
      </g>

      {/* Tall dark cypress / teak silhouettes framing the outpost & distant ridge */}
      {[
        { x: 640, y: 120, h: 72, w: 9 },
        { x: 660, y: 132, h: 58, w: 8 },
        { x: 878, y: 158, h: 92, w: 12 },
        { x: 902, y: 170, h: 82, w: 10 },
        { x: 1045, y: 162, h: 88, w: 12 },
        { x: 1072, y: 150, h: 98, w: 13 },
        { x: 1125, y: 166, h: 80, w: 11 },
        { x: 1220, y: 155, h: 95, w: 13 },
      ].map((t, idx) => (
        <path
          key={idx}
          d={`M${t.x} ${t.y} C${t.x - t.w} ${t.y + t.h * 0.45}, ${t.x - t.w * 0.8} ${t.y + t.h}, ${t.x} ${t.y + t.h} C${t.x + t.w * 0.8} ${t.y + t.h}, ${t.x + t.w} ${t.y + t.h * 0.45}, ${t.x} ${t.y} Z`}
          fill="#1E281B"
          opacity="0.92"
        />
      ))}
    </svg>
  );
}

export default function RoleSwitcherBanner({
  activeRole,
  onRoleChange,
  officialPersona,
  onOfficialPersonaChange,
  onResetDemo,
  alertCount,
  isResetting,
}) {
  const [heroExpanded, setHeroExpanded] = useState(true);

  return (
    <>
      {/* Sticky Minimal Translucent Command Navigation */}
      <header className="no-print sticky top-0 z-40 bg-[#1E281B]/92 backdrop-blur-md text-[#F4EFE4] border-b border-[#D9C598]/25 shadow-sm">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Brand Logo */}
          <div className="flex items-center gap-2.5">
            <SunHillsMark />
            <div>
              <div className="text-xs font-bold tracking-[0.18em] uppercase text-[#F4EFE4] leading-tight">
                Smart Tree Alert
              </div>
              <div className="text-[10px] tracking-[0.14em] uppercase text-[#D9C598] leading-tight">
                Remote Surveillance · Kanniyakumari
              </div>
            </div>
          </div>

          {/* Minimal Editorial Role Switcher Links */}
          <nav
            aria-label="Live Demo Role Switcher"
            className="flex items-center gap-1 sm:gap-2 overflow-x-auto max-w-full"
          >
            {ROLES.map((role) => {
              const Icon = role.icon;
              const active = activeRole === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => onRoleChange(role.id)}
                  title={role.fullLabel}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] tracking-[0.1em] uppercase whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-[#F4EFE4] text-[#6F422B] font-bold shadow-xs'
                      : 'text-[#F4EFE4]/85 hover:text-white hover:bg-white/10 font-medium'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{role.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Utilities */}
          <div className="flex items-center gap-2">
            {activeRole === 'OFFICIALS' && (
              <div className="flex items-center gap-1.5 bg-[#2A3623] border border-[#D9C598]/35 rounded-lg px-2.5 py-1">
                <span className="text-[10px] uppercase tracking-wider text-[#D9C598] font-semibold">
                  Tier:
                </span>
                <select
                  value={officialPersona}
                  onChange={(e) => onOfficialPersonaChange(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-[#F4EFE4] focus:outline-none cursor-pointer"
                >
                  {OFFICIAL_PERSONAS.map((p) => (
                    <option key={p.id} value={p.id} className="bg-[#1E281B] text-[#F4EFE4]">
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {alertCount > 0 && (
              <button
                type="button"
                onClick={() => onRoleChange('ADMIN')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#6F422B] hover:bg-[#5A3421] text-[#F4EFE4] text-xs font-semibold transition cursor-pointer border border-[#D9C598]/35"
                title="View unacknowledged IoT & AI alerts"
              >
                <Bell className="w-3.5 h-3.5 animate-pulse" />
                <span className="tabular-nums">{alertCount}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onResetDemo}
              disabled={isResetting}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#F4EFE4] text-[11px] tracking-wider uppercase font-medium border border-[#F4EFE4]/20 transition cursor-pointer disabled:opacity-50"
              title="Reset seeded Kanniyakumari demo data"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Reset</span>
            </button>

            <button
              type="button"
              onClick={() => setHeroExpanded((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#D9C598] text-[10px] tracking-wider uppercase font-semibold border border-[#F4EFE4]/15 transition cursor-pointer"
              title={heroExpanded ? 'Compact header' : 'Show scenic hero banner'}
            >
              {heroExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Casa Monteverde-Inspired Atmospheric Golden-Hour Hero Section */}
      {heroExpanded && (
        <section className="no-print relative overflow-hidden border-b border-[#D4CBB6] text-[#F4EFE4]">
          <HeroLandscapeBackdrop />
          {/* Editorial Contrast Scrim */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#1E281B]/72 via-[#1E281B]/30 to-[#1E281B]/55 pointer-events-none" />

          <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col justify-between min-h-[240px] sm:min-h-[270px]">
            {/* Editorial Headline Block */}
            <div className="max-w-3xl space-y-2">
              <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#EFE6D1] font-medium">
                Rooted in Kanniyakumari. Guarded in real time.
              </div>
              <h1 className="text-[#F4EFE4] leading-[0.95] tracking-tight">
                <span className="block text-xl sm:text-2xl font-medium opacity-95 mb-1">
                  Smart Tree Alert &amp;
                </span>
                <span className="font-display block text-4xl sm:text-6xl font-extrabold">
                  Remote Surveillance
                </span>
              </h1>
              <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-[#EFE6D1]/90 pt-1">
                Pilot: Padmanabhapuram Sub-Collector&apos;s Office
              </p>
            </div>

            {/* Bottom Split Editorial Corner (Casa Monteverde signature layout) */}
            <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
              <div className="flex items-start gap-2.5 text-xs text-[#F4EFE4]/95">
                <Leaf className="w-4 h-4 text-[#D9C598] shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium leading-snug">
                    From acoustic canopy sensors,
                    <br />
                    to verified cutting permits.
                  </div>
                  <div className="text-[9px] uppercase tracking-[0.18em] text-[#D9C598] mt-1">
                    Tamil Nadu Revenue &amp; Forest Governance
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-col gap-2 min-w-[210px]">
                <button
                  type="button"
                  onClick={() => onRoleChange('ADMIN')}
                  className="inline-flex items-center justify-between gap-3 px-4 py-2.5 bg-[#FBF9F4] hover:bg-white text-[#6F422B] text-[11px] font-bold tracking-[0.14em] uppercase shadow-sm transition cursor-pointer rounded-sm"
                >
                  <span>Live Surveillance Feed</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onRoleChange('OFFICIALS')}
                  className="inline-flex items-center justify-between gap-3 px-4 py-2.5 bg-[#1E281B]/45 hover:bg-[#1E281B]/70 text-[#F4EFE4] border border-[#F4EFE4]/45 text-[11px] font-semibold tracking-[0.14em] uppercase backdrop-blur-xs transition cursor-pointer rounded-sm"
                >
                  <span>Official Permit Desk</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
