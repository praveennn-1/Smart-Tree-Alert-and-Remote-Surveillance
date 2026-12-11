import React from 'react';
import {
  UserCheck,
  ShieldCheck,
  Truck,
  Activity,
  RotateCcw,
  Bell,
  LayoutGrid,
  Map,
  BarChart3,
  BookOpen,
  Layers,
} from 'lucide-react';
import Button from './ui/Button';
import TreeHandsLogo from './ui/TreeHandsLogo';

export const PAGES = [
  { id: 'OVERVIEW', label: 'Overview', icon: LayoutGrid },
  { id: 'WORKSPACE', label: 'Operations', icon: Layers },
  { id: 'CORRIDOR', label: 'Corridor Map', icon: Map },
  { id: 'ANALYTICS', label: 'Analytics', icon: BarChart3 },
  { id: 'GUIDELINES', label: 'Guidelines', icon: BookOpen },
];

export const ROLES = [
  {
    id: 'APPLICANT',
    label: 'Applicant Portal',
    shortLabel: 'Applicant',
    icon: UserCheck,
  },
  {
    id: 'OFFICIALS',
    label: 'Field & Revenue Officials',
    shortLabel: 'Officials',
    icon: ShieldCheck,
  },
  {
    id: 'CHECKPOST',
    label: 'Check-Post & Transit',
    shortLabel: 'Check-Post',
    icon: Truck,
  },
  {
    id: 'ADMIN',
    label: 'Surveillance & AI Room',
    shortLabel: 'Surveillance & AI',
    icon: Activity,
  },
];

export const OFFICIAL_PERSONAS = [
  { id: 'VAO', label: 'VAO · Field Verification', defaultName: 'R. Muthukumar (VAO, Thuckalay)' },
  { id: 'Tahsildar', label: 'Tahsildar · Taluk Review', defaultName: 'Tmt. P. Kavitha (Tahsildar, Kalkulam)' },
  { id: 'Forest Officer', label: 'Forest Officer · Scheduled NOC', defaultName: 'Thiru. N. Aravind, IFS (Range Officer)' },
  { id: 'Sub-Collector', label: 'Sub-Collector · Final Authority', defaultName: 'Dr. R. Subramanian, IAS (Sub-Collector)' },
];

function CanopyBrandMark() {
  return (
    <div className="w-10 h-10 rounded-xl bg-black flex items-center justify-center shrink-0 border border-white/20">
      <TreeHandsLogo
        className="w-7 h-7"
        trunkColor="#F2E4D8"
        leafColor="#B7E4AE"
        accentLeafColor="#74C365"
      />
    </div>
  );
}

export default function RoleSwitcherBanner({
  activePage,
  onPageChange,
  activeRole,
  onRoleChange,
  officialPersona,
  onOfficialPersonaChange,
  onResetDemo,
  alertCount,
  isResetting,
}) {
  return (
    <header className="no-print sticky top-0 z-40">
      {/* Primary Deep Evergreen Top Navbar (Matte, Zero Glow) */}
      <div className="bg-[#162A1B] text-white border-b border-white/10 shadow-[0_2px_10px_rgba(17,30,21,0.16)] pt-[env(safe-area-inset-top,0px)]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => onPageChange('OVERVIEW')}
            className="flex items-center gap-2.5 sm:gap-3 text-left cursor-pointer group min-w-0"
          >
            <CanopyBrandMark />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold tracking-tight text-white leading-tight flex items-center gap-2 truncate">
                <span className="truncate">Smart Tree Alert</span>
                <span className="hidden sm:inline-block font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-[#74C365] font-semibold shrink-0">
                  KKH-42
                </span>
              </div>
              <div className="text-[10px] sm:text-[11px] text-white/65 leading-tight truncate">
                Padmanabhapuram · Kanniyakumari
              </div>
            </div>
          </button>

          {/* Desktop Top-Level Page Navigation */}
          <nav
            aria-label="Primary Page Navigation"
            className="hidden lg:flex items-center gap-1 py-1"
          >
            {PAGES.map((page) => {
              const Icon = page.icon;
              const active = activePage === page.id;
              return (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => onPageChange(page.id)}
                  className={`btn-tactile inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#4A5D23] text-white font-bold'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{page.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Global Utilities */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {alertCount > 0 && (
              <Button
                variant="danger"
                size="sm"
                pill
                onClick={() => {
                  onPageChange('WORKSPACE');
                  onRoleChange('ADMIN');
                }}
                title="View unacknowledged IoT & AI alerts"
              >
                <Bell className="w-3.5 h-3.5" />
                <span className="tabular-nums font-bold">{alertCount}</span>
              </Button>
            )}

            <Button
              variant="darkOutline"
              size="sm"
              pill
              onClick={onResetDemo}
              disabled={isResetting}
              title="Reset seeded Kanniyakumari demo data"
              aria-label="Reset demo data"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">Reset Demo</span>
            </Button>
          </div>
        </div>

        {/* Mobile & Tablet Horizontal Page Strip */}
        <nav
          aria-label="Mobile Page Navigation"
          className="lg:hidden border-t border-white/10 bg-[#122317] px-3 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        >
          {PAGES.map((page) => {
            const Icon = page.icon;
            const active = activePage === page.id;
            return (
              <button
                key={page.id}
                type="button"
                onClick={() => onPageChange(page.id)}
                className={`btn-tactile inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#4A5D23] text-white font-bold'
                    : 'text-white/80 hover:text-white bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{page.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Contextual Role Sub-Bar (Visible in Operations Workspace) */}
      {activePage === 'WORKSPACE' && (
        <div className="bg-white/95 backdrop-blur-md border-b border-[#DCE3DD] shadow-[0_1px_2px_rgba(17,30,21,0.04)]">
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#4F6258] mr-1 hidden sm:inline shrink-0">
                Role Desk:
              </span>
              {ROLES.map((role) => {
                const Icon = role.icon;
                const active = activeRole === role.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => onRoleChange(role.id)}
                    title={role.label}
                    className={`btn-tactile inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border ${
                      active
                        ? 'bg-[#162A1B] text-white border-[#162A1B]'
                        : 'bg-[#F7F8F5] text-[#4F6258] border-[#DCE3DD] hover:text-[#111E15] hover:bg-[#EFF2ED]'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#74C365]' : ''}`} />
                    <span>{role.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {activeRole === 'OFFICIALS' && (
              <div className="flex items-center gap-2 bg-[#F7F8F5] border border-[#DCE3DD] rounded-[10px] px-3 py-1.5 lg:py-1 w-full lg:w-auto">
                <span className="text-[10px] uppercase tracking-wider text-[#4F6258] font-bold shrink-0">
                  Signing Tier:
                </span>
                <select
                  value={officialPersona}
                  onChange={(e) => onOfficialPersonaChange(e.target.value)}
                  className="bg-transparent text-xs font-bold text-[#111E15] focus:outline-none cursor-pointer min-w-0 flex-1"
                >
                  {OFFICIAL_PERSONAS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
