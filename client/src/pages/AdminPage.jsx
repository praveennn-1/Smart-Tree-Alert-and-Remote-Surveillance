import React, { useEffect, useState } from 'react';
import { Cpu, Sliders, FileText, Plus, ShieldCheck, MapPin, Users } from 'lucide-react';
import { api, formatIst } from '../api';
import Button from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';

const OFFICIAL_VIEW_ROLES = [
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
];

export default function AdminPage({ user, devices = [], onRefresh, showToast }) {
  const [tab, setTab] = useState('DEVICES'); // DEVICES | MASTER | SETTINGS | AUDIT
  const [settings, setSettings] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [chainStatus, setChainStatus] = useState(null);
  const [adminOverview, setAdminOverview] = useState(null);
  const [busy, setBusy] = useState(false);

  // Register device form
  const [deviceId, setDeviceId] = useState('D004');
  const [name, setName] = useState('Kuzhithurai Boundary Sensor');
  const [areaName, setAreaName] = useState('Kuzhithurai River Bank');
  const [landType, setLandType] = useState('Government');
  const [lat, setLat] = useState(8.3168);
  const [lng, setLng] = useState(77.2114);
  const [secretKey, setSecretKey] = useState('arbor-d004-demo-secret-key');

  const isOfficial = OFFICIAL_VIEW_ROLES.includes(user?.role);
  const isAdmin = user?.role === 'ADMIN';
  const canEditThresholds = isAdmin || user?.role === 'SUB_COLLECTOR';

  useEffect(() => {
    if (isOfficial) {
      api.getSettings().then(setSettings).catch(() => {});
      api.getAudit(100).then(setAuditLogs).catch(() => {});
      api.verifyAuditChain().then(setChainStatus).catch(() => {});
    }
    if (isAdmin) {
      api.getAdminOverview().then(setAdminOverview).catch(() => {});
    }
  }, [isOfficial, isAdmin, tab]);

  async function toggleConsent(dev) {
    setBusy(true);
    try {
      await api.updateDeviceConsent(dev.deviceId, !dev.consentGiven);
      await onRefresh();
      showToast(`Consent updated for ${dev.deviceId}.`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleRegisterDevice(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.registerDevice({
        deviceId,
        name,
        areaName,
        landType,
        consentGiven: landType === 'Government',
        lat: Number(lat),
        lng: Number(lng),
        secretKey,
      });
      await onRefresh();
      showToast(`Device ${deviceId} registered with hashed/encrypted key.`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    if (!settings) return;
    setBusy(true);
    try {
      const updated = await api.updateSettings({
        soundMediumDb: Number(settings.soundMediumDb),
        soundHighDb: Number(settings.soundHighDb),
        vibrationMedium: Number(settings.vibrationMedium),
        vibrationHigh: Number(settings.vibrationHigh),
        confidenceMin: Number(settings.confidenceMin),
        dedupWindowSeconds: Number(settings.dedupWindowSeconds),
        escalationMinutes: Number(settings.escalationMinutes),
        offlineMinutes: Number(settings.offlineMinutes),
      });
      if (isAdmin && settings.slaDaysByRoute) {
        await api.updateAdminSettings({
          slaDaysByRoute: settings.slaDaysByRoute,
          hillAreaFormName: settings.hillAreaFormName,
        });
      }
      setSettings(updated);
      showToast('Thresholds & KKH-42 SLA settings saved.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function toggleVillageHillArea(v) {
    setBusy(true);
    try {
      await api.updateVillage(v._id, { hillArea: !v.hillArea });
      const fresh = await api.getAdminOverview();
      setAdminOverview(fresh);
      showToast(`Updated Hill Area flag for ${v.name}.`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function verifyChainNow() {
    const res = await api.verifyAuditChain();
    setChainStatus(res);
    showToast(
      res.valid ? `Audit Hash Chain VERIFIED (${res.totalEntries} entries)` : `TAMPER DETECTED at index ${res.brokenAtIndex}!`,
      res.valid ? 'success' : 'error'
    );
  }

  return (
    <div className="space-y-5 pb-8 animate-page-enter">
      <div className="bg-white rounded-2xl border border-[#DCE3DD] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#4A5D23]">
            Hardware, Master Data &amp; Immutable Audit Governance
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-[#111E15]">
            Edge Devices, SLA Master Settings &amp; Hash-Chained Audit Log
          </h1>
        </div>

        <div className="flex gap-1.5 bg-[#F7F8F5] p-1 rounded-full border border-[#DCE3DD] overflow-x-auto no-scrollbar max-w-full">
          {[
            { id: 'DEVICES', label: 'Devices & Consent', icon: Cpu },
            ...(isAdmin ? [{ id: 'MASTER', label: 'Villages & Roles', icon: Users }] : []),
            ...(isOfficial ? [{ id: 'SETTINGS', label: 'SLA & Thresholds', icon: Sliders }] : []),
            ...(isOfficial ? [{ id: 'AUDIT', label: 'Hash Audit Trail', icon: FileText }] : []),
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`btn-tactile inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  active ? 'bg-[#162A1B] text-white' : 'text-[#4F6258] hover:text-[#111E15]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'DEVICES' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {devices.map((dev) => (
              <div
                key={dev.deviceId}
                className="bg-white rounded-2xl border border-[#DCE3DD] p-4 space-y-3 shadow-[0_1px_2px_rgba(17,30,21,0.05)] text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-extrabold text-sm text-[#162A1B]">{dev.deviceId}</span>
                  <StatusBadge status={dev.status} />
                </div>
                <div>
                  <div className="font-bold text-[#111E15]">{dev.name}</div>
                  <div className="text-[#4F6258]">{dev.areaName}</div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F7F8F5] p-2.5 rounded-xl border border-[#DCE3DD]">
                  <div>Battery: <strong>{dev.battery}%</strong></div>
                  <div>Signal: <strong>{dev.signal} dBm</strong></div>
                  <div>Land: <strong>{dev.landType}</strong></div>
                  <div>Consent: <strong>{dev.consentGiven ? 'Granted' : 'Revoked'}</strong></div>
                </div>
                <div className="text-[10px] font-mono text-[#4F6258]">
                  Last heartbeat: {formatIst(dev.lastSeen)} IST
                </div>
                {(isAdmin || user?.role === 'LANDOWNER') && (
                  <Button
                    variant={dev.consentGiven ? 'secondary' : 'accent'}
                    size="xs"
                    disabled={busy}
                    onClick={() => toggleConsent(dev)}
                    className="w-full"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{dev.consentGiven ? 'Revoke Camera Consent' : 'Grant Landowner Consent'}</span>
                  </Button>
                )}
              </div>
            ))}
          </div>

          {isAdmin && (
            <form
              onSubmit={handleRegisterDevice}
              className="bg-white rounded-2xl border border-[#DCE3DD] p-5 space-y-3 text-xs shadow-[0_1px_2px_rgba(17,30,21,0.05)]"
            >
              <div className="font-bold text-sm text-[#111E15] flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#4A5D23]" />
                <span>Register New Edge Sensor Node (ADMIN Only)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <input type="text" required value={deviceId} onChange={(e) => setDeviceId(e.target.value)} placeholder="Device ID" className="kkh-input px-3 h-9 font-mono" />
                <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Node Name" className="kkh-input px-3 h-9" />
                <input type="text" required value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="Area Name" className="kkh-input px-3 h-9" />
                <select value={landType} onChange={(e) => setLandType(e.target.value)} className="kkh-input px-3 h-9">
                  <option value="Government">Government (Camera Default On)</option>
                  <option value="Private">Private Landowner</option>
                </select>
                <input type="number" step="0.0001" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="Latitude" className="kkh-input px-3 h-9 font-mono" />
                <input type="number" step="0.0001" value={lng} onChange={(e) => setLng(e.target.value)} placeholder="Longitude" className="kkh-input px-3 h-9 font-mono" />
                <input type="text" required value={secretKey} onChange={(e) => setSecretKey(e.target.value)} placeholder="Device Secret Key" className="kkh-input px-3 h-9 font-mono lg:col-span-2" />
              </div>
              <Button type="submit" variant="primary" size="sm" disabled={busy}>
                Register Sensor Node
              </Button>
            </form>
          )}
        </div>
      )}

      {tab === 'MASTER' && isAdmin && adminOverview && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="bg-white rounded-2xl border border-[#DCE3DD] p-5 space-y-3">
            <div className="font-bold text-sm text-[#111E15] flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#4A5D23]" />
              <span>Villages &amp; Hill-Area Notification List</span>
            </div>
            {(adminOverview.villages || []).map((v) => (
              <div key={v._id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
                <div>
                  <div className="font-bold">{v.name} ({v.taluk})</div>
                  <div className="text-[11px] text-[#4F6258]">{v.range} · {v.hillArea ? 'HILL AREA (Route B)' : 'Patta Plain (Route A/C)'}</div>
                </div>
                <Button size="xs" variant={v.hillArea ? 'timber' : 'secondary'} disabled={busy} onClick={() => toggleVillageHillArea(v)}>
                  {v.hillArea ? 'Hill Area: YES' : 'Hill Area: NO'}
                </Button>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-[#DCE3DD] p-5 space-y-3">
            <div className="font-bold text-sm text-[#111E15] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#4A5D23]" />
              <span>All 13 Roles &amp; Jurisdictions (Admin Never Approves Files)</span>
            </div>
            <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
              {(adminOverview.users || []).map((u) => (
                <div key={u._id} className="p-2.5 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
                  <div className="flex items-center justify-between font-bold">
                    <span>{u.name}</span>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#162A1B] text-[#74C365]">{u.role}</span>
                  </div>
                  <div className="text-[10px] text-[#4F6258] font-mono">
                    {u.email} · {u.maskedId} · {u.departmentTitle}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'SETTINGS' && settings && (
        <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-[#DCE3DD] p-5 space-y-4 text-xs shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="font-bold text-sm text-[#111E15]">
            Sensor Thresholds &amp; KKH-42 Route SLA Days (Sample, Verify with Office)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              ['soundMediumDb', 'Medium Sound (dB)'],
              ['soundHighDb', 'High Sound (dB)'],
              ['vibrationMedium', 'Medium Vibration (g)'],
              ['vibrationHigh', 'High Vibration (g)'],
              ['confidenceMin', 'Min Confidence (0-1)'],
              ['dedupWindowSeconds', 'Dedup Window (sec)'],
              ['escalationMinutes', 'Escalation SLA (min)'],
              ['offlineMinutes', 'Offline Timeout (min)'],
            ].map(([key, label]) => (
              <div key={key}>
                <label className="block text-[11px] font-semibold text-[#4F6258] mb-1">{label}</label>
                <input
                  type="number"
                  step="any"
                  disabled={!canEditThresholds}
                  value={settings[key]}
                  onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                  className="kkh-input w-full px-3 h-9 font-mono"
                />
              </div>
            ))}
          </div>
          {canEditThresholds && (
            <Button type="submit" variant="primary" size="sm" disabled={busy}>
              Save Settings
            </Button>
          )}
        </form>
      )}

      {tab === 'AUDIT' && (
        <div className="bg-white rounded-2xl border border-[#DCE3DD] overflow-hidden shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="px-5 py-3.5 border-b border-[#DCE3DD] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold uppercase text-[#4F6258]">
              Hash-Chained Action Audit Trail (Latest 100 · IST)
            </span>
            <div className="flex items-center gap-2">
              {chainStatus && (
                <span className={`font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-full ${chainStatus.valid ? 'bg-[#E8F7DF] text-[#15803D]' : 'bg-[#A91101] text-white'}`}>
                  {chainStatus.valid ? `CHAIN INTACT (${chainStatus.totalEntries} entries)` : `TAMPER AT #${chainStatus.brokenAtIndex}`}
                </span>
              )}
              <Button size="xs" variant="secondary" onClick={verifyChainNow}>
                Verify SHA-256 Chain
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#EFF2ED] border-b border-[#DCE3DD] text-[10px] uppercase text-[#4F6258]">
                  <th className="py-2.5 px-4">#</th>
                  <th className="py-2.5 px-4">Time (IST)</th>
                  <th className="py-2.5 px-4">Actor &amp; Role</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Transition / Details</th>
                  <th className="py-2.5 px-4">Hash Chain</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE3DD]">
                {auditLogs.map((log) => (
                  <tr key={log._id} className="hover:bg-[#F7F8F5]">
                    <td className="py-2.5 px-4 font-mono text-[11px]">{log.index}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px] whitespace-nowrap text-[#4F6258]">
                      {formatIst(log.timestamp)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-bold text-[#111E15]">{log.actorName}</div>
                      <div className="text-[10px] text-[#4F6258]">{log.actorRole}</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] font-bold text-[#2E6F40]">{log.action}</td>
                    <td className="py-2.5 px-4 text-[#111E15]/90">
                      {log.fromState || log.toState ? (
                        <div className="font-mono text-[10px] text-[#7E4528]">{log.fromState} → {log.toState}</div>
                      ) : null}
                      <div>{log.details}</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[10px] text-[#4F6258]">
                      {String(log.entryHash || '').slice(0, 12)}...
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
