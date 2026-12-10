import React, { useState } from 'react';
import {
  FileText,
  Upload,
  Plus,
  Trash2,
  MapPin,
  Camera,
  CheckCircle2,
  Send,
  Sparkles,
  Cpu,
  HardHat,
  FilePlus2,
} from 'lucide-react';
import GeoTreePhoto from './GeoTreePhoto';
import AiTreeAnalyzerCard from './AiTreeAnalyzerCard';
import WorkerDbtPanel from './WorkerDbtPanel';

const DOC_TEMPLATES = {
  'Individual Citizen': [
    { type: 'ID Proof (Aadhaar / Voter ID)', placeholder: 'AADHAAR-XXXX-5521' },
    { type: 'Patta / Chitta Land Ownership', placeholder: 'PATTA-KK-2026-814' },
    { type: 'Survey Number & FMB Extract', placeholder: 'FMB-SURVEY-412/3' },
  ],
  Institution: [
    { type: 'Institution Registration Certificate', placeholder: 'TN-REG-INST-2009/118' },
    { type: 'Board / Trust Resolution', placeholder: 'BOARD-RES-2026-09' },
    { type: 'Registered Land Deed', placeholder: 'DEED-VLV-2012-4091' },
  ],
  'Government Department': [
    { type: 'Department Work Order', placeholder: 'GO-DEPT-2026-711' },
    { type: 'Official Authorization Letter', placeholder: 'AUTH-EE-KK-2026-19' },
  ],
};

const SAMPLE_PHOTOS = [
  {
    label: 'Thuckalay Jackfruit & Homestead Plot',
    preset: 'jackfruit_canopy',
    gps: '8.2462° N, 77.3195° E',
    accuracy: '±2.6m',
    device: 'Android GeoCam / KKH-Citizen',
  },
  {
    label: 'Padmanabhapuram Teak Boundary Row',
    preset: 'teak_plantation',
    gps: '8.2504° N, 77.3261° E',
    accuracy: '±2.1m',
    device: 'Field GeoCam v3',
  },
  {
    label: 'Thiruvattar Mature Rubber Block',
    preset: 'rubber_grove',
    gps: '8.3289° N, 77.2695° E',
    accuracy: '±2.9m',
    device: 'Citizen GeoCam',
  },
];

export default function ApplicantPortal({
  reference,
  selectedApp,
  onCreateApplication,
  onRunAi,
  onSaveWorkers,
  onUpdateDbt,
  busy,
}) {
  const [tab, setTab] = useState('NEW'); // NEW | EVIDENCE | CREW
  const [category, setCategory] = useState('Individual Citizen');
  const [applicantName, setApplicantName] = useState('');
  const [applicantPhone, setApplicantPhone] = useState('+91 94432 51890');
  const [taluk, setTaluk] = useState(reference?.taluks?.[0]?.name || 'Padmanabhapuram (Kalkulam)');
  const [village, setVillage] = useState(reference?.taluks?.[0]?.villages?.[0] || 'Thuckalay');
  const [surveyNumber, setSurveyNumber] = useState('318/2A');
  const [gpsPolygon, setGpsPolygon] = useState('8.2456° N, 77.3198° E (0.55 Acres)');
  const [reason, setReason] = useState('');
  const [docRefs, setDocRefs] = useState({});
  const [trees, setTrees] = useState([{ species: 'Jackfruit', count: 3 }]);
  const [photos, setPhotos] = useState([
    {
      id: 'PH-INIT-1',
      ...SAMPLE_PHOTOS[0],
      timestamp: new Date().toISOString(),
    },
  ]);

  const activeTalukObj =
    reference?.taluks?.find((t) => t.name === taluk) || reference?.taluks?.[0];
  const villages = activeTalukObj?.villages || ['Thuckalay'];
  const totalTreesDeclared = trees.reduce((s, t) => s + Number(t.count || 0), 0);
  const scheduledSelected = trees.some((t) => t.species === 'Teak' || t.species === 'Rosewood');

  function handleTalukChange(nextTaluk) {
    setTaluk(nextTaluk);
    const tObj = reference?.taluks?.find((t) => t.name === nextTaluk);
    if (tObj) {
      setVillage(tObj.villages[0]);
      setGpsPolygon(`${tObj.centerGps.lat}° N, ${tObj.centerGps.lng}° E (Geo-Verified Plot)`);
    }
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const center = activeTalukObj?.centerGps || { lat: 8.2456, lng: 77.3198 };
      const jitterLat = (center.lat + (Math.random() - 0.5) * 0.008).toFixed(4);
      const jitterLng = (center.lng + (Math.random() - 0.5) * 0.008).toFixed(4);
      setPhotos((prev) => [
        ...prev,
        {
          id: `PH-UP-${Date.now().toString().slice(-4)}`,
          label: file.name,
          dataUrl: reader.result,
          gps: `${jitterLat}° N, ${jitterLng}° E`,
          accuracy: '±2.4m (EXIF GPS)',
          timestamp: new Date().toISOString(),
          device: 'Uploaded Geo-Tagged Evidence',
        },
      ]);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function attachSamplePhoto(sample) {
    setPhotos((prev) => [
      ...prev,
      {
        id: `PH-SMP-${Date.now().toString().slice(-4)}`,
        ...sample,
        timestamp: new Date().toISOString(),
      },
    ]);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const template = DOC_TEMPLATES[category];
    const legalDocs = template.map((doc) => ({
      type: doc.type,
      refNo: docRefs[doc.type] || doc.placeholder,
      fileName: `${doc.type.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.pdf`,
      verified: true,
    }));

    const created = await onCreateApplication({
      applicantCategory: category,
      applicantName,
      applicantPhone,
      taluk,
      village,
      surveyNumber,
      gpsPolygon,
      reason: reason || `Tree-cutting request in ${village} (${taluk})`,
      legalDocs,
      requestedTrees: trees,
      photos,
    });
    if (created) {
      setApplicantName('');
      setReason('');
      setTab('EVIDENCE');
    }
  }

  return (
    <div className="space-y-4">
      {/* Workspace Header & Tab Bar */}
      <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs overflow-hidden">
        <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#D4CBB6]/70">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#55643D]">
              Applicant Workspace
            </div>
            <h2 className="text-lg font-extrabold text-[#1E281B]">
              Permit Application, Legal Verification &amp; Crew Compliance
            </h2>
          </div>
          {selectedApp && (
            <div className="text-right text-xs">
              <span className="font-mono font-bold text-[#2A3623] bg-[#EAE3D2] px-2.5 py-1 rounded-lg border border-[#D4CBB6]">
                Active Case: {selectedApp.id}
              </span>
            </div>
          )}
        </div>
        <div className="px-5 flex flex-wrap gap-1 bg-[#F5F1E8]">
          {[
            { id: 'NEW', label: 'New Permit Application', icon: FilePlus2 },
            { id: 'EVIDENCE', label: 'Legal Docs & AI Vision', icon: Cpu },
            {
              id: 'CREW',
              label: `Worker Roster & DBT (${selectedApp?.workers?.length || 0})`,
              icon: HardHat,
            },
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
      </div>

      {tab === 'NEW' && (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Main Multi-Step Form Column */}
          <div className="xl:col-span-8 space-y-4">
            {/* Step 01: Category & Land Particulars */}
            <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4CBB6]/70 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-md bg-[#3B492C] text-[#F4EFE4] text-[11px] font-bold inline-flex items-center justify-center">
                    01
                  </span>
                  <h3 className="text-sm font-bold text-[#1E281B]">
                    Applicant Category &amp; Land Particulars
                  </h3>
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {Object.keys(DOC_TEMPLATES).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        category === cat
                          ? 'bg-[#3B492C] text-[#FBF9F4] border-[#3B492C]'
                          : 'bg-[#F5F1E8] text-[#1E281B] border-[#D4CBB6] hover:bg-[#EAE3D2]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#55643D] mb-1">
                    {category === 'Individual Citizen'
                      ? 'Applicant Full Name *'
                      : category === 'Institution'
                        ? 'Institution / Trust Name *'
                        : 'Department & Division *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={
                      category === 'Individual Citizen'
                        ? 'e.g. K. Arumugam Pillai'
                        : category === 'Institution'
                          ? 'e.g. Scott Christian College'
                          : 'e.g. TNEB TANGEDCO Kalkulam'
                    }
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#D4CBB6] rounded-lg focus:outline-none focus:border-[#3B492C]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#55643D] mb-1">
                    Mobile / Office Phone *
                  </label>
                  <input
                    type="text"
                    required
                    value={applicantPhone}
                    onChange={(e) => setApplicantPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#D4CBB6] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#55643D] mb-1">
                    Taluk (Kanniyakumari) *
                  </label>
                  <select
                    value={taluk}
                    onChange={(e) => handleTalukChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#D4CBB6] rounded-lg bg-white"
                  >
                    {(reference?.taluks || []).map((t) => (
                      <option key={t.name} value={t.name}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#55643D] mb-1">
                    Revenue Village *
                  </label>
                  <select
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#D4CBB6] rounded-lg bg-white"
                  >
                    {villages.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#55643D] mb-1">
                    Survey Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={surveyNumber}
                    onChange={(e) => setSurveyNumber(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#D4CBB6] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#55643D] mb-1">
                    GPS Plot Coordinates
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={gpsPolygon}
                      onChange={(e) => setGpsPolygon(e.target.value)}
                      className="w-full pl-7 pr-3 py-2 text-xs bg-white border border-[#D4CBB6] rounded-lg font-mono"
                    />
                    <MapPin className="w-3.5 h-3.5 text-[#55643D] absolute left-2.5 top-2.5" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#55643D] mb-1">
                  Justification / Purpose
                </label>
                <textarea
                  rows={2}
                  placeholder="Describe safety hazard, agricultural replanting, or public infrastructure need..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D4CBB6] rounded-lg"
                />
              </div>
            </div>

            {/* Step 02: Dynamic Legal Documents */}
            <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4CBB6]/70 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-md bg-[#3B492C] text-[#F4EFE4] text-[11px] font-bold inline-flex items-center justify-center">
                    02
                  </span>
                  <h3 className="text-sm font-bold text-[#1E281B]">
                    Legal Verification Documents ({category})
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-[#6F422B]">
                  Dynamically adapted by applicant type
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {DOC_TEMPLATES[category].map((doc) => (
                  <div
                    key={doc.type}
                    className="bg-[#F5F1E8] p-3 rounded-lg border border-[#D4CBB6]"
                  >
                    <div className="text-[11px] font-bold text-[#1E281B] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#3B492C] shrink-0" />
                      {doc.type}
                    </div>
                    <input
                      type="text"
                      placeholder={doc.placeholder}
                      value={docRefs[doc.type] || ''}
                      onChange={(e) =>
                        setDocRefs((prev) => ({ ...prev, [doc.type]: e.target.value }))
                      }
                      className="mt-2 w-full px-2.5 py-1.5 text-[11px] font-mono bg-white border border-[#D4CBB6] rounded-md"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Step 03: Tree Count & Geo-Tagged Evidence */}
            <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4CBB6]/70 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-md bg-[#3B492C] text-[#F4EFE4] text-[11px] font-bold inline-flex items-center justify-center">
                    03
                  </span>
                  <h3 className="text-sm font-bold text-[#1E281B]">
                    Tree Inventory &amp; Geo-Tagged Evidence
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTrees([...trees, { species: 'Teak', count: 1 }])}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#6F422B] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Species
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#3B492C] hover:bg-[#2A3623] text-[#FBF9F4] text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> Upload Photo
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {trees.map((t, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 bg-[#F5F1E8] p-2 rounded-lg border border-[#D4CBB6]"
                  >
                    <select
                      value={t.species}
                      onChange={(e) =>
                        setTrees(
                          trees.map((item, i) =>
                            i === idx ? { ...item, species: e.target.value } : item
                          )
                        )
                      }
                      className="flex-1 px-2.5 py-1.5 text-xs border border-[#D4CBB6] rounded-md bg-white"
                    >
                      {(reference?.speciesCatalog || ['Jackfruit', 'Teak', 'Rubber', 'Tamarind']).map(
                        (sp) => (
                          <option key={sp} value={sp}>
                            {sp}
                          </option>
                        )
                      )}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={t.count}
                      onChange={(e) =>
                        setTrees(
                          trees.map((item, i) =>
                            i === idx ? { ...item, count: Number(e.target.value) } : item
                          )
                        )
                      }
                      className="w-20 px-2.5 py-1.5 text-xs border border-[#D4CBB6] rounded-md bg-white tabular-nums"
                    />
                    {trees.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setTrees(trees.filter((_, i) => i !== idx))}
                        className="p-1 text-[#55643D] hover:text-[#6F422B] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-[#55643D] font-medium flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5 text-[#6F422B]" /> Sample Geo-Photos:
                </span>
                {SAMPLE_PHOTOS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => attachSamplePhoto(s)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-[#EAE3D2] hover:bg-[#D9C598]/60 text-[#2A3623] border border-[#D4CBB6] cursor-pointer font-medium"
                  >
                    + {s.label.split(' ')[0]} {s.label.split(' ')[1]}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {photos.map((p) => (
                  <div key={p.id} className="relative">
                    <GeoTreePhoto photo={p} compact showDetections={false} />
                    {photos.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setPhotos(photos.filter((x) => x.id !== p.id))}
                        className="absolute top-2 right-2 bg-[#6F422B] text-white p-1 rounded-full shadow cursor-pointer"
                        title="Remove photo"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Sticky Pre-Submission Readiness Card */}
          <div className="xl:col-span-4 xl:sticky xl:top-20 bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs overflow-hidden">
            <div className="bg-[#2A3623] text-[#F4EFE4] px-5 py-3.5 border-b-2 border-[#6F422B]">
              <div className="text-[10px] uppercase tracking-widest text-[#D9C598] font-semibold">
                Pre-Submission Check
              </div>
              <h3 className="text-sm font-bold mt-0.5">Application Summary</h3>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-[#D4CBB6]/60">
                <span className="text-[#55643D]">Category</span>
                <strong className="text-[#1E281B]">{category}</strong>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#D4CBB6]/60">
                <span className="text-[#55643D]">Jurisdiction</span>
                <strong className="text-[#1E281B] text-right">
                  {village}, {taluk.split(' ')[0]}
                </strong>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#D4CBB6]/60">
                <span className="text-[#55643D]">Legal Documents</span>
                <strong className="text-[#3B492C]">
                  {DOC_TEMPLATES[category].length} / {DOC_TEMPLATES[category].length} Ready
                </strong>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#D4CBB6]/60">
                <span className="text-[#55643D]">Trees Declared</span>
                <strong className="text-[#1E281B] tabular-nums">{totalTreesDeclared} trees</strong>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#D4CBB6]/60">
                <span className="text-[#55643D]">Geo-Tagged Photos</span>
                <strong className="text-[#1E281B] tabular-nums">{photos.length} attached</strong>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-[#55643D]">Forest Dept NOC</span>
                <strong className={scheduledSelected ? 'text-[#6F422B]' : 'text-[#3B492C]'}>
                  {scheduledSelected ? 'Auto-Required' : 'Not Required'}
                </strong>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#3B492C] hover:bg-[#2A3623] text-[#FBF9F4] text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 text-[#D9C598]" />
                <Send className="w-3.5 h-3.5" />
                Submit &amp; Run AI CanopyVision
              </button>
              <p className="text-[11px] text-[#55643D] leading-relaxed">
                Upon submission, AI CanopyVision analyzes uploaded photos and routes the case to
                VAO verification. Register workers under the &quot;Worker Roster &amp; DBT&quot; tab
                before final permit issuance.
              </p>
            </div>
          </div>
        </form>
      )}

      {tab === 'EVIDENCE' &&
        (selectedApp ? (
          <div className="space-y-4">
            <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-mono text-[#55643D] font-bold">{selectedApp.id}</div>
                  <h3 className="text-base font-bold text-[#1E281B]">{selectedApp.applicantName}</h3>
                  <div className="text-xs text-[#55643D]">
                    {selectedApp.applicantCategory} · {selectedApp.village}, {selectedApp.taluk} ·
                    Survey {selectedApp.surveyNumber}
                  </div>
                </div>
                <div className="text-xs text-right">
                  <div className="font-mono text-[#55643D]">{selectedApp.gpsPolygon}</div>
                  <div className="mt-1 inline-block px-2.5 py-0.5 rounded-md bg-[#EAE3D2] text-[#2A3623] border border-[#D4CBB6] font-bold">
                    {selectedApp.status.replace(/_/g, ' ')}
                  </div>
                </div>
              </div>
              <p className="text-xs text-[#1E281B] bg-[#F5F1E8] p-3 rounded-lg border border-[#D4CBB6]">
                <strong>Purpose:</strong> {selectedApp.reason}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {selectedApp.legalDocs?.map((d, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-lg border border-[#D4CBB6] bg-[#EAE3D2]/45 text-xs"
                  >
                    <div className="font-bold text-[#2A3623] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#3B492C]" />
                      {d.type}
                    </div>
                    <div className="font-mono text-[11px] text-[#55643D] mt-0.5">{d.refNo}</div>
                  </div>
                ))}
              </div>
            </div>

            <AiTreeAnalyzerCard
              application={selectedApp}
              onRunAnalysis={() => onRunAi(selectedApp.id)}
              busy={busy}
            />
          </div>
        ) : (
          <div className="bg-[#FBF9F4] p-8 rounded-xl text-center text-sm text-[#55643D] border border-[#D4CBB6]">
            Select an application from the directory.
          </div>
        ))}

      {tab === 'CREW' &&
        (selectedApp ? (
          <WorkerDbtPanel
            application={selectedApp}
            onSaveWorkers={(w) => onSaveWorkers(selectedApp.id, w)}
            onUpdateDbt={(wid, payload) => onUpdateDbt(selectedApp.id, wid, payload)}
            busy={busy}
          />
        ) : (
          <div className="bg-[#FBF9F4] p-8 rounded-xl text-center text-sm text-[#55643D] border border-[#D4CBB6]">
            Select an application from the directory.
          </div>
        ))}
    </div>
  );
}
