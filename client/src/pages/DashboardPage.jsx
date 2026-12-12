import React from 'react';
import { Link } from 'react-router-dom';
import {
  FileCheck2,
  BellRing,
  Cpu,
  Sprout,
  Clock,
  ArrowRight,
  MapPin,
  ShieldAlert,
} from 'lucide-react';
import { formatIst } from '../api';
import Button from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';

export default function DashboardPage({
  user,
  summary,
  applications = [],
  alerts = [],
  notifications = [],
  onSelectAlert,
}) {
  const newestAlerts = alerts.slice(0, 6);
  const topFiles = applications.slice(0, 6);
  const canSeeAlerts = user?.role !== 'APPLICANT';

  return (
    <div className="space-y-6 pb-8 animate-page-enter">
      {/* Mandatory Safety & Authority Advisory Notice */}
      <div className="rounded-xl bg-[#FEF3C7]/80 border border-[#F59E0B]/35 px-4 py-3 flex items-start sm:items-center gap-2.5 text-xs text-[#78350F] font-semibold">
        <ShieldAlert className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5 sm:mt-0" />
        <span>
          The system supports officials. The competent authority decides. · Signed in as{' '}
          <strong>{user?.name}</strong> ({user?.role}).
        </span>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white rounded-2xl border border-[#DCE3DD] p-4 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4F6258]">
            <span>Permit Files</span>
            <FileCheck2 className="w-4 h-4 text-[#2E6F40]" />
          </div>
          <div className="text-2xl font-extrabold text-[#162A1B] mt-1.5 tabular-nums">
            {summary?.permits?.approved ?? applications.filter((a) => a.state === 'APPROVED').length}{' '}
            <span className="text-xs font-medium text-[#4F6258]">
              / {summary?.permits?.total ?? applications.length} total
            </span>
          </div>
          <div className="text-[11px] text-[#4F6258] mt-1 tabular-nums">
            {summary?.permits?.pending ?? 0} in workflow · {summary?.permits?.rejected ?? 0} rejected
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE3DD] p-4 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4F6258]">
            <span>Workflow SLA</span>
            <Clock className="w-4 h-4 text-[#4A5D23]" />
          </div>
          <div className="text-2xl font-extrabold text-[#111E15] mt-1.5 tabular-nums">
            {summary?.sla?.breached ?? 0}{' '}
            <span className="text-xs font-medium text-[#A91101]">breached</span>
          </div>
          <div className="text-[11px] text-[#4F6258] mt-1 tabular-nums">
            {summary?.sla?.warning ?? 0} warn · {summary?.sla?.paused ?? 0} paused (sample, verify with office)
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE3DD] p-4 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4F6258]">
            <span>Open Sensor Alerts</span>
            <BellRing className="w-4 h-4 text-[#A91101]" />
          </div>
          <div className="text-2xl font-extrabold text-[#A91101] mt-1.5 tabular-nums">
            {canSeeAlerts ? summary?.alerts?.open ?? 0 : '—'}
          </div>
          <div className="text-[11px] text-[#4F6258] mt-1 tabular-nums">
            {canSeeAlerts
              ? `${summary?.alerts?.high ?? 0} HIGH · ${summary?.alerts?.avgResponseMinutes ?? 0}m avg resp`
              : 'Restricted to officials & landowners'}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE3DD] p-4 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4F6258]">
            <span>Sensors &amp; Mismatch</span>
            <Cpu className="w-4 h-4 text-[#2E6F40]" />
          </div>
          <div className="text-2xl font-extrabold text-[#111E15] mt-1.5 tabular-nums">
            {summary?.devices?.online ?? 0}
            <span className="text-xs font-medium text-[#4F6258]">
              /{summary?.devices?.total ?? 0} online
            </span>
          </div>
          <div className="text-[11px] text-[#7E4528] font-semibold mt-1 tabular-nums">
            {summary?.mismatches ?? 0} unordered felling flag(s)
          </div>
        </div>

        <div className="bg-[#162A1B] text-white rounded-2xl border border-[#2B462B] p-4 shadow-[0_4px_12px_rgba(17,30,21,0.12)]">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#74C365]">
            <span>Replant Survival</span>
            <Sprout className="w-4 h-4 text-[#74C365]" />
          </div>
          <div className="text-2xl font-extrabold mt-1.5 tabular-nums">
            {summary?.replantingSurvivalPct ?? 100}%
          </div>
          <div className="text-[11px] text-white/70 mt-1">3 / 6 / 12 month verified</div>
        </div>
      </div>

      {/* Role Permit Queue + Live Feed Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(17,30,21,0.05)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DCE3DD] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#111E15]">My KKH-42 Role Files Queue</h2>
              <p className="text-[11px] text-[#4F6258]">
                Dual-channel Revenue &amp; Forest scrutiny files visible to {user?.role}.
              </p>
            </div>
            <div className="flex gap-2">
              <Link to="/map">
                <Button variant="secondary" size="sm">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Map</span>
                </Button>
              </Link>
              <Link to="/applications">
                <Button variant="primary" size="sm">
                  <span>All Files</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </div>
          </div>

          <div className="divide-y divide-[#DCE3DD]">
            {topFiles.map((app) => (
              <div key={app._id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold text-[#162A1B]">
                      {app.acknowledgmentNumber || `DRAFT-${String(app._id).slice(-5)}`}
                    </span>
                    <StatusBadge status={app.routeType} />
                    <StatusBadge status={app.state} />
                    <StatusBadge status={app.revenueState} />
                  </div>
                  <div className="text-xs font-bold text-[#111E15]">
                    Survey {app.surveyNumber} · {app.village}, {app.taluk}
                  </div>
                  <div className="text-[11px] text-[#4F6258]">
                    {app.totalTrees} trees · Updated {formatIst(app.updatedAt)} IST
                  </div>
                </div>
                <Link to={`/applications/${app._id}`}>
                  <Button variant="secondary" size="xs">
                    <span>Open Dossier</span>
                    <ArrowRight className="w-3 h-3" />
                  </Button>
                </Link>
              </div>
            ))}
            {topFiles.length === 0 && (
              <div className="p-8 text-center text-xs text-[#4F6258]">No permit files assigned yet.</div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          {canSeeAlerts && (
            <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(17,30,21,0.05)] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DCE3DD] flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#111E15]">Live Sensor Alerts</h2>
                <Link to="/alerts" className="text-xs font-bold text-[#4A5D23] hover:underline">
                  View Feed →
                </Link>
              </div>
              <div className="divide-y divide-[#DCE3DD]">
                {newestAlerts.map((al) => (
                  <div key={al.alertId} className="p-3.5 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold">{al.alertId}</span>
                        <StatusBadge status={al.severity} />
                        <StatusBadge status={al.status} />
                      </div>
                      <div className="font-bold mt-1">{al.areaName}</div>
                      <div className="text-[10px] font-mono text-[#4F6258]">{formatIst(al.createdAt)} IST</div>
                    </div>
                    <Button variant="secondary" size="xs" onClick={() => onSelectAlert(al.alertId)}>
                      Inspect
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(17,30,21,0.05)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DCE3DD]">
              <h2 className="text-sm font-bold text-[#111E15]">NotificationService Log (MOCK / DB)</h2>
              <p className="text-[11px] text-[#4F6258]">Non-sensitive workflow &amp; alert dispatches.</p>
            </div>
            <div className="divide-y divide-[#DCE3DD] max-h-[280px] overflow-y-auto overscroll-contain">
              {notifications.slice(0, 8).map((n) => (
                <div key={n._id} className="p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#162A1B]">
                      {n.recipientRole} · {n.recipientLabel}
                    </span>
                    <StatusBadge status={n.severity} />
                  </div>
                  <div className="text-[#4F6258] text-[11px] leading-relaxed">{n.message}</div>
                  <div className="text-[10px] font-mono text-[#4F6258]">
                    {formatIst(n.sentAt)} IST · {n.provider}
                  </div>
                </div>
              ))}
              {notifications.length === 0 && (
                <div className="p-6 text-center text-xs text-[#4F6258]">No notifications recorded yet.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
