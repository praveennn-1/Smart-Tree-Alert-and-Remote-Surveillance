import React, { useState, useEffect } from 'react';
import {
  Truck,
  AlertTriangle,
  CheckCircle2,
  QrCode,
  MapPin,
  Ship,
  ShieldAlert,
  Navigation,
  Upload,
  Scale,
} from 'lucide-react';
import QrCodeBox from './QrCodeBox';
import GeoTreePhoto from './GeoTreePhoto';

export default function TransitAndCheckPostPanel({
  application,
  allApplications,
  reference,
  onSelectApp,
  onLogLoad,
  onVerifyCheckPost,
  onSaveImportExport,
  busy,
}) {
  const [tab, setTab] = useState('TRANSIT'); // TRANSIT | GATE
  const [scanInput, setScanInput] = useState('');
  const [vehicleReg, setVehicleReg] = useState('TN-74-AZ-2048');
  const [driverName, setDriverName] = useState('S. Ganesan');
  const [driverLicense, setDriverLicense] = useState('TN74-20180044102');
  const [destination, setDestination] = useState('Authorized Timber Depot, Nagercoil');
  const [checkPostId, setCheckPostId] = useState('CP-01');
  const [logCount, setLogCount] = useState(10);
  const [volumeCuFt, setVolumeCuFt] = useState(120);
  const [loadPhoto, setLoadPhoto] = useState(null);

  const [cpRemarks, setCpRemarks] = useState('');
  const [cpSelect, setCpSelect] = useState('CP-01');

  const [ieType, setIeType] = useState('Export / Port Dispatch');
  const [ieBill, setIeBill] = useState('SB-COLACHEL-2026-8821');
  const [ieOrigin, setIeOrigin] = useState('COO-TN-KK-2026');
  const [iePort, setIePort] = useState('Colachel Port Customs Gate');
  const [ieEvidence, setIeEvidence] = useState('Port Weighbridge Slip & Customs Seal Attached');

  useEffect(() => {
    if (application?.permit) {
      setLogCount(application.permit.totalPermittedCount);
      setVolumeCuFt(application.permit.maxVolumeCuFt);
    }
    if (application?.transitPass) {
      setCpSelect(application.transitPass.checkPostId || 'CP-01');
    }
    if (application?.importExport) {
      setIeType(application.importExport.type || 'Export / Port Dispatch');
      setIeBill(application.importExport.customsOrBorderBillNo || '');
      setIeOrigin(application.importExport.originCertRef || '');
      setIePort(application.importExport.portOrBorder || '');
      setIeEvidence(application.importExport.destinationEvidence || '');
    }
  }, [application?.id]);

  function handleQuickScan() {
    const q = scanInput.trim().toUpperCase();
    if (!q) return;
    const match = allApplications.find(
      (a) =>
        a.id.toUpperCase() === q ||
        a.transitPass?.passId?.toUpperCase() === q ||
        a.loadDetails?.vehicleReg?.toUpperCase() === q
    );
    if (match) {
      onSelectApp(match.id);
    }
  }

  function handleLoadPhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setLoadPhoto({
        id: `LD-UP-${Date.now().toString().slice(-4)}`,
        label: file.name,
        dataUrl: reader.result,
        gps: '8.2456° N, 77.3198° E',
        timestamp: new Date().toISOString(),
      });
    };
    reader.readAsDataURL(file);
  }

  function fillCompliantLoad() {
    if (!application?.permit) return;
    setLogCount(application.permit.totalPermittedCount);
    setVolumeCuFt(application.permit.maxVolumeCuFt);
  }

  function fillExcessDiscrepancy() {
    if (!application?.permit) return;
    setLogCount(application.permit.totalPermittedCount + 4);
    setVolumeCuFt(Number((application.permit.maxVolumeCuFt * 1.24).toFixed(1)));
  }

  async function submitLoad(e) {
    e.preventDefault();
    if (!application?.permit) return;
    const baseSpecies = application.permit.permittedTrees || [];
    const speciesBreakdown = baseSpecies.map((s, idx) => ({
      species: s.species,
      logCount:
        idx === 0
          ? Math.max(1, Number(logCount) - baseSpecies.slice(1).reduce((a, b) => a + b.count, 0))
          : s.count,
    }));

    await onLogLoad(application.id, {
      logCount: Number(logCount),
      volumeCuFt: Number(volumeCuFt),
      speciesBreakdown,
      vehicleReg,
      driverName,
      driverLicense,
      destination,
      checkPostId,
      loadPhotos: loadPhoto ? [loadPhoto] : undefined,
    });
  }

  const comparison = application?.loadComparison;
  const transitPass = application?.transitPass;

  return (
    <div className="space-y-4">
      {/* Executive Header, QR Scanner & Tabs */}
      <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs overflow-hidden">
        <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#D4CBB6]/70">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#55643D]">
              Transit &amp; Check-Post Console
            </div>
            <h2 className="text-lg font-extrabold text-[#1E281B]">
              Load Examination, QR Transit Pass &amp; Border Clearance
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              placeholder="Scan Pass ID (TP-KKH42-2026-0103) or TN-74-..."
              className="px-3 py-1.5 text-xs bg-white border border-[#D4CBB6] rounded-lg w-60 font-mono"
            />
            <button
              type="button"
              onClick={handleQuickScan}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3B492C] hover:bg-[#2A3623] text-[#FBF9F4] text-xs font-bold cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-[#D9C598]" /> Lookup Pass
            </button>
          </div>
        </div>

        <div className="px-5 flex flex-wrap items-center justify-between bg-[#F5F1E8]">
          <div className="flex gap-1">
            {[
              { id: 'TRANSIT', label: 'Load Check & QR Transit Pass', icon: Scale },
              { id: 'GATE', label: 'Check-Post Gate & Customs Export', icon: Ship },
            ].map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
                    active
                      ? 'border-[#6F422B] text-[#1E281B] bg-[#FBF9F4]'
                      : 'border-transparent text-[#55643D] hover:text-[#1E281B] hover:bg-[#FBF9F4]/60'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#6F422B]' : 'text-[#55643D]'}`} />
                  {t.label}
                </button>
              );
            })}
          </div>
          {application && (
            <div className="text-[11px] font-mono text-[#3B492C] font-bold py-2">
              {application.id} · {application.applicantName}
            </div>
          )}
        </div>
      </div>

      {!application ? (
        <div className="bg-[#FBF9F4] p-10 rounded-xl border border-[#D4CBB6] text-center text-sm text-[#55643D]">
          Select an application from the Case Directory.
        </div>
      ) : !application.permit ? (
        <div className="bg-[#6F422B]/10 border border-[#6F422B]/35 rounded-xl p-5 text-xs text-[#5A3421] flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-[#6F422B] shrink-0" />
          <div>
            <strong>Cutting Permit Not Yet Issued for {application.id}</strong>
            <p className="mt-1">
              Current stage is <strong>{application.status.replace(/_/g, ' ')}</strong>. Switch to{' '}
              <strong>Officials</strong> to issue the permit, or select{' '}
              <strong>KKH42-2026-0103</strong> (In Transit / Flagged) or{' '}
              <strong>KKH42-2026-0104</strong> (Cleared) in the directory.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* AI Load vs. Permit Comparator Verdict */}
          {comparison && (
            <div
              className={`rounded-xl border-2 p-4 shadow-xs ${
                comparison.status === 'CRITICAL_DISCREPANCY'
                  ? 'bg-[#6F422B]/12 border-[#6F422B] text-[#4E2815]'
                  : comparison.status === 'WARNING'
                    ? 'bg-[#EAE3D2] border-[#6F422B]/60 text-[#1E281B]'
                    : 'bg-[#EAE3D2]/80 border-[#3B492C] text-[#1E281B]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-extrabold text-sm">
                  {comparison.status === 'COMPLIANT' ? (
                    <CheckCircle2 className="w-5 h-5 text-[#3B492C]" />
                  ) : (
                    <ShieldAlert className="w-5 h-5 text-[#6F422B]" />
                  )}
                  AI Load vs. Permit Comparator: {comparison.status.replace(/_/g, ' ')}
                </div>
                <span className="font-mono text-xs font-bold tabular-nums">
                  Confidence: {comparison.confidence}%
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 text-xs">
                <div className="bg-white/85 p-2.5 rounded-lg border border-black/10">
                  <div className="text-[10px] text-slate-500 uppercase">Permitted Trees</div>
                  <div className="font-extrabold text-sm tabular-nums">
                    {comparison.permittedCount} trees
                  </div>
                </div>
                <div className="bg-white/85 p-2.5 rounded-lg border border-black/10">
                  <div className="text-[10px] text-slate-500 uppercase">Logged Load Count</div>
                  <div
                    className={`font-extrabold text-sm tabular-nums ${
                      comparison.loadedLogs > comparison.permittedCount ? 'text-[#6F422B]' : ''
                    }`}
                  >
                    {comparison.loadedLogs} logs
                  </div>
                </div>
                <div className="bg-white/85 p-2.5 rounded-lg border border-black/10">
                  <div className="text-[10px] text-slate-500 uppercase">Volume vs Ceiling</div>
                  <div className="font-extrabold text-sm tabular-nums">
                    {comparison.loadedVolumeCuFt} / {comparison.permittedVolumeCuFt} cu.ft (
                    {comparison.volumeVariancePct > 0 ? '+' : ''}
                    {comparison.volumeVariancePct}%)
                  </div>
                </div>
                <div className="bg-white/85 p-2.5 rounded-lg border border-black/10">
                  <div className="text-[10px] text-slate-500 uppercase">Species Match</div>
                  <div className="font-extrabold text-sm">
                    {comparison.speciesMatch ? '100% Match' : 'Mismatch Detected'}
                  </div>
                </div>
              </div>

              {comparison.anomalies?.length > 0 && (
                <ul className="mt-3 space-y-1 text-xs font-semibold">
                  {comparison.anomalies.map((a, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span>•</span>
                      <span>{a.message}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-2 text-[11px] opacity-80 italic">{comparison.disclaimer}</div>
            </div>
          )}

          {tab === 'TRANSIT' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Load Details Form */}
              <form
                onSubmit={submitLoad}
                className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4CBB6]/70 pb-2.5">
                  <h3 className="text-sm font-bold text-[#1E281B] flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-[#55643D]" />
                    Site Load Examination &amp; Dispatch
                  </h3>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={fillCompliantLoad}
                      className="text-[10px] px-2 py-0.5 rounded bg-[#EAE3D2] text-[#2A3623] border border-[#7C8A62] font-semibold cursor-pointer"
                    >
                      Fill Compliant
                    </button>
                    <button
                      type="button"
                      onClick={fillExcessDiscrepancy}
                      className="text-[10px] px-2 py-0.5 rounded bg-[#6F422B]/15 text-[#6F422B] border border-[#6F422B]/40 font-semibold cursor-pointer"
                    >
                      Simulate +4 Overload
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#55643D] mb-0.5">
                      Loaded Log Count
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={logCount}
                      onChange={(e) => setLogCount(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-[#D4CBB6] bg-[#F5F1E8] rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#55643D] mb-0.5">
                      Timber Volume (cu.ft)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={volumeCuFt}
                      onChange={(e) => setVolumeCuFt(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-[#D4CBB6] bg-[#F5F1E8] rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#55643D] mb-0.5">
                      Vehicle Registration
                    </label>
                    <input
                      type="text"
                      value={vehicleReg}
                      onChange={(e) => setVehicleReg(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-[#D4CBB6] bg-[#F5F1E8] rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#55643D] mb-0.5">
                      Check-Post Route
                    </label>
                    <select
                      value={checkPostId}
                      onChange={(e) => setCheckPostId(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-[#D4CBB6] rounded-lg bg-[#F5F1E8]"
                    >
                      {(reference?.checkPosts || []).map((cp) => (
                        <option key={cp.id} value={cp.id}>
                          {cp.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#55643D] mb-0.5">
                      Driver Name
                    </label>
                    <input
                      type="text"
                      value={driverName}
                      onChange={(e) => setDriverName(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-[#D4CBB6] bg-[#F5F1E8] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#55643D] mb-0.5">
                      Driver License No.
                    </label>
                    <input
                      type="text"
                      value={driverLicense}
                      onChange={(e) => setDriverLicense(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-[#D4CBB6] bg-[#F5F1E8] rounded-lg font-mono"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[11px] font-semibold text-[#55643D] mb-0.5">
                      Destination Sawmill / Depot / Port
                    </label>
                    <input
                      type="text"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-[#D4CBB6] bg-[#F5F1E8] rounded-lg"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B492C] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> Attach Load Photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLoadPhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-lg bg-[#3B492C] hover:bg-[#2A3623] text-[#FBF9F4] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Run AI Load Check &amp; Issue Transit Pass
                  </button>
                </div>
              </form>

              {/* Digital Transit Pass & Simulated Live GPS Route */}
              <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#D4CBB6]/70 pb-2.5">
                  <h3 className="text-sm font-bold text-[#1E281B] flex items-center gap-1.5">
                    <Navigation className="w-4 h-4 text-[#6F422B]" />
                    Digital Transit Pass &amp; Live GPS Route
                  </h3>
                  {transitPass && (
                    <span className="font-mono text-xs font-bold text-[#2A3623] bg-[#EAE3D2] px-2 py-0.5 rounded border border-[#D4CBB6]">
                      {transitPass.passId}
                    </span>
                  )}
                </div>

                {transitPass ? (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row gap-4 items-center">
                      <QrCodeBox
                        size={112}
                        label={transitPass.passId}
                        value={JSON.stringify({
                          passId: transitPass.passId,
                          permit: application.permit.permitNumber,
                          vehicle: application.loadDetails?.vehicleReg,
                          logs: application.loadDetails?.logCount,
                          aiStatus: comparison?.status,
                        })}
                      />
                      <div className="text-xs space-y-1 flex-1">
                        <div>
                          <span className="text-slate-500">Vehicle &amp; Driver:</span>{' '}
                          <strong className="font-mono">{application.loadDetails?.vehicleReg}</strong>{' '}
                          ({application.loadDetails?.driverName})
                        </div>
                        <div>
                          <span className="text-slate-500">Origin:</span>{' '}
                          <strong>{transitPass.origin}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Check-Post:</span>{' '}
                          <strong>{transitPass.checkPostName}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Destination:</span>{' '}
                          <strong>{transitPass.destination}</strong>
                        </div>
                        <div className="font-mono text-[11px] text-[#3B492C] flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" /> Live Ping: {transitPass.currentGps}
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#F5F1E8] border border-[#D4CBB6] rounded-lg p-3">
                      <div className="text-[10px] font-bold uppercase text-[#55643D] mb-2">
                        Kanniyakumari Corridor GPS Telemetry ({transitPass.routeProgressPct}% complete)
                      </div>
                      <svg viewBox="0 0 420 68" className="w-full h-16">
                        <line
                          x1="30"
                          y1="26"
                          x2="390"
                          y2="26"
                          stroke="#D4CBB6"
                          strokeWidth="4"
                          strokeLinecap="round"
                        />
                        <line
                          x1="30"
                          y1="26"
                          x2={30 + (360 * transitPass.routeProgressPct) / 100}
                          y2="26"
                          stroke={comparison?.status === 'CRITICAL_DISCREPANCY' ? '#6F422B' : '#3B492C'}
                          strokeWidth="4"
                          strokeLinecap="round"
                        />
                        <circle cx="30" cy="26" r="7" fill="#2A3623" />
                        <circle cx="220" cy="26" r="7" fill="#6F422B" />
                        <circle cx="390" cy="26" r="7" fill="#2A3623" />
                        <circle
                          cx={30 + (360 * transitPass.routeProgressPct) / 100}
                          cy="26"
                          r="9"
                          fill={comparison?.status === 'CRITICAL_DISCREPANCY' ? '#6F422B' : '#7C8A62'}
                          stroke="#FBF9F4"
                          strokeWidth="2"
                        />
                        <text x="12" y="52" fontSize="9" fill="#1E281B" fontWeight="600">
                          Cutting Site
                        </text>
                        <text x="180" y="52" fontSize="9" fill="#6F422B" fontWeight="700">
                          Check-Post Gate
                        </text>
                        <text x="342" y="52" fontSize="9" fill="#1E281B" fontWeight="600">
                          Destination
                        </text>
                      </svg>
                    </div>

                    {application.loadDetails?.loadPhotos?.[0] && (
                      <GeoTreePhoto
                        photo={application.loadDetails.loadPhotos[0]}
                        compact
                        showDetections={false}
                      />
                    )}
                  </div>
                ) : (
                  <div className="py-12 text-center text-xs text-slate-500">
                    Log load details on the left to generate a QR Digital Transit Pass &amp; Live GPS
                    route.
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'GATE' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Check-Post Officer Verification */}
              <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#1E281B] border-b border-[#D4CBB6]/70 pb-2.5">
                  Check-Post &amp; Transit Inspector Verification Desk
                </h3>
                {application.checkPostVerification && (
                  <div className="p-3 rounded-lg bg-[#EAE3D2]/70 border border-[#7C8A62] text-xs">
                    <strong>Latest Gate Log:</strong> {application.checkPostVerification.status} at{' '}
                    {application.checkPostVerification.checkPostName} by{' '}
                    {application.checkPostVerification.inspectorName}
                    <div className="text-slate-600 mt-0.5">
                      {application.checkPostVerification.remarks}
                    </div>
                  </div>
                )}

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#55643D] mb-1">
                      Inspecting Check-Post
                    </label>
                    <select
                      value={cpSelect}
                      onChange={(e) => setCpSelect(e.target.value)}
                      className="w-full px-3 py-2 border border-[#D4CBB6] rounded-lg bg-[#F5F1E8]"
                    >
                      {(reference?.checkPosts || []).map((cp) => (
                        <option key={cp.id} value={cp.id}>
                          {cp.name} — {cp.officer}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#55643D] mb-1">
                      Gate Inspection Remarks
                    </label>
                    <textarea
                      rows={3}
                      value={cpRemarks}
                      onChange={(e) => setCpRemarks(e.target.value)}
                      placeholder="Physical log count tally, seal number, or violation findings..."
                      className="w-full px-3 py-2 border border-[#D4CBB6] bg-[#F5F1E8] rounded-lg"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy || !transitPass}
                      onClick={() =>
                        onVerifyCheckPost(application.id, {
                          status: 'CLEARED',
                          checkPostId: cpSelect,
                          remarks: cpRemarks || 'Load matched permit; cleared to proceed.',
                        })
                      }
                      className="px-3.5 py-2 rounded-lg bg-[#3B492C] hover:bg-[#2A3623] text-[#FBF9F4] font-bold cursor-pointer disabled:opacity-50"
                    >
                      Mark Cleared
                    </button>
                    <button
                      type="button"
                      disabled={busy || !transitPass}
                      onClick={() =>
                        onVerifyCheckPost(application.id, {
                          status: 'DETAINED',
                          checkPostId: cpSelect,
                          remarks: cpRemarks || 'Vehicle detained for timber scaling.',
                        })
                      }
                      className="px-3.5 py-2 rounded-lg bg-[#EAE3D2] hover:bg-[#D4CBB6] text-[#1E281B] font-bold cursor-pointer disabled:opacity-50"
                    >
                      Detain for Inspection
                    </button>
                    <button
                      type="button"
                      disabled={busy || !transitPass}
                      onClick={() =>
                        onVerifyCheckPost(application.id, {
                          status: 'FLAGGED',
                          checkPostId: cpSelect,
                          remarks: cpRemarks || 'Violation flagged at check-post.',
                        })
                      }
                      className="px-3.5 py-2 rounded-lg bg-[#6F422B]/15 hover:bg-[#6F422B]/25 text-[#6F422B] font-bold cursor-pointer disabled:opacity-50"
                    >
                      Flag Violation
                    </button>
                  </div>
                </div>
              </div>

              {/* Import / Export & Port/Border Clearance */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSaveImportExport(application.id, {
                    type: ieType,
                    customsOrBorderBillNo: ieBill,
                    originCertRef: ieOrigin,
                    portOrBorder: iePort,
                    destinationEvidence: ieEvidence,
                    status: 'VERIFIED',
                  });
                }}
                className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-[#1E281B] flex items-center gap-1.5 border-b border-[#D4CBB6]/70 pb-2.5">
                  <Ship className="w-4 h-4 text-[#6F422B]" />
                  Import / Export &amp; Port / Border Clearance
                </h3>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#55643D] mb-0.5">
                      Movement Type
                    </label>
                    <select
                      value={ieType}
                      onChange={(e) => setIeType(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-[#D4CBB6] rounded-lg bg-[#F5F1E8]"
                    >
                      <option>Export / Port Dispatch</option>
                      <option>Interstate Transit (TN-KL)</option>
                      <option>Timber Import Clearance</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#55643D] mb-0.5">
                      Customs / Port Bill No.
                    </label>
                    <input
                      type="text"
                      value={ieBill}
                      onChange={(e) => setIeBill(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-[#D4CBB6] bg-[#F5F1E8] rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#55643D] mb-0.5">
                      Certificate of Origin Ref
                    </label>
                    <input
                      type="text"
                      value={ieOrigin}
                      onChange={(e) => setIeOrigin(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-[#D4CBB6] bg-[#F5F1E8] rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#55643D] mb-0.5">
                      Port / Border Gate
                    </label>
                    <input
                      type="text"
                      value={iePort}
                      onChange={(e) => setIePort(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-[#D4CBB6] bg-[#F5F1E8] rounded-lg"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[11px] font-semibold text-[#55643D] mb-0.5">
                      Destination Delivery / Weighbridge Evidence
                    </label>
                    <input
                      type="text"
                      value={ieEvidence}
                      onChange={(e) => setIeEvidence(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-[#D4CBB6] bg-[#F5F1E8] rounded-lg"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-lg bg-[#6F422B] hover:bg-[#5A3421] text-[#FBF9F4] text-xs font-bold cursor-pointer"
                  >
                    Attach Customs &amp; Origin Docs
                  </button>
                </div>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}
