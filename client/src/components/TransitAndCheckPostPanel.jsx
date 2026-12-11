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
import Button from './ui/Button';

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
  const [scanError, setScanError] = useState('');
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
    setScanError('');
    if (application?.permit) {
      setLogCount(application.loadDetails?.logCount ?? application.permit.totalPermittedCount);
      setVolumeCuFt(application.loadDetails?.volumeCuFt ?? application.permit.maxVolumeCuFt);
    }
    if (application?.transitPass) {
      setCpSelect(application.transitPass.checkPostId || 'CP-01');
      setCheckPostId(application.transitPass.checkPostId || 'CP-01');
    }
    if (application?.loadDetails) {
      setVehicleReg(application.loadDetails.vehicleReg || 'TN-74-AZ-2048');
      setDriverName(application.loadDetails.driverName || 'S. Ganesan');
      setDriverLicense(application.loadDetails.driverLicense || 'TN74-20180044102');
      setDestination(application.loadDetails.destination || 'Authorized Timber Depot, Nagercoil');
    }
    if (application?.importExport) {
      setIeType(application.importExport.type || 'Export / Port Dispatch');
      setIeBill(application.importExport.customsOrBorderBillNo || '');
      setIeOrigin(application.importExport.originCertRef || '');
      setIePort(application.importExport.portOrBorder || '');
      setIeEvidence(application.importExport.destinationEvidence || '');
    }
  }, [
    application?.id,
    application?.permit?.permitNumber,
    application?.permit?.totalPermittedCount,
    application?.permit?.maxVolumeCuFt,
    application?.loadDetails?.loggedAt,
    application?.transitPass?.checkPostId,
    application?.importExport?.updatedAt,
  ]);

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
      setScanError('');
      onSelectApp(match.id);
    } else {
      setScanError(`No case or transit pass matching "${scanInput.trim()}"`);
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
    const targetTotal = Math.max(1, Number(logCount || 1));
    const baseSpecies = application.permit.permittedTrees || [];
    let remaining = targetTotal;
    const speciesBreakdown = baseSpecies.map((s, idx) => {
      if (idx === baseSpecies.length - 1) {
        return { species: s.species, logCount: Math.max(0, remaining) };
      }
      const allocated =
        idx === 0 && targetTotal > application.permit.totalPermittedCount
          ? s.count + (targetTotal - application.permit.totalPermittedCount)
          : Math.min(remaining, Number(s.count || 0));
      remaining -= allocated;
      return { species: s.species, logCount: allocated };
    }).filter((item) => item.logCount > 0);

    await onLogLoad(application.id, {
      logCount: targetTotal,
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
    <div className="space-y-4 animate-page-enter">
      {/* Executive Header, QR Scanner & Tabs */}
      <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] overflow-hidden">
        <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE3DD]">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#2E6F40]">
              Transit &amp; Check-Post Console
            </div>
            <h2 className="text-lg font-extrabold text-[#0F1F18] tracking-tight">
              Load Examination, QR Transit Pass &amp; Border Clearance
            </h2>
          </div>

          <div className="flex flex-col sm:items-end gap-1 w-full sm:w-auto">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                enterKeyHint="search"
                autoCapitalize="characters"
                autoCorrect="off"
                value={scanInput}
                onChange={(e) => {
                  setScanInput(e.target.value);
                  if (scanError) setScanError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleQuickScan();
                }}
                placeholder="Scan Pass ID (TP-KKH42-...) or TN-74-..."
                className="kkh-input px-3 h-9 sm:h-8 text-xs min-w-0 flex-1 sm:w-64 font-mono"
              />
              <Button variant="primary" size="sm" onClick={handleQuickScan} className="shrink-0">
                <QrCode className="w-3.5 h-3.5 text-[#74C365]" />
                <span>Lookup</span>
              </Button>
            </div>
            {scanError && (
              <span className="text-[11px] font-medium text-[#A91101]">{scanError}</span>
            )}
          </div>
        </div>

        <div className="px-4 sm:px-5 flex flex-wrap items-center justify-between bg-[#F7F8F5]">
          <div className="flex gap-1 overflow-x-auto no-scrollbar max-w-full">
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
                  className={`btn-tactile inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#0F291E] text-[#0F1F18] bg-white'
                      : 'border-transparent text-[#4F6258] hover:text-[#0F1F18] hover:bg-white/60'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#2E6F40]' : 'text-[#4F6258]'}`} />
                  {t.label}
                </button>
              );
            })}
          </div>
          {application && (
            <div className="text-[11px] font-mono text-[#0F291E] font-bold py-2">
              {application.id} · {application.applicantName}
            </div>
          )}
        </div>
      </div>

      {!application ? (
        <div className="bg-white p-10 rounded-2xl border border-[#DCE3DD] text-center text-sm text-[#4F6258]">
          Select an application from the Case Directory.
        </div>
      ) : !application.permit ? (
        <div className="bg-[#FEF3C7]/70 border border-[#F59E0B]/30 rounded-2xl p-5 text-xs text-[#92400E] flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0" />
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
              className={`rounded-2xl border-2 p-5 shadow-[0_1px_2px_rgba(17,30,21,0.05)] ${
                comparison.status === 'CRITICAL_DISCREPANCY'
                  ? 'bg-[#FEF2F2] border-[#A91101] text-[#7F0D01]'
                  : comparison.status === 'WARNING'
                    ? 'bg-[#FEF3C7]/75 border-[#B45309] text-[#78350F]'
                    : 'bg-[#E8F7DF] border-[#15803D] text-[#162A1B]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-extrabold text-sm">
                  {comparison.status === 'COMPLIANT' ? (
                    <CheckCircle2 className="w-5 h-5 text-[#15803D]" />
                  ) : comparison.status === 'WARNING' ? (
                    <AlertTriangle className="w-5 h-5 text-[#B45309]" />
                  ) : (
                    <ShieldAlert className="w-5 h-5 text-[#A91101]" />
                  )}
                  AI Load vs. Permit Comparator: {comparison.status.replace(/_/g, ' ')}
                </div>
                <span className="font-mono text-xs font-bold tabular-nums">
                  Confidence: {comparison.confidence}%
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 text-xs">
                <div className="bg-white p-3 rounded-xl border border-[#DCE3DD]">
                  <div className="text-[10px] text-[#4F6258] font-bold uppercase">Permitted Trees</div>
                  <div className="font-extrabold text-sm text-[#0F1F18] tabular-nums mt-0.5">
                    {comparison.permittedCount} trees
                  </div>
                </div>
                <div className="bg-white p-3 rounded-xl border border-[#DCE3DD]">
                  <div className="text-[10px] text-[#4F6258] font-bold uppercase">Logged Load Count</div>
                  <div
                    className={`font-extrabold text-sm tabular-nums mt-0.5 ${
                      comparison.loadedLogs > comparison.permittedCount ? 'text-[#A91101]' : 'text-[#111E15]'
                    }`}
                  >
                    {comparison.loadedLogs} logs
                  </div>
                </div>
                <div className="bg-white p-3 rounded-xl border border-[#DCE3DD]">
                  <div className="text-[10px] text-[#4F6258] font-bold uppercase">Volume vs Ceiling</div>
                  <div className="font-extrabold text-sm text-[#0F1F18] tabular-nums mt-0.5">
                    {comparison.loadedVolumeCuFt} / {comparison.permittedVolumeCuFt} cu.ft (
                    {comparison.volumeVariancePct > 0 ? '+' : ''}
                    {comparison.volumeVariancePct}%)
                  </div>
                </div>
                <div className="bg-white p-3 rounded-xl border border-[#DCE3DD]">
                  <div className="text-[10px] text-[#4F6258] font-bold uppercase">Species Match</div>
                  <div className="font-extrabold text-sm text-[#0F1F18] mt-0.5">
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
                className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3DD] pb-2.5">
                  <h3 className="text-sm font-bold text-[#0F1F18] flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-[#2E6F40]" />
                    Site Load Examination &amp; Dispatch
                  </h3>
                  <div className="flex gap-1.5">
                    <Button variant="subtle" size="xs" pill onClick={fillCompliantLoad}>
                      Fill Compliant
                    </Button>
                    <Button variant="dangerSoft" size="xs" pill onClick={fillExcessDiscrepancy}>
                      Simulate +4 Overload
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4F6258] mb-0.5">
                      Loaded Log Count
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={logCount}
                      onChange={(e) => setLogCount(e.target.value)}
                      className="kkh-input w-full px-2.5 h-9 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4F6258] mb-0.5">
                      Timber Volume (cu.ft)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={volumeCuFt}
                      onChange={(e) => setVolumeCuFt(e.target.value)}
                      className="kkh-input w-full px-2.5 h-9 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4F6258] mb-0.5">
                      Vehicle Registration
                    </label>
                    <input
                      type="text"
                      value={vehicleReg}
                      onChange={(e) => setVehicleReg(e.target.value)}
                      className="kkh-input w-full px-2.5 h-9 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4F6258] mb-0.5">
                      Check-Post Route
                    </label>
                    <select
                      value={checkPostId}
                      onChange={(e) => setCheckPostId(e.target.value)}
                      className="kkh-input w-full px-2.5 h-9"
                    >
                      {(reference?.checkPosts || []).map((cp) => (
                        <option key={cp.id} value={cp.id}>
                          {cp.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4F6258] mb-0.5">
                      Driver Name
                    </label>
                    <input
                      type="text"
                      value={driverName}
                      onChange={(e) => setDriverName(e.target.value)}
                      className="kkh-input w-full px-2.5 h-9"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4F6258] mb-0.5">
                      Driver License No.
                    </label>
                    <input
                      type="text"
                      value={driverLicense}
                      onChange={(e) => setDriverLicense(e.target.value)}
                      className="kkh-input w-full px-2.5 h-9 font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#4F6258] mb-0.5">
                      Destination Sawmill / Depot / Port
                    </label>
                    <input
                      type="text"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      className="kkh-input w-full px-2.5 h-9"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="btn-tactile inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F291E] bg-[#EFF2ED] hover:bg-[#E2E8E2] border border-[#DCE3DD] px-3 h-8 rounded-[10px] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Attach Load Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLoadPhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <Button type="submit" variant="primary" size="md" disabled={busy}>
                    Run AI Load Check &amp; Issue Transit Pass
                  </Button>
                </div>
              </form>

              {/* Digital Transit Pass & Simulated Live GPS Route */}
              <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#DCE3DD] pb-2.5">
                  <h3 className="text-sm font-bold text-[#0F1F18] flex items-center gap-1.5">
                    <Navigation className="w-4 h-4 text-[#2E6F40]" />
                    Digital Transit Pass &amp; Live GPS Route
                  </h3>
                  {transitPass && (
                    <span className="font-mono text-xs font-bold text-[#0F291E] bg-[#EFF2ED] px-2.5 py-0.5 rounded-md border border-[#DCE3DD]">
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
                          <span className="text-[#4F6258]">Vehicle &amp; Driver:</span>{' '}
                          <strong className="font-mono text-[#0F1F18]">
                            {application.loadDetails?.vehicleReg}
                          </strong>{' '}
                          ({application.loadDetails?.driverName})
                        </div>
                        <div>
                          <span className="text-[#4F6258]">Origin:</span>{' '}
                          <strong>{transitPass.origin}</strong>
                        </div>
                        <div>
                          <span className="text-[#4F6258]">Check-Post:</span>{' '}
                          <strong>{transitPass.checkPostName}</strong>
                        </div>
                        <div>
                          <span className="text-[#4F6258]">Destination:</span>{' '}
                          <strong>{transitPass.destination}</strong>
                        </div>
                        <div className="font-mono text-[11px] text-[#15803D] font-semibold flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" /> Live Ping: {transitPass.currentGps}
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#F7F8F5] border border-[#DCE3DD] rounded-xl p-3">
                      <div className="text-[10px] font-bold uppercase text-[#4F6258] mb-2">
                        Kanniyakumari Corridor GPS Telemetry ({transitPass.routeProgressPct}% complete)
                      </div>
                      <svg viewBox="0 0 420 68" className="w-full h-16">
                        <line
                          x1="30"
                          y1="26"
                          x2="390"
                          y2="26"
                          stroke="#DCE3DD"
                          strokeWidth="4"
                          strokeLinecap="round"
                        />
                        <line
                          x1="30"
                          y1="26"
                          x2={30 + (360 * transitPass.routeProgressPct) / 100}
                          y2="26"
                          stroke={comparison?.status === 'CRITICAL_DISCREPANCY' ? '#A91101' : '#15803D'}
                          strokeWidth="4"
                          strokeLinecap="round"
                        />
                        <circle cx="30" cy="26" r="7" fill="#162A1B" />
                        <circle cx="220" cy="26" r="7" fill="#B45309" />
                        <circle cx="390" cy="26" r="7" fill="#162A1B" />
                        <circle
                          cx={30 + (360 * transitPass.routeProgressPct) / 100}
                          cy="26"
                          r="9"
                          fill={comparison?.status === 'CRITICAL_DISCREPANCY' ? '#A91101' : '#4A5D23'}
                          stroke="#162A1B"
                          strokeWidth="2"
                        />
                        <text x="12" y="52" fontSize="9" fill="#0F1F18" fontWeight="600">
                          Cutting Site
                        </text>
                        <text x="180" y="52" fontSize="9" fill="#B45309" fontWeight="700">
                          Check-Post Gate
                        </text>
                        <text x="342" y="52" fontSize="9" fill="#0F1F18" fontWeight="600">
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
                  <div className="py-12 text-center text-xs text-[#4F6258]">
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
              <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#0F1F18] border-b border-[#DCE3DD] pb-2.5">
                  Check-Post &amp; Transit Inspector Verification Desk
                </h3>
                {application.checkPostVerification && (
                  <div className="p-3 rounded-xl bg-[#E8F7DF] border border-[#15803D]/25 text-xs text-[#0F291E]">
                    <strong>Latest Gate Log:</strong> {application.checkPostVerification.status} at{' '}
                    {application.checkPostVerification.checkPostName} by{' '}
                    {application.checkPostVerification.inspectorName}
                    <div className="text-[#4F6258] mt-0.5">
                      {application.checkPostVerification.remarks}
                    </div>
                  </div>
                )}

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4F6258] mb-1">
                      Inspecting Check-Post
                    </label>
                    <select
                      value={cpSelect}
                      onChange={(e) => setCpSelect(e.target.value)}
                      className="kkh-input w-full px-3 h-9"
                    >
                      {(reference?.checkPosts || []).map((cp) => (
                        <option key={cp.id} value={cp.id}>
                          {cp.name} — {cp.officer}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4F6258] mb-1">
                      Gate Inspection Remarks
                    </label>
                    <textarea
                      rows={3}
                      value={cpRemarks}
                      onChange={(e) => setCpRemarks(e.target.value)}
                      placeholder="Physical log count tally, seal number, or violation findings..."
                      className="kkh-input w-full px-3 py-2"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={busy || !transitPass}
                      onClick={() =>
                        onVerifyCheckPost(application.id, {
                          status: 'CLEARED',
                          checkPostId: cpSelect,
                          remarks: cpRemarks || 'Load matched permit; cleared to proceed.',
                        })
                      }
                    >
                      Mark Cleared
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy || !transitPass}
                      onClick={() =>
                        onVerifyCheckPost(application.id, {
                          status: 'DETAINED',
                          checkPostId: cpSelect,
                          remarks: cpRemarks || 'Vehicle detained for timber scaling.',
                        })
                      }
                    >
                      Detain for Inspection
                    </Button>
                    <Button
                      variant="dangerSoft"
                      size="sm"
                      disabled={busy || !transitPass}
                      onClick={() =>
                        onVerifyCheckPost(application.id, {
                          status: 'FLAGGED',
                          checkPostId: cpSelect,
                          remarks: cpRemarks || 'Violation flagged at check-post.',
                        })
                      }
                    >
                      Flag Violation
                    </Button>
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
                className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-[#0F1F18] flex items-center gap-1.5 border-b border-[#DCE3DD] pb-2.5">
                  <Ship className="w-4 h-4 text-[#2E6F40]" />
                  Import / Export &amp; Port / Border Clearance
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4F6258] mb-0.5">
                      Movement Type
                    </label>
                    <select
                      value={ieType}
                      onChange={(e) => setIeType(e.target.value)}
                      className="kkh-input w-full px-2.5 h-9"
                    >
                      <option>Export / Port Dispatch</option>
                      <option>Interstate Transit (TN-KL)</option>
                      <option>Timber Import Clearance</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4F6258] mb-0.5">
                      Customs / Port Bill No.
                    </label>
                    <input
                      type="text"
                      value={ieBill}
                      onChange={(e) => setIeBill(e.target.value)}
                      className="kkh-input w-full px-2.5 h-9 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4F6258] mb-0.5">
                      Certificate of Origin Ref
                    </label>
                    <input
                      type="text"
                      value={ieOrigin}
                      onChange={(e) => setIeOrigin(e.target.value)}
                      className="kkh-input w-full px-2.5 h-9 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4F6258] mb-0.5">
                      Port / Border Gate
                    </label>
                    <input
                      type="text"
                      value={iePort}
                      onChange={(e) => setIePort(e.target.value)}
                      className="kkh-input w-full px-2.5 h-9"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#4F6258] mb-0.5">
                      Destination Delivery / Weighbridge Evidence
                    </label>
                    <input
                      type="text"
                      value={ieEvidence}
                      onChange={(e) => setIeEvidence(e.target.value)}
                      className="kkh-input w-full px-2.5 h-9"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <Button type="submit" variant="primary" size="md" disabled={busy}>
                    Attach Customs &amp; Origin Docs
                  </Button>
                </div>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}
