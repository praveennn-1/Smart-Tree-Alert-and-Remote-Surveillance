import React, { useEffect, useState } from 'react';
import {
  Download,
  Filter,
  Camera,
  Video,
  Activity,
  CheckCircle2,
  Send,
  ShieldAlert,
  Clock,
  Lock,
} from 'lucide-react';
import { api, formatIst, withMediaToken } from '../api';
import Button from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';

const OFFICER_ROLES = new Set([
  'ADMIN',
  'SUB_COLLECTOR',
  'DISTRICT_COLLECTOR',
  'TAHSILDAR',
  'VAO',
  'DFO',
  'FRO',
  'FORESTER',
]);

function SensorTelemetryChart({ snapshot, recentEvents = [] }) {
  const soundPct = Math.min(100, Math.round(((snapshot?.soundDb || 0) / 120) * 100));
  const vibPct = Math.min(100, Math.round(((snapshot?.vibrationLevel || 0) / 1.0) * 100));
  const confPct = Math.min(100, Math.round((snapshot?.confidence || 0) * 100));

  return (
    <div className="bg-[#F7F8F5] border border-[#DCE3DD] rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-[#111E15] flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-[#4A5D23]" />
          Multi-Signal Telemetry Snapshot
        </span>
        <span className="font-mono text-[11px] text-[#4F6258]">
          Pattern: <strong className="text-[#162A1B]">{snapshot?.soundPattern || 'none'}</strong>
        </span>
      </div>

      <div className="space-y-2.5 text-xs">
        <div>
          <div className="flex justify-between mb-1">
            <span className="text-[#4F6258] font-medium">Acoustic Sound Level</span>
            <span className="font-mono font-bold text-[#111E15] tabular-nums">
              {snapshot?.soundDb ?? 0} dB
            </span>
          </div>
          <div className="h-2.5 bg-[#DCE3DD] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#A91101] rounded-full transition-[width] duration-300"
              style={{ width: `${soundPct}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between mb-1">
            <span className="text-[#4F6258] font-medium">Trunk Vibration RMS</span>
            <span className="font-mono font-bold text-[#111E15] tabular-nums">
              {snapshot?.vibrationLevel ?? 0} g
            </span>
          </div>
          <div className="h-2.5 bg-[#DCE3DD] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#7E4528] rounded-full transition-[width] duration-300"
              style={{ width: `${vibPct}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between mb-1">
            <span className="text-[#4F6258] font-medium">Edge Classifier Confidence</span>
            <span className="font-mono font-bold text-[#15803D] tabular-nums">{confPct}%</span>
          </div>
          <div className="h-2.5 bg-[#DCE3DD] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#4A5D23] rounded-full transition-[width] duration-300"
              style={{ width: `${confPct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
        <span className="px-2 py-0.5 rounded-md bg-white border border-[#DCE3DD] font-semibold">
          PIR Motion: {snapshot?.motionDetected ? 'Detected' : 'None'}
        </span>
        <span className="px-2 py-0.5 rounded-md bg-white border border-[#DCE3DD] font-semibold">
          Night-Vision Cam: {snapshot?.cameraTriggered ? 'Triggered' : 'Idle'}
        </span>
      </div>

      {recentEvents.length > 1 && (
        <div className="pt-2 border-t border-[#DCE3DD]">
          <div className="text-[10px] font-bold uppercase text-[#4F6258] mb-1.5">
            Recent Acoustic Trend on Node ({recentEvents.length} events)
          </div>
          <div className="flex items-end gap-1.5 h-12">
            {recentEvents
              .slice(0, 10)
              .reverse()
              .map((ev) => {
                const h = Math.max(15, Math.min(100, Math.round((ev.sensors?.soundDb / 110) * 100)));
                return (
                  <div
                    key={ev.eventId}
                    title={`${ev.sensors?.soundDb} dB (${ev.severity}) at ${formatIst(ev.eventTime)}`}
                    className={`flex-1 rounded-t ${
                      ev.severity === 'HIGH'
                        ? 'bg-[#A91101]'
                        : ev.severity === 'MEDIUM'
                          ? 'bg-[#B45309]'
                          : 'bg-[#4A5D23]'
                    }`}
                    style={{ height: `${h}%` }}
                  />
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AlertsPage({
  user,
  selectedAlertId,
  onSelectAlertId,
  onRefresh,
  showToast,
  refreshSignal,
}) {
  const [filters, setFilters] = useState({
    severity: 'ALL',
    status: 'ALL',
    area: '',
    fromDate: '',
    toDate: '',
  });
  const [alerts, setAlerts] = useState([]);
  const [detail, setDetail] = useState(null);
  const [notes, setNotes] = useState('');
  const [outcome, setOutcome] = useState('confirmed_illegal');
  const [busy, setBusy] = useState(false);

  const isOfficial = OFFICER_ROLES.has(user?.role);

  useEffect(() => {
    api
      .getAlerts(filters)
      .then((list) => {
        setAlerts(list);
        if (list.length > 0 && (!selectedAlertId || !list.some((a) => a.alertId === selectedAlertId))) {
          onSelectAlertId(list[0].alertId);
        }
      })
      .catch((err) => showToast(err.message, 'error'));
  }, [filters, refreshSignal]);

  useEffect(() => {
    if (!selectedAlertId) {
      setDetail(null);
      return;
    }
    api
      .getAlertDetail(selectedAlertId)
      .then(setDetail)
      .catch(() => setDetail(null));
  }, [selectedAlertId, refreshSignal]);

  async function runWorkflow(actionFn, successMessage) {
    if (!selectedAlertId) return;
    setBusy(true);
    try {
      await actionFn();
      setNotes('');
      const updated = await api.getAlertDetail(selectedAlertId);
      setDetail(updated);
      await onRefresh();
      showToast(successMessage);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const activeAlert = detail?.alert;
  const deviceConsentOk =
    detail?.device?.landType === 'Government' || detail?.device?.consentGiven !== false;
  const canViewClips = isOfficial || (user?.role === 'LANDOWNER' && deviceConsentOk);

  return (
    <div className="space-y-5 pb-8 animate-page-enter">
      {/* Advisory Notice */}
      <div className="rounded-xl bg-[#FEF3C7]/75 border border-[#F59E0B]/35 px-4 py-2.5 flex items-center gap-2 text-xs text-[#78350F] font-semibold">
        <ShieldAlert className="w-4 h-4 text-[#B45309] shrink-0" />
        <span>
          AI &amp; sensor outputs only SUPPORT officials; confirm field truth before enforcement.
        </span>
      </div>

      {/* Filters & Export Header */}
      <div className="bg-white rounded-2xl border border-[#DCE3DD] p-4 sm:p-5 space-y-3 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#4A5D23]" />
            <h1 className="text-base sm:text-lg font-extrabold text-[#111E15]">
              Sensor &amp; Camera Alert Feed
            </h1>
          </div>
          <a
            href={api.exportAlertsCsvUrl(filters)}
            target="_blank"
            rel="noreferrer"
            className="btn-tactile inline-flex items-center gap-1.5 px-3.5 h-8 rounded-full bg-[#162A1B] hover:bg-[#213E28] text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5 text-[#74C365]" />
            <span>Export CSV</span>
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          <input
            type="text"
            placeholder="Filter area (e.g. Thuckalay)"
            value={filters.area}
            onChange={(e) => setFilters({ ...filters, area: e.target.value })}
            className="kkh-input px-3 h-9"
          />
          <select
            value={filters.severity}
            onChange={(e) => setFilters({ ...filters, severity: e.target.value })}
            className="kkh-input px-3 h-9"
          >
            <option value="ALL">All Severities</option>
            <option value="HIGH">HIGH Only</option>
            <option value="MEDIUM">MEDIUM Only</option>
            <option value="LOW">LOW Only</option>
          </select>
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="kkh-input px-3 h-9"
          >
            <option value="ALL">All Statuses</option>
            <option value="NEW">NEW</option>
            <option value="ACKNOWLEDGED">ACKNOWLEDGED</option>
            <option value="DISPATCHED">DISPATCHED</option>
            <option value="RESOLVED">RESOLVED</option>
          </select>
          <input
            type="date"
            value={filters.fromDate}
            onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })}
            className="kkh-input px-3 h-9"
          />
          <input
            type="date"
            value={filters.toDate}
            onChange={(e) => setFilters({ ...filters, toDate: e.target.value })}
            className="kkh-input px-3 h-9"
          />
        </div>
      </div>

      {/* Split Master-Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Alert List (Newest First) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#DCE3DD] overflow-hidden shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="px-4 py-3 border-b border-[#DCE3DD] text-xs font-bold text-[#4F6258] uppercase">
            {alerts.length} Matching Alerts (IST)
          </div>
          <div className="divide-y divide-[#DCE3DD] max-h-[68vh] overflow-y-auto overscroll-contain">
            {alerts.map((al) => {
              const selected = al.alertId === selectedAlertId;
              return (
                <button
                  key={al.alertId}
                  type="button"
                  onClick={() => onSelectAlertId(al.alertId)}
                  className={`btn-tactile w-full text-left p-4 border-l-4 cursor-pointer ${
                    selected
                      ? 'bg-[#EFF2ED] border-l-[#162A1B]'
                      : 'bg-white hover:bg-[#F7F8F5] border-l-transparent'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-mono text-xs font-bold text-[#162A1B]">
                      {al.alertId}
                    </span>
                    <div className="flex items-center gap-1">
                      <StatusBadge status={al.severity} />
                      <StatusBadge status={al.status} />
                    </div>
                  </div>
                  <div className="text-xs font-bold text-[#111E15] mt-1.5">{al.areaName}</div>
                  <p className="text-[11px] text-[#4F6258] mt-0.5 line-clamp-2">{al.summary}</p>
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#4F6258] mt-2">
                    <span>Device {al.deviceId}</span>
                    <span>{formatIst(al.createdAt)} IST</span>
                  </div>
                </button>
              );
            })}
            {alerts.length === 0 && (
              <div className="p-8 text-center text-xs text-[#4F6258]">
                No alerts match current filters.
              </div>
            )}
          </div>
        </div>

        {/* Alert Detail View */}
        <div className="lg:col-span-7">
          {activeAlert ? (
            <div className="bg-white rounded-2xl border border-[#DCE3DD] p-5 sm:p-6 space-y-5 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DCE3DD] pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#EFF2ED] text-[#162A1B]">
                      {activeAlert.alertId}
                    </span>
                    <StatusBadge status={activeAlert.severity} />
                    <StatusBadge status={activeAlert.status} />
                    {activeAlert.escalated && (
                      <span className="px-2 py-0.5 rounded-full bg-[#7E4528] text-white text-[10px] font-bold">
                        ESCALATED TO SUB-COLLECTOR
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-extrabold text-[#111E15]">{activeAlert.areaName}</h2>
                  <div className="text-xs text-[#4F6258] font-mono">
                    Device {activeAlert.deviceId} · Triggered {formatIst(activeAlert.createdAt)} IST
                  </div>
                </div>

                <div className="text-xs px-3 py-2 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
                  <div className="text-[10px] uppercase font-bold text-[#4F6258]">
                    Permit Cross-Check
                  </div>
                  <div className="font-bold text-[#162A1B] mt-0.5">
                    {activeAlert.matchedPermitId
                      ? `Matched ${activeAlert.matchedPermitId.orderNumber || activeAlert.matchedPermitId.acknowledgmentNumber}`
                      : activeAlert.type === 'DEVICE_OFFLINE'
                        ? 'Offline / Tamper Watchdog'
                        : 'No Active Permit Covering Plot'}
                  </div>
                </div>
              </div>

              {activeAlert.sensorSnapshot && (
                <SensorTelemetryChart
                  snapshot={activeAlert.sensorSnapshot}
                  recentEvents={detail?.recentEvents || []}
                />
              )}

              {/* Protected Night-Vision Snapshot & Video Clip Player */}
              {(activeAlert.evidenceSnapshotUrl || activeAlert.evidenceClipUrl) && (
                <div className="space-y-3">
                  <div className="text-xs font-bold text-[#111E15] flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-[#4A5D23]" />
                    <span>Night-Vision Camera Evidence (Access Controlled)</span>
                  </div>
                  {canViewClips ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeAlert.evidenceSnapshotUrl && (
                        <div className="rounded-xl border border-[#DCE3DD] overflow-hidden bg-[#0F1F18]">
                          <img
                            src={withMediaToken(activeAlert.evidenceSnapshotUrl)}
                            alt="Sensor camera snapshot"
                            className="w-full h-44 object-cover"
                          />
                          <div className="px-3 py-1.5 text-[10px] font-mono text-white/80 bg-[#162A1B]">
                            Snapshot Frame · {activeAlert.eventId}
                          </div>
                        </div>
                      )}
                      {activeAlert.evidenceClipUrl && (
                        <div className="rounded-xl border border-[#DCE3DD] overflow-hidden bg-[#0F1F18] flex flex-col justify-between">
                          <video
                            controls
                            preload="metadata"
                            className="w-full h-44 bg-black"
                            src={withMediaToken(activeAlert.evidenceClipUrl)}
                          />
                          <div className="px-3 py-1.5 text-[10px] font-mono text-white/80 bg-[#162A1B] flex items-center gap-1">
                            <Video className="w-3 h-3 text-[#74C365]" />
                            Short Clip MP4 · {activeAlert.eventId}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#A91101] flex items-center gap-2 font-semibold">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>
                        Camera clips require Official authorization or active Landowner consent.
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Official Response Controls */}
              {isOfficial && activeAlert.status !== 'RESOLVED' && (
                <div className="rounded-xl border border-[#DCE3DD] bg-[#F7F8F5] p-4 space-y-3">
                  <div className="text-xs font-bold text-[#111E15]">Official Response Actions</div>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Enter field verification notes or dispatch instructions..."
                    className="kkh-input w-full px-3 py-2 text-xs"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    {activeAlert.status === 'NEW' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          runWorkflow(
                            () =>
                              api.acknowledgeAlert(
                                activeAlert.alertId,
                                notes || 'Acknowledged for verification.'
                              ),
                            'Alert acknowledged.'
                          )
                        }
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
                        <span>Acknowledge</span>
                      </Button>
                    )}

                    {(activeAlert.status === 'NEW' || activeAlert.status === 'ACKNOWLEDGED') && (
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          runWorkflow(
                            () =>
                              api.dispatchAlert(
                                activeAlert.alertId,
                                notes || 'Field patrol dispatched to coordinates.'
                              ),
                            'Field unit dispatched.'
                          )
                        }
                      >
                        <Send className="w-3.5 h-3.5 text-[#74C365]" />
                        <span>Dispatch Patrol</span>
                      </Button>
                    )}

                    <div className="flex flex-wrap items-center gap-2 sm:ml-auto w-full sm:w-auto">
                      <select
                        value={outcome}
                        onChange={(e) => setOutcome(e.target.value)}
                        className="kkh-input px-2.5 h-8 text-xs flex-1 sm:flex-initial"
                      >
                        <option value="confirmed_illegal">Outcome: Confirmed Illegal</option>
                        <option value="false_alarm">Outcome: False Alarm</option>
                        <option value="permitted">Outcome: Permitted Activity</option>
                        <option value="unknown">Outcome: Unknown</option>
                      </select>
                      <Button
                        variant="accent"
                        size="sm"
                        disabled={busy || !notes.trim()}
                        onClick={() =>
                          runWorkflow(
                            () =>
                              api.resolveAlert(activeAlert.alertId, {
                                outcome,
                                notes: notes.trim(),
                              }),
                            `Alert resolved as ${outcome}.`
                          )
                        }
                      >
                        <span>Resolve</span>
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Chronological Action Timeline */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-[#111E15] flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#2E6F40]" />
                  <span>Response Timeline (IST)</span>
                </div>
                <div className="space-y-2">
                  {(activeAlert.timeline || []).map((entry, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border border-[#DCE3DD] bg-white text-xs flex flex-wrap items-start justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold text-[#162A1B]">{entry.status}</span> ·{' '}
                        <span className="font-semibold text-[#111E15]">{entry.actorName}</span>{' '}
                        <span className="text-[#4F6258]">({entry.actorRole})</span>
                        <div className="text-[#4F6258] mt-0.5">{entry.notes}</div>
                      </div>
                      <span className="font-mono text-[10px] text-[#4F6258]">
                        {formatIst(entry.timestamp)} IST
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#DCE3DD] p-10 text-center text-xs text-[#4F6258]">
              Select an alert from the feed to inspect sensor telemetry, evidence, and response
              actions.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
