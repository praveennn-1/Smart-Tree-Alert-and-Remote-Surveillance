import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BellRing,
  Map as MapIcon,
  FileCheck2,
  PlusCircle,
  Settings,
  Volume2,
  VolumeX,
  LogOut,
  Wifi,
  WifiOff,
} from 'lucide-react';
import Button from './ui/Button';
import TreeHandsLogo from './ui/TreeHandsLogo';

export function getNavPagesForRole(role) {
  const canSeeAlerts = role && role !== 'APPLICANT';
  const canCreateDraft = role === 'APPLICANT' || role === 'LANDOWNER';
  const isOfficial = [
    'ADMIN',
    'SUB_COLLECTOR',
    'DISTRICT_COLLECTOR',
    'TAHSILDAR',
    'VAO',
    'DFO',
    'DFO_OFFICE_CLERK',
    'FRO',
    'FORESTER',
    'COMMITTEE_SECRETARY',
    'COMMITTEE_MEMBER',
  ].includes(role);

  const items = [
    { id: 'DASHBOARD', path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'APPLICATIONS', path: '/applications', label: 'Permit Files', icon: FileCheck2 },
  ];
  if (canCreateDraft) {
    items.push({ id: 'NEW_APP', path: '/applications/new', label: 'Apply Draft', icon: PlusCircle });
  }
  if (canSeeAlerts) {
    items.push({ id: 'ALERTS', path: '/alerts', label: 'Sensor Alerts', icon: BellRing });
  }
  items.push({ id: 'MAP', path: '/map', label: 'Live Map', icon: MapIcon });
  if (isOfficial || role === 'LANDOWNER') {
    items.push({
      id: 'ADMIN',
      path: '/admin',
      label: role === 'ADMIN' ? 'Master Admin' : role === 'LANDOWNER' ? 'Devices' : 'Audit & Devices',
      icon: Settings,
    });
  }
  return items;
}

export default function Navbar({
  user,
  openAlertCount,
  alarmEnabled,
  onToggleAlarm,
  socketConnected,
  onLogout,
}) {
  const pages = getNavPagesForRole(user?.role);

  return (
    <header className="no-print sticky top-0 z-40">
      <div className="bg-[#162A1B] text-white border-b border-white/10 shadow-[0_2px_10px_rgba(17,30,21,0.16)] pt-[env(safe-area-inset-top,0px)]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <NavLink to="/dashboard" className="flex items-center gap-2.5 text-left min-w-0">
            <div className="w-10 h-10 rounded-xl bg-black border border-white/20 flex items-center justify-center shrink-0">
              <TreeHandsLogo
                className="w-7 h-7"
                trunkColor="#F2E4D8"
                leafColor="#B7E4AE"
                accentLeafColor="#74C365"
              />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold tracking-tight text-white leading-tight flex items-center gap-2">
                <span>ARBOR-KK</span>
                <span className="hidden sm:inline-block font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-[#74C365]">
                  KKH-42 · Fine-Tuners
                </span>
              </div>
              <div className="text-[10px] sm:text-[11px] text-white/70 leading-tight truncate">
                {user?.name} · {user?.role}
              </div>
            </div>
          </NavLink>

          {/* Desktop Navigation */}
          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-1">
            {pages.map((p) => {
              const Icon = p.icon;
              return (
                <NavLink
                  key={p.id}
                  to={p.path}
                  end={p.path === '/applications'}
                  className={({ isActive }) =>
                    `btn-tactile inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                      isActive
                        ? 'bg-[#4A5D23] text-white font-bold'
                        : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{p.label}</span>
                  {p.id === 'ALERTS' && openAlertCount > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[#A91101] text-white text-[10px] font-bold tabular-nums">
                      {openAlertCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span
              title={socketConnected ? 'Live Socket.IO connected' : 'Socket disconnected'}
              className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold border ${
                socketConnected
                  ? 'bg-white/10 text-[#B7E4AE] border-[#74C365]/30'
                  : 'bg-[#A91101]/20 text-[#FECACA] border-[#A91101]/40'
              }`}
            >
              {socketConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              <span>{socketConnected ? 'LIVE' : 'OFF'}</span>
            </span>

            {user?.role !== 'APPLICANT' && (
              <Button
                variant={alarmEnabled ? 'accent' : 'darkOutline'}
                size="sm"
                pill
                onClick={onToggleAlarm}
                title={alarmEnabled ? 'Mute alarm chimes' : 'Enable live alarm chimes'}
              >
                {alarmEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span className="hidden md:inline">{alarmEnabled ? 'Alarm On' : 'Muted'}</span>
              </Button>
            )}

            <Button variant="darkOutline" size="sm" pill onClick={onLogout} title="Switch account / Sign out">
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Switch Role</span>
            </Button>
          </div>
        </div>

        {/* Mobile Scroll Strip */}
        <nav
          aria-label="Mobile Navigation"
          className="lg:hidden border-t border-white/10 bg-[#122317] px-3 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        >
          {pages.map((p) => {
            const Icon = p.icon;
            return (
              <NavLink
                key={p.id}
                to={p.path}
                end={p.path === '/applications'}
                className={({ isActive }) =>
                  `btn-tactile inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 ${
                    isActive ? 'bg-[#4A5D23] text-white font-bold' : 'text-white/80 bg-white/5'
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{p.label}</span>
                {p.id === 'ALERTS' && openAlertCount > 0 && (
                  <span className="px-1.5 rounded-full bg-[#A91101] text-white text-[10px] font-bold tabular-nums">
                    {openAlertCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
