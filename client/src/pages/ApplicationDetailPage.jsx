import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ShieldAlert,
  Clock,
  FileText,
  Download,
  AlertTriangle,
  CheckCircle2,
  QrCode,
  Trees,
  Lock,
  MessageSquare,
} from 'lucide-react';
import { api, formatIst, withMediaToken } from '../api';
import Button from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';
import QrCodeBox from '../components/QrCodeBox';

export default function ApplicationDetailPage({ user, showToast, onRefresh }) {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Action inputs
  const [remarks, setRemarks] = useState('');
  const [queryText, setQueryText] = useState('');
  const [replyText, setReplyText] = useState('');
  const [assignedFroId, setAssignedFroId] = useState('');
  const [schedDate, setSchedDate] = useState(() => new Date().toISOString().slice(0, 16));
  const [enumText, setEnumText] = useState('T-01|Teak|110|12.0');
  const [mismatchExp, setMismatchExp] = useState('');
  const [agendaDate, setAgendaDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [soilNote, setSoilNote] = useState('');
  const [minutesText, setMinutesText] = useState('');
  const [validDays, setValidDays] = useState(45);
  const [conditionsText, setConditionsText] = useState('');
  const [fellingTreeText, setFellingTreeText] = useState('');
  const [workerCount, setWorkerCount] = useState(2);
  const [wagePerWorker, setWagePerWorker] = useState(1250);
  const [logCount, setLogCount] = useState(3);
  const [volCuFt, setVolCuFt] = useState(18.5);
  const [propertyMark, setPropertyMark] = useState('KK-PM-42');
  const [vehicleNo, setVehicleNo] = useState('TN74AB4242');
  const [depotName, setDepotName] = useState('Nagercoil Government Sandalwood Depot');
  const [replantMonth, setReplantMonth] = useState(3);
  const [survivalCount, setSurvivalCount] = useState(10);
  const [routeDValuation, setRouteDValuation] = useState(15000);
  const [routeDResponse, setRouteDResponse] = useState('CONSENTED');
  const [oversightText, setOversightText] = useState('');
  const [editTreeCount, setEditTreeCount] = useState('');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getApplication(id);
      setData(res);
      if (res.matchingFros?.length && !assignedFroId) {
        setAssignedFroId(res.matchingFros[0]._id);
      }
      if (res.application?.trees?.length && !editTreeCount) {
        setEditTreeCount(String(res.application.trees[0].count));
      }
      if (res.order?.approvedTrees?.length && !fellingTreeText) {
        setFellingTreeText(
          res.order.approvedTrees.map((t) => `${t.treeNo}|${t.species}`).join('\n')
        );
      }
      if (res.application?.trees?.length && enumText === 'T-01|Teak|110|12.0') {
        const defaultRows = [];
        res.application.trees.forEach((t, idx) => {
          for (let c = 0; c < t.count; c++) {
            defaultRows.push(`${t.treeNo}${t.count > 1 ? `-${c + 1}` : ''}|${t.species}|${t.approxGirthCm}|11.5`);
          }
        });
        if (defaultRows.length) setEnumText(defaultRows.join('\n'));
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function runAction(fn, msg) {
    setBusy(true);
    try {
      await fn();
      await loadDetail();
      await onRefresh();
      showToast(msg);
      setRemarks('');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="p-8 text-center text-xs text-[#4F6258] font-semibold">
        Loading KKH-42 file dossier...
      </div>
    );
  }

  const {
    application: app,
    consents,
    nocs,
    documents,
    queries,
    inspection,
    committeeMeeting,
    order,
    fellingLog,
    transitPermit,
    replantingCheck,
    slaTimer,
    matchingFros = [],
  } = data;

  const role = user?.role;
  const openQuery = (queries || []).find((q) => q.status === 'OPEN');
  const sanctionAuthority = app.effectiveRoute === 'ROUTE_B' ? 'DISTRICT_COLLECTOR' : 'DFO';
  const myPendingNoc = (nocs || []).find((n) => String(n.coOwnerId) === String(user?.id) && n.status === 'PENDING');
  const needsMyConsent = role === 'LANDOWNER' && app.state === 'AWAITING_CONSENT';

  return (
    <div className="space-y-5 pb-12 animate-page-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/applications" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#162A1B] hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to Permit Files Queue
        </Link>
        {order?.orderNumber && (
          <Link to={`/verify/${order.orderNumber}`}>
            <Button variant="secondary" size="xs" pill>
              <QrCode className="w-3.5 h-3.5" /> Public QR Verify: {order.orderNumber}
            </Button>
          </Link>
        )}
      </div>

      {/* Mandatory Competent Authority Advisory Banner */}
      <div className="rounded-xl bg-[#FEF3C7]/85 border border-[#F59E0B]/40 px-4 py-3 flex items-center gap-2.5 text-xs text-[#78350F] font-semibold">
        <ShieldAlert className="w-4 h-4 text-[#B45309] shrink-0" />
        <span>
          The system supports officials. The competent authority decides. ({app.routeType} → effective{' '}
          {app.effectiveRoute})
        </span>
      </div>

      {/* File Header + Dual Channels Status */}
      <div className="bg-white rounded-2xl border border-[#DCE3DD] p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DCE3DD] pb-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-[#162A1B] text-[#B7E4AE]">
                {app.acknowledgmentNumber || `DRAFT-${String(app._id).slice(-6)}`}
              </span>
              {order?.orderNumber && (
                <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#E8F7DF] text-[#15803D] border border-[#15803D]/30">
                  {order.orderNumber}
                </span>
              )}
              <StatusBadge status={app.routeType} />
              <StatusBadge status={app.state} />
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#111E15]">
              Survey {app.surveyNumber} · {app.village}, {app.taluk} ({app.range})
            </h1>
            <div className="text-xs text-[#4F6258]">
              Applicant: <strong>{app.applicantName}</strong> ({app.applicantMaskedId}) · Type:{' '}
              <strong>{app.applicantType}</strong> · Purpose: <strong>{app.purpose}</strong> · Total:{' '}
              <strong>{app.totalTrees} trees</strong>
            </div>
          </div>

          {/* SLA Clock Card */}
          <div className="p-3 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD] text-xs min-w-[230px] space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase text-[#4F6258] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> SLA Timer
              </span>
              {slaTimer ? <StatusBadge status={slaTimer.status} /> : <span className="text-[10px] font-mono">Not started</span>}
            </div>
            {slaTimer ? (
              <>
                <div className="font-bold text-[#111E15]">
                  {slaTimer.totalSlaDays} days (sample, verify with office)
                </div>
                <div className="text-[11px] font-mono text-[#4F6258]">
                  Due: {formatIst(slaTimer.dueAt)} IST
                </div>
              </>
            ) : (
              <div className="text-[11px] text-[#4F6258]">Starts on Stage 0 submission</div>
            )}
          </div>
        </div>

        {/* Parallel Channels Visualizer */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#4F6258]">
                Parallel Channel 1 · Revenue (Title &amp; FMB)
              </span>
              <StatusBadge status={app.revenueState} />
            </div>
            <div className="text-[#111E15] font-semibold">
              {app.revenueVerified
                ? 'REVENUE_VERIFIED = TRUE (Documents Locked)'
                : `Current Queue: VAO → Tahsildar (${app.revenueState})`}
            </div>
            {app.revenueRemarks && <div className="text-[#4F6258]">Latest note: {app.revenueRemarks}</div>}
          </div>

          <div className="p-3.5 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#4F6258]">
                Parallel Channel 2 · Forest &amp; Sanction
              </span>
              <StatusBadge status={app.state} />
            </div>
            <div className="text-[#111E15] font-semibold">
              Sanctioning Authority: {sanctionAuthority} · Assigned FRO:{' '}
              {app.assignedFroName || 'Pending DFO Assignment'}
            </div>
            {app.rejectionReason && (
              <div className="text-[#A91101] font-bold">Rejection Reason: {app.rejectionReason}</div>
            )}
          </div>
        </div>

        {/* Route D Utility Notice Bar */}
        {app.routeType === 'ROUTE_D' && (
          <div className="p-3.5 rounded-xl bg-[#EFF2ED] border border-[#2E6F40]/30 text-xs flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong>Route D · Government / Utility Compensation Notice:</strong> Valuation INR{' '}
              <strong>{app.routeDNotice?.compensationValuationInr || 0}</strong> · Landowner Response:{' '}
              <strong>{app.routeDNotice?.landownerResponse || 'PENDING'}</strong>
              {app.routeDNotice?.responseNotes ? ` (${app.routeDNotice.responseNotes})` : ''}
            </div>
            {['LANDOWNER', 'TAHSILDAR', 'APPLICANT'].includes(role) && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  value={routeDValuation}
                  onChange={(e) => setRouteDValuation(e.target.value)}
                  className="kkh-input w-28 px-2 h-8 font-mono"
                />
                <select
                  value={routeDResponse}
                  onChange={(e) => setRouteDResponse(e.target.value)}
                  className="kkh-input px-2 h-8"
                >
                  <option value="CONSENTED">CONSENTED</option>
                  <option value="OBJECTION_RECORDED">OBJECTION_RECORDED</option>
                </select>
                <Button
                  size="xs"
                  variant="primary"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      () =>
                        api.submitRouteDNotice(app._id, {
                          compensationValuationInr: Number(routeDValuation),
                          landownerResponse: routeDResponse,
                          responseNotes: remarks || 'Recorded via Route D notice form',
                        }),
                      'Route D compensation notice response recorded.'
                    )
                  }
                >
                  Update Route D
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ROLE-SPECIFIC ACTION CONSOLE */}
      <div className="bg-white rounded-2xl border-2 border-[#162A1B] p-5 sm:p-6 space-y-4 shadow-[0_4px_12px_rgba(17,30,21,0.08)]">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#162A1B]">
            Authorized Action Console ({role})
          </h2>
          {role === 'ADMIN' && (
            <span className="text-xs font-bold text-[#A91101]">
              ADMIN is strictly blocked from altering or approving permit files.
            </span>
          )}
        </div>

        {/* STAGE 0 ACTIONS */}
        {['APPLICANT', 'LANDOWNER'].includes(role) && app.state === 'DRAFT' && (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="accent"
              size="sm"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => api.requestConsent(app._id, { validityPeriodDays: 90, damageResponsibilityAccepted: true }),
                  'Frozen tree-list consent & co-owner NOC requests dispatched.'
                )
              }
            >
              Dispatch Landowner Consent &amp; Co-Owner NOC Requests
            </Button>
          </div>
        )}

        {['APPLICANT', 'LANDOWNER'].includes(role) && app.state === 'AWAITING_CONSENT' && (
          <div className="space-y-3 border-b border-[#DCE3DD] pb-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span>Test Consent Hash Integrity — Update Tree #1 Count:</span>
              <input
                type="number"
                min="1"
                value={editTreeCount}
                onChange={(e) => setEditTreeCount(e.target.value)}
                className="kkh-input w-20 px-2 h-8 font-mono"
              />
              <Button
                size="xs"
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () =>
                      api.updateApplicationTrees(app._id, {
                        trees: app.trees.map((t, i) =>
                          i === 0 ? { ...t, count: Number(editTreeCount || t.count) } : t
                        ),
                      }),
                    'Tree list updated; any previous consents tied to the old hash were automatically VOIDED.'
                  )
                }
              >
                Update Tree List (Voids Prior Consent)
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () => api.submitApplication(app._id),
                    'Submitted! Ack PDF issued, SLA started, parallel Revenue + Forest channels opened.'
                  )
                }
              >
                Submit Application (Gate Checks Consent &amp; Co-Owner NOCs)
              </Button>
            </div>
          </div>
        )}

        {needsMyConsent && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              placeholder="Landowner / Co-owner remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="kkh-input px-3 h-9 flex-1 min-w-[200px]"
            />
            <Button
              size="sm"
              variant="accent"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => api.submitConsent(app._id, { decision: 'ACCEPTED', remarks: remarks || 'Accepted exact tree hash' }),
                  'Landowner consent ACCEPTED for frozen tree list hash.'
                )
              }
            >
              Accept Primary Landowner Consent
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => api.submitConsent(app._id, { decision: 'REJECTED', remarks: remarks || 'Rejected consent' }),
                  'Landowner consent REJECTED.'
                )
              }
            >
              Reject Consent
            </Button>
            {myPendingNoc && (
              <Button
                size="sm"
                variant="timber"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () => api.submitNoc(app._id, { status: 'SIGNED', remarks: remarks || 'Co-owner NOC signed' }),
                    'Co-Owner NOC SIGNED.'
                  )
                }
              >
                Sign Co-Owner NOC
              </Button>
            )}
          </div>
        )}

        {/* STAGE 1 REVENUE ACTIONS */}
        {role === 'VAO' && ['VAO_PENDING', 'REVENUE_RETURNED'].includes(app.revenueState) && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              placeholder="VAO boundary remarks / discrepancy reason"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="kkh-input px-3 h-9 flex-1 min-w-[220px]"
            />
            <Button
              size="sm"
              variant="accent"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => api.vaoAction(app._id, { action: 'VERIFY', remarks: remarks || 'Chitta & Adangal verified.' }),
                  'VAO verified Chitta/Adangal and forwarded to Tahsildar.'
                )
              }
            >
              VAO Verify &amp; Upload Chitta/Adangal
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => api.vaoAction(app._id, { action: 'DISCREPANCY', remarks: remarks || 'Boundary peg discrepancy observed.' }),
                  'VAO raised revenue discrepancy.'
                )
              }
            >
              Raise Discrepancy
            </Button>
          </div>
        )}

        {role === 'TAHSILDAR' && app.revenueState === 'TAHSILDAR_PENDING' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              placeholder="Tahsildar FMB demarcation / Committee report remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="kkh-input px-3 h-9 flex-1 min-w-[220px]"
            />
            <Button
              size="sm"
              variant="accent"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => api.tahsildarAction(app._id, { action: 'APPROVE', remarks: remarks || 'FMB & demarcation verified; Revenue Docs locked.' }),
                  'REVENUE_VERIFIED set & documents SHA-256 locked!'
                )
              }
            >
              Approve Revenue &amp; Lock FMB
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => api.tahsildarAction(app._id, { action: 'RETURN', remarks: remarks || 'Clarify western boundary survey line.' }),
                  'Returned revenue file to VAO.'
                )
              }
            >
              Return to VAO
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => api.tahsildarAction(app._id, { action: 'REJECT', remarks: remarks || 'Title dispute found on revenue register.' }),
                  'Revenue rejected on title grounds.'
                )
              }
            >
              Reject on Title
            </Button>
          </div>
        )}

        {/* STAGE 2 CLERK QUERY & DFO ASSIGN FRO */}
        {role === 'DFO_OFFICE_CLERK' && app.state === 'FOREST_SCRUTINY' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              placeholder="Raise portal query to Applicant (pauses SLA clock)..."
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              className="kkh-input px-3 h-9 flex-1 min-w-[220px]"
            />
            <Button
              size="sm"
              variant="timber"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => api.raiseQuery(app._id, { question: queryText || 'Upload clear boundary demarcation proof.' }),
                  'Portal query raised -> QUERY_RAISED (SLA Clock Paused).'
                )
              }
            >
              Raise Query (Pause SLA)
            </Button>
          </div>
        )}

        {['APPLICANT', 'LANDOWNER'].includes(role) && app.state === 'QUERY_RAISED' && openQuery && (
          <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] space-y-2 text-xs">
            <div className="font-bold text-[#A91101]">Open Clerk Query: {openQuery.question}</div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                placeholder="Type clarification reply..."
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                className="kkh-input px-3 h-9 flex-1 min-w-[200px]"
              />
              <Button
                size="sm"
                variant="primary"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () => api.replyQuery(app._id, openQuery._id, { replyText: replyText || 'Boundary documents uploaded.' }),
                    'Reply submitted -> FOREST_SCRUTINY (SLA Clock Resumed).'
                  )
                }
              >
                Reply &amp; Resume SLA
              </Button>
            </div>
          </div>
        )}

        {role === 'DFO' && app.state === 'FOREST_SCRUTINY' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={assignedFroId}
              onChange={(e) => setAssignedFroId(e.target.value)}
              className="kkh-input px-3 h-9"
            >
              {matchingFros.map((f) => (
                <option key={f._id} value={f._id}>
                  {f.name} ({app.range})
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="primary"
              disabled={busy || !assignedFroId}
              onClick={() =>
                runAction(
                  () => api.assignFro(app._id, { assignedFroId }),
                  'File assigned to Range FRO.'
                )
              }
            >
              Assign to Range FRO
            </Button>
          </div>
        )}

        {/* STAGE 3 INSPECTION */}
        {role === 'FRO' && app.state === 'ASSIGNED_TO_FRO' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="datetime-local"
              value={schedDate}
              onChange={(e) => setSchedDate(e.target.value)}
              className="kkh-input px-3 h-9 font-mono"
            />
            <Button
              size="sm"
              variant="primary"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => api.scheduleInspection(app._id, { scheduledDate: new Date(schedDate).toISOString() }),
                  'Inspection scheduled; joint notice sent to Applicant, Landowner & VAO.'
                )
              }
            >
              Schedule Joint Inspection
            </Button>
          </div>
        )}

        {['FORESTER', 'FRO'].includes(role) && app.state === 'INSPECTION_SCHEDULED' && (
          <div className="space-y-3 border-b border-[#DCE3DD] pb-3 text-xs">
            <div className="font-bold text-[#111E15]">
              Mobile Tree Enumeration Entry (Format per line: treeNo|species|girthCm|heightM)
            </div>
            <textarea
              rows={3}
              value={enumText}
              onChange={(e) => setEnumText(e.target.value)}
              className="kkh-input w-full p-2.5 font-mono text-xs"
            />
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() =>
                runAction(() => {
                  const items = enumText
                    .split('\n')
                    .map((l) => l.trim())
                    .filter(Boolean)
                    .map((l) => {
                      const [treeNo, species, girthCm, heightM] = l.split('|');
                      return {
                        treeNo: treeNo?.trim() || 'T-01',
                        species: species?.trim() || 'Teak',
                        girthCm: Number(girthCm || 100),
                        heightM: Number(heightM || 11),
                        lat: 8.241,
                        lng: 77.315,
                      };
                    });
                  return api.recordEnumeration(app._id, { items });
                }, 'Field Enumeration recorded & compared against application.')
              }
            >
              Save Enumeration &amp; Run Auto-Comparison
            </Button>
          </div>
        )}

        {['FRO', 'VAO', 'LANDOWNER'].includes(role) && app.state === 'INSPECTION_SCHEDULED' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              placeholder={role === 'LANDOWNER' ? 'Optional landowner dissent note' : 'Mahazar note'}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="kkh-input px-3 h-9 flex-1 min-w-[200px]"
            />
            <Button
              size="sm"
              variant="timber"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => api.signMahazar(app._id, { otpMock: '420420', dissentNote: role === 'LANDOWNER' ? remarks : '' }),
                  `${role} signed Joint Mahazar (OTP Verified).`
                )
              }
            >
              Sign Joint Mahazar ({role})
            </Button>
          </div>
        )}

        {role === 'FRO' && app.state === 'INSPECTION_SCHEDULED' && (
          <div className="space-y-2 text-xs pt-2 border-t border-[#DCE3DD]">
            {inspection?.mismatchDetected && (
              <input
                type="text"
                placeholder="MANDATORY: Explain flagged tree enumeration mismatch..."
                value={mismatchExp}
                onChange={(e) => setMismatchExp(e.target.value)}
                className="kkh-input w-full px-3 h-9 border-[#A91101]"
              />
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="accent"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () =>
                      api.completeInspection(app._id, {
                        recommendation: 'RECOMMEND_WITH_CONDITIONS',
                        remarks: remarks || 'Joint inspection completed; stems marked.',
                        mismatchExplanation: mismatchExp,
                        autoForwardToSanction: app.effectiveRoute !== 'ROUTE_B',
                      }),
                    'Field Inspection Report PDF generated!'
                  )
                }
              >
                Submit Inspection Report PDF (Requires REVENUE_VERIFIED &amp; 3 Mahazar Signatures)
              </Button>
            </div>
          </div>
        )}

        {/* STAGE 4 HILL AREA COMMITTEE (ROUTE_B) */}
        {role === 'COMMITTEE_SECRETARY' && app.effectiveRoute === 'ROUTE_B' && app.state === 'INSPECTED' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={agendaDate}
              onChange={(e) => setAgendaDate(e.target.value)}
              className="kkh-input px-3 h-9 font-mono"
            />
            <Button
              size="sm"
              variant="primary"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => api.scheduleAgenda(app._id, { agendaDate }),
                  'Placed ROUTE_B file on District Hill Area Committee Agenda.'
                )
              }
            >
              Place on Committee Agenda
            </Button>
          </div>
        )}

        {role === 'COMMITTEE_MEMBER' && app.state === 'COMMITTEE_PENDING' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              placeholder="Member inspection / EE Agriculture soil-conservation remark..."
              value={soilNote}
              onChange={(e) => setSoilNote(e.target.value)}
              className="kkh-input px-3 h-9 flex-1 min-w-[220px]"
            />
            <Button
              size="sm"
              variant="accent"
              disabled={busy}
              onClick={() =>
                runAction(
                  () =>
                    api.addCommitteeRemark(app._id, {
                      remarks: soilNote || 'Soil stability verified for regulated selective felling.',
                      soilConservationNote: soilNote || 'Construct silt traps along slope.',
                    }),
                  'Committee member soil-conservation remark recorded.'
                )
              }
            >
              Record Committee / Soil Note
            </Button>
          </div>
        )}

        {role === 'COMMITTEE_SECRETARY' && app.state === 'COMMITTEE_PENDING' && (
          <div className="space-y-2 text-xs">
            <input
              type="text"
              placeholder="Committee Meeting Minutes & Conditions..."
              value={minutesText}
              onChange={(e) => setMinutesText(e.target.value)}
              className="kkh-input w-full px-3 h-9"
            />
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="accent"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () =>
                      api.recordResolution(app._id, {
                        decision: 'APPROVE_WITH_CONDITIONS',
                        minutes: minutesText || 'Committee recommends felling with mandatory slope & replanting safeguards.',
                        conditions: 'Plant 5x native hill saplings per felled tree.',
                        forwardToCollector: true,
                      }),
                    'Committee Resolution PDF generated & forwarded to District Collector.'
                  )
                }
              >
                Approve Resolution &amp; Forward to Collector
              </Button>
              <Button
                size="sm"
                variant="danger"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () =>
                      api.recordResolution(app._id, {
                        decision: 'REJECT',
                        minutes: minutesText || 'Committee declined due to landslide risk.',
                        forwardToCollector: true,
                      }),
                    'Committee Rejection Resolution recorded.'
                  )
                }
              >
                Record Rejection Resolution
              </Button>
            </div>
          </div>
        )}

        {/* STAGE 5 FINAL SANCTION */}
        {['DFO', 'DISTRICT_COLLECTOR'].includes(role) && app.state === 'SANCTION_PENDING' && (
          <div className="space-y-2 text-xs">
            <div className="text-[11px] font-semibold text-[#4F6258]">
              Sanctioning Authority Required for {app.effectiveRoute}: <strong>{sanctionAuthority}</strong>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="number"
                min="1"
                value={validDays}
                onChange={(e) => setValidDays(e.target.value)}
                className="kkh-input w-24 px-2.5 h-9 font-mono"
                title="Validity Days"
              />
              <input
                type="text"
                placeholder="Order conditions or mandatory rejection reason..."
                value={conditionsText}
                onChange={(e) => setConditionsText(e.target.value)}
                className="kkh-input flex-1 min-w-[220px] px-3 h-9"
              />
              <Button
                size="sm"
                variant="accent"
                disabled={busy || role !== sanctionAuthority}
                onClick={() =>
                  runAction(
                    () =>
                      api.sanctionApplication(app._id, {
                        decision: 'APPROVE',
                        validDays: Number(validDays),
                        conditions: conditionsText || 'Comply with TN Forest Rules & Replanting Tracker.',
                      }),
                    'Tree Felling Order PDF + QR issued & active in sensor geofence!'
                  )
                }
              >
                Sanction &amp; Issue Order PDF + QR
              </Button>
              <Button
                size="sm"
                variant="danger"
                disabled={busy || role !== sanctionAuthority}
                onClick={() =>
                  runAction(
                    () =>
                      api.sanctionApplication(app._id, {
                        decision: 'REJECT',
                        reason: conditionsText || 'Rejected by competent sanctioning authority.',
                      }),
                    'Application rejected with recorded reason.'
                  )
                }
              >
                Reject File
              </Button>
            </div>
          </div>
        )}

        {/* STAGE 6 FELLING / POST-FELLING / TRANSIT / HANDOVER / REPLANTING */}
        {['APPLICANT', 'LANDOWNER'].includes(role) && app.state === 'APPROVED' && (
          <div className="space-y-2 text-xs">
            <div className="font-bold">Log Felling Execution (treeNo|species per line; wages restricted)</div>
            <textarea
              rows={2}
              value={fellingTreeText}
              onChange={(e) => setFellingTreeText(e.target.value)}
              className="kkh-input w-full p-2.5 font-mono"
            />
            <div className="flex flex-wrap items-center gap-2">
              <span>Workers:</span>
              <input type="number" min="1" value={workerCount} onChange={(e) => setWorkerCount(e.target.value)} className="kkh-input w-20 px-2 h-8 font-mono" />
              <span>Wage INR/worker:</span>
              <input type="number" min="0" value={wagePerWorker} onChange={(e) => setWagePerWorker(e.target.value)} className="kkh-input w-24 px-2 h-8 font-mono" />
              <Button
                size="sm"
                variant="timber"
                disabled={busy}
                onClick={() =>
                  runAction(() => {
                    const treesFelled = fellingTreeText
                      .split('\n')
                      .map((l) => l.trim())
                      .filter(Boolean)
                      .map((l) => {
                        const [treeNo, species] = l.split('|');
                        return { treeNo: treeNo?.trim() || 'T-01', species: species?.trim() || 'Teak' };
                      });
                    const wages = Array.from({ length: Number(workerCount || 1) }, (_, i) => ({
                      workerAlias: `Worker-${i + 1}`,
                      wageInr: Number(wagePerWorker || 1200),
                    }));
                    return api.recordFelling(app._id, {
                      treesFelled,
                      workerCount: Number(workerCount),
                      wages,
                    });
                  }, 'Felling execution logged & compared against approved order.')
                }
              >
                Submit Felling Record
              </Button>
            </div>
          </div>
        )}

        {role === 'FRO' && app.state === 'FELLING_IN_PROGRESS' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input type="number" value={logCount} onChange={(e) => setLogCount(e.target.value)} className="kkh-input w-20 px-2 h-9 font-mono" title="Log Count" />
            <input type="number" step="0.1" value={volCuFt} onChange={(e) => setVolCuFt(e.target.value)} className="kkh-input w-24 px-2 h-9 font-mono" title="Cu.Ft Volume" />
            <input
              type="text"
              placeholder="Post-felling timber verification remarks..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="kkh-input flex-1 min-w-[200px] px-3 h-9"
            />
            <Button
              size="sm"
              variant="primary"
              disabled={busy}
              onClick={() =>
                runAction(
                  () =>
                    api.postFellingVerify(app._id, {
                      logCount: Number(logCount),
                      estimatedVolumeCuFt: Number(volCuFt),
                      remarks: remarks || 'Timber stacked, hammer-marked, and volume measured.',
                    }),
                  'Post-felling report verified!'
                )
              }
            >
              Verify Post-Felling Timber
            </Button>
          </div>
        )}

        {app.state === 'POST_FELLING_VERIFIED' && (
          <div className="space-y-2 text-xs">
            {app.routeType === 'ROUTE_C' ? (
              <div className="p-3 rounded-xl bg-[#FEF3C7] border border-[#F59E0B]/40 space-y-2">
                <div className="font-bold text-[#92400E]">
                  ROUTE_C Sandalwood Rule: Private Timber Transit Permit is strictly PROHIBITED. Must hand over to Forest Department Depot.
                </div>
                {['DFO', 'FRO'].includes(role) && (
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={depotName}
                      onChange={(e) => setDepotName(e.target.value)}
                      className="kkh-input flex-1 min-w-[220px] px-3 h-9"
                    />
                    <Button
                      size="sm"
                      variant="timber"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          () => api.handoverSandalwood(app._id, { depotName }),
                          'Sandalwood handed over to Forest Depot; Custody Receipt PDF generated!'
                        )
                      }
                    >
                      Record Sandalwood Depot Handover
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              role === 'DFO' && (
                <div className="flex flex-wrap gap-2">
                  <input type="text" value={propertyMark} onChange={(e) => setPropertyMark(e.target.value)} placeholder="Property Mark" className="kkh-input px-3 h-9 font-mono" />
                  <input type="text" value={vehicleNo} onChange={(e) => setVehicleNo(e.target.value)} placeholder="Vehicle No" className="kkh-input px-3 h-9 font-mono" />
                  <Button
                    size="sm"
                    variant="accent"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () => api.issueTransitPermit(app._id, { propertyMark, vehicleNumber: vehicleNo }),
                        'Property Mark & Timber Transit Permit PDF + QR issued!'
                      )
                    }
                  >
                    Issue Timber Transit Permit
                  </Button>
                </div>
              )
            )}
          </div>
        )}

        {['TRANSIT_ISSUED', 'HANDED_OVER', 'REPLANTING_MONITORING'].includes(app.state) && (
          <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
            <select value={replantMonth} onChange={(e) => setReplantMonth(e.target.value)} className="kkh-input px-2.5 h-9 font-mono">
              <option value={3}>3-Month Check</option>
              <option value={6}>6-Month Check</option>
              <option value={12}>12-Month Final Check</option>
            </select>
            <input
              type="number"
              min="0"
              value={survivalCount}
              onChange={(e) => setSurvivalCount(e.target.value)}
              className="kkh-input w-24 px-2.5 h-9 font-mono"
              title="Surviving Saplings"
            />
            {['APPLICANT', 'LANDOWNER'].includes(role) && (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () => api.submitReplanting(app._id, { monthInterval: Number(replantMonth), survivalCount: Number(survivalCount), remarks: 'Geotagged sapling check submitted' }),
                    `${replantMonth}-month replanting photo check submitted.`
                  )
                }
              >
                Submit Sapling Survival Photo
              </Button>
            )}
            {['FRO', 'DFO'].includes(role) && (
              <Button
                size="sm"
                variant="accent"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () => api.verifyReplanting(app._id, { monthInterval: Number(replantMonth), remarks: 'Sapling survival verified on site.', releaseDepositAndClose: true }),
                    'Replanting verified, security deposit released & File CLOSED!'
                  )
                }
              >
                Verify Replanting, Release Deposit &amp; Close File
              </Button>
            )}
          </div>
        )}

        {/* SUB-COLLECTOR READ-ONLY OVERSIGHT PANEL */}
        {role === 'SUB_COLLECTOR' && (
          <div className="p-3 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD] space-y-2 text-xs">
            <div className="font-bold text-[#162A1B] flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-[#4A5D23]" />
              Sub-Collector Division Oversight (Read-Only on Decisions · Comment &amp; Escalate)
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                placeholder="Add division oversight comment or SLA escalation..."
                value={oversightText}
                onChange={(e) => setOversightText(e.target.value)}
                className="kkh-input flex-1 min-w-[220px] px-3 h-9"
              />
              <Button
                size="sm"
                variant="primary"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () => api.addOversightComment(app._id, { comment: oversightText || 'Flagged for priority compliance review.', escalated: true }),
                    'Sub-Collector oversight comment & escalation logged.'
                  )
                }
              >
                Post Escalation Comment
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* GRID OF DETAILS: TREES + CONSENTS + INSPECTION + ORDER QR + DOCUMENTS + TIMELINE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Applied Trees & Landowner Consents */}
          <div className="bg-white rounded-2xl border border-[#DCE3DD] p-5 space-y-3 text-xs shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
            <div className="font-bold text-sm text-[#111E15] flex items-center gap-2">
              <Trees className="w-4 h-4 text-[#4A5D23]" />
              <span>Applied Trees &amp; Frozen Consent Hash</span>
            </div>
            <div className="font-mono text-[10px] text-[#4F6258] break-all bg-[#F7F8F5] p-2 rounded-lg border border-[#DCE3DD]">
              treeListHash (SHA-256): {app.treeListHash}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(app.trees || []).map((t, i) => (
                <div key={i} className="p-2.5 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
                  <strong>#{t.treeNo} {t.species}</strong> · Count {t.count} · Girth {t.approxGirthCm} cm
                </div>
              ))}
            </div>
            {(consents?.length > 0 || nocs?.length > 0) && (
              <div className="pt-2 border-t border-[#DCE3DD] space-y-1.5">
                {consents.map((c) => (
                  <div key={c._id} className="flex items-center justify-between bg-[#F7F8F5] px-3 py-1.5 rounded-lg">
                    <span>Consent ({c.ownerName})</span>
                    <span className={`font-bold ${c.decision === 'VOIDED' ? 'text-[#A91101]' : 'text-[#15803D]'}`}>
                      {c.decision}
                    </span>
                  </div>
                ))}
                {nocs.map((n) => (
                  <div key={n._id} className="flex items-center justify-between bg-[#F7F8F5] px-3 py-1.5 rounded-lg">
                    <span>Co-Owner NOC ({n.coOwnerName})</span>
                    <span className={`font-bold ${n.status === 'VOIDED' ? 'text-[#A91101]' : 'text-[#15803D]'}`}>
                      {n.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Field Inspection, Enumeration & Red Mismatch Flag */}
          {inspection && (
            <div className="bg-white rounded-2xl border border-[#DCE3DD] p-5 space-y-3 text-xs shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[#111E15]">
                  Stage 3 · {inspection.reportFormName || 'Field Inspection & Enumeration'}
                </span>
                <span className="font-mono text-[11px] font-bold text-[#2E6F40]">
                  {inspection.recommendation}
                </span>
              </div>

              {inspection.mismatchDetected && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#A91101] text-[#A91101] space-y-1">
                  <div className="font-extrabold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> AUTO-FLAGGED ENUMERATION MISMATCH
                  </div>
                  {(inspection.mismatchDetails || []).map((m, idx) => (
                    <div key={idx}>• {m}</div>
                  ))}
                  {inspection.mismatchExplanation && (
                    <div className="text-[#111E15] font-semibold">
                      FRO Explanation: {inspection.mismatchExplanation}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1">
                {(inspection.enumerationItems || []).map((e, i) => (
                  <div key={i} className="flex justify-between p-2 rounded-lg bg-[#F7F8F5]">
                    <span><strong>#{e.treeNo}</strong> {e.species}</span>
                    <span className="font-mono">Girth {e.girthCm}cm · Height {e.heightM}m</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#DCE3DD] text-[11px]">
                <div className="p-2 rounded-lg bg-[#F7F8F5]">
                  FRO Mahazar: <strong>{inspection.mahazar?.froSigned ? 'SIGNED' : 'Pending'}</strong>
                </div>
                <div className="p-2 rounded-lg bg-[#F7F8F5]">
                  VAO Mahazar: <strong>{inspection.mahazar?.vaoSigned ? 'SIGNED' : 'Pending'}</strong>
                </div>
                <div className="p-2 rounded-lg bg-[#F7F8F5]">
                  Landowner: <strong>{inspection.mahazar?.landownerSigned ? 'SIGNED' : 'Pending'}</strong>
                </div>
              </div>
            </div>
          )}

          {/* Committee Meeting & Felling Wages (Role Restricted!) */}
          {committeeMeeting && (
            <div className="bg-white rounded-2xl border border-[#DCE3DD] p-5 space-y-2 text-xs shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
              <div className="font-bold text-sm text-[#111E15]">
                Stage 4 · District Hill Area Committee Agenda &amp; Resolution
              </div>
              <div>Agenda Date: <strong>{formatIst(committeeMeeting.agendaDate)}</strong></div>
              {(committeeMeeting.memberRemarks || []).map((m, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-[#F7F8F5]">
                  <strong>{m.memberName} ({m.department}):</strong> {m.remarks}
                  {m.soilConservationNote && <div>Soil Note: {m.soilConservationNote}</div>}
                </div>
              ))}
              {committeeMeeting.resolution && (
                <div className="p-2.5 rounded-lg bg-[#E8F7DF] border border-[#15803D]/30 font-semibold">
                  Resolution: {committeeMeeting.resolution.decision} — {committeeMeeting.resolution.minutes}
                </div>
              )}
            </div>
          )}

          {fellingLog && (
            <div className="bg-white rounded-2xl border border-[#DCE3DD] p-5 space-y-2.5 text-xs shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[#111E15]">Stage 6 · Felling Log &amp; Post-Felling Check</span>
                {fellingLog.unauthorizedTreesFlagged && (
                  <span className="px-2 py-0.5 rounded-full bg-[#A91101] text-white font-bold text-[10px]">
                    UNORDERED TREES FLAGGED
                  </span>
                )}
              </div>
              {fellingLog.unauthorizedTreesFlagged && (
                <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#A91101] text-[#A91101] font-semibold">
                  {(fellingLog.unauthorizedDetails || []).join(' | ')}
                </div>
              )}
              <div>
                Felled Count: <strong>{fellingLog.treesFelled?.length}</strong> · Workers: <strong>{fellingLog.workerCount}</strong>
              </div>
              {fellingLog.wages ? (
                <div className="p-2.5 rounded-lg bg-[#F7F8F5] border border-[#DCE3DD]">
                  <strong>Authorized Wage View:</strong>{' '}
                  {fellingLog.wages.map((w) => `${w.workerAlias}: INR ${w.wageInr}`).join(', ')}
                </div>
              ) : (
                <div className="p-2 rounded-lg bg-[#EFF2ED] text-[#4F6258] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Worker wage amounts strictly hidden for role {role}.
                </div>
              )}
              {transitPermit && (
                <div className="p-2.5 rounded-lg bg-[#E8F7DF] border border-[#15803D]/30">
                  <strong>{transitPermit.permitType}:</strong> {transitPermit.permitNumber} ({transitPermit.formType})
                </div>
              )}
              {replantingCheck && (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {replantingCheck.checks.map((c) => (
                    <div key={c.monthInterval} className="p-2 rounded-lg bg-[#F7F8F5] border border-[#DCE3DD]">
                      <div className="font-bold">{c.monthInterval}m Check</div>
                      <div className="text-[11px]">{c.status} ({c.survivalCount} saplings)</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Official Order QR + Document Vault + Full Timeline */}
        <div className="lg:col-span-5 space-y-5">
          {order && (
            <div className="bg-[#162A1B] text-white rounded-2xl p-5 flex items-center justify-between gap-4 shadow-[0_6px_18px_rgba(17,30,21,0.16)]">
              <div className="space-y-1.5 text-xs">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#74C365]">
                  Official Permit Order &amp; QR
                </div>
                <div className="text-base font-extrabold font-mono">{order.orderNumber}</div>
                <div className="text-white/80">
                  Authority: {order.sanctioningAuthorityName} ({order.sanctioningAuthorityRole})
                </div>
                <div className="text-white/75 text-[11px]">
                  Replanting: {order.replantingCount} saplings · Deposit: INR {order.securityDepositInr}
                </div>
              </div>
              <QrCodeBox
                value={`${window.location.origin}/verify/${order.orderNumber}`}
                size={96}
                label={order.orderNumber}
              />
            </div>
          )}

          {/* Document Vault */}
          <div className="bg-white rounded-2xl border border-[#DCE3DD] p-5 space-y-3 text-xs shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
            <div className="font-bold text-sm text-[#111E15] flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#4A5D23]" />
              <span>Official Document Vault (SHA-256 &amp; Versioned)</span>
            </div>
            {(documents || []).map((doc) => (
              <div key={doc._id} className="p-3 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-[#111E15] truncate">
                    {doc.docType} <span className="font-mono text-[10px] text-[#4A5D23]">v{doc.version}</span>
                  </div>
                  <div className="text-[10px] font-mono text-[#4F6258] truncate">
                    {doc.issuedByRole} · SHA256 {doc.fileHash.slice(0, 14)}... {doc.stageLocked ? '· LOCKED' : ''}
                  </div>
                </div>
                <a
                  href={withMediaToken(doc.fileUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg bg-[#162A1B] text-white text-[11px] font-semibold shrink-0"
                >
                  <Download className="w-3 h-3" /> PDF
                </a>
              </div>
            ))}
            {(!documents || documents.length === 0) && (
              <div className="text-[#4F6258]">No issued documents yet.</div>
            )}
          </div>

          {/* Complete File Timeline */}
          <div className="bg-white rounded-2xl border border-[#DCE3DD] p-5 space-y-3 text-xs shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
            <div className="font-bold text-sm text-[#111E15]">Stage Transition Timeline (IST)</div>
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {[...(app.timeline || [])].reverse().map((item, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-[#F7F8F5] border-l-4 border-l-[#4A5D23]">
                  <div className="flex items-center justify-between gap-2 font-bold text-[#162A1B]">
                    <span>{item.action}</span>
                    <span className="font-mono text-[10px] text-[#4F6258]">{formatIst(item.timestamp)}</span>
                  </div>
                  <div className="text-[11px] text-[#4F6258]">
                    {item.actorName} ({item.actorRole}) · {item.fromState ? `${item.fromState} → ` : ''}{item.toState}
                  </div>
                  {item.reason && <div className="mt-1 text-[#111E15]">{item.reason}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
