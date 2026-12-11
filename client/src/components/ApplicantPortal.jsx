import React, { useState } from 'react';
import {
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
import Button from './ui/Button';
import { StatusBadge } from './ui/Badge';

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

    const cleanedTrees = trees.map((t) => ({
      species: t.species,
      count: Math.max(1, Number(t.count || 1)),
    }));

    const created = await onCreateApplication({
      applicantCategory: category,
      applicantName: applicantName.trim(),
      applicantPhone: applicantPhone.trim(),
      taluk,
      village,
      surveyNumber: surveyNumber.trim(),
      gpsPolygon: gpsPolygon.trim(),
      reason: reason.trim() || `Tree-cutting request in ${village} (${taluk})`,
      legalDocs,
      requestedTrees: cleanedTrees,
      photos,
    });
    if (created) {
      setApplicantName('');
      setReason('');
      setTab('EVIDENCE');
    }
  }

  return (
    <div className="space-y-4 animate-page-enter">
      {/* Workspace Header & Tab Bar */}
      <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] overflow-hidden">
        <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE3DD]">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#2E6F40]">
              Applicant Workspace
            </div>
            <h2 className="text-lg font-extrabold text-[#0F1F18] tracking-tight">
              Permit Application, Legal Verification &amp; Crew Compliance
            </h2>
          </div>
          {selectedApp && (
            <div className="text-right text-xs">
              <span className="font-mono font-bold text-[#0F291E] bg-[#EFF2ED] px-2.5 py-1 rounded-lg border border-[#DCE3DD]">
                Active Case: {selectedApp.id}
              </span>
            </div>
          )}
        </div>
        <div className="px-4 sm:px-5 flex gap-1 bg-[#F7F8F5] overflow-x-auto no-scrollbar">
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
      </div>

      {tab === 'NEW' && (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Main Multi-Step Form Column */}
          <div className="xl:col-span-8 space-y-4">
            {/* Step 01: Category & Land Particulars */}
            <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3DD] pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-md bg-[#162A1B] text-[#74C365] font-mono text-[11px] font-bold inline-flex items-center justify-center">
                    01
                  </span>
                  <h3 className="text-sm font-bold text-[#0F1F18]">
                    Applicant Category &amp; Land Particulars
                  </h3>
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {Object.keys(DOC_TEMPLATES).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`btn-tactile px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                        category === cat
                          ? 'bg-[#162A1B] text-white border-[#162A1B]'
                          : 'bg-[#F7F8F5] text-[#4F6258] border-[#DCE3DD] hover:bg-[#EFF2ED] hover:text-[#111E15]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4F6258] mb-1">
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
                    className="kkh-input w-full px-3 h-10 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#4F6258] mb-1">
                    Mobile / Office Phone *
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    value={applicantPhone}
                    onChange={(e) => setApplicantPhone(e.target.value)}
                    className="kkh-input w-full px-3 h-10 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#4F6258] mb-1">
                    Taluk (Kanniyakumari) *
                  </label>
                  <select
                    value={taluk}
                    onChange={(e) => handleTalukChange(e.target.value)}
                    className="kkh-input w-full px-3 h-10 text-xs"
                  >
                    {(reference?.taluks || []).map((t) => (
                      <option key={t.name} value={t.name}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#4F6258] mb-1">
                    Revenue Village *
                  </label>
                  <select
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    className="kkh-input w-full px-3 h-10 text-xs"
                  >
                    {villages.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#4F6258] mb-1">
                    Survey Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={surveyNumber}
                    onChange={(e) => setSurveyNumber(e.target.value)}
                    className="kkh-input w-full px-3 h-10 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#4F6258] mb-1">
                    GPS Plot Coordinates
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={gpsPolygon}
                      onChange={(e) => setGpsPolygon(e.target.value)}
                      className="kkh-input w-full pl-8 pr-3 h-10 text-xs font-mono"
                    />
                    <MapPin className="w-3.5 h-3.5 text-[#2E6F40] absolute left-2.5 top-3" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4F6258] mb-1">
                  Justification / Purpose
                </label>
                <textarea
                  rows={2}
                  placeholder="Describe safety hazard, agricultural replanting, or public infrastructure need..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="kkh-input w-full px-3 py-2 text-xs"
                />
              </div>
            </div>

            {/* Step 02: Dynamic Legal Documents */}
            <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3DD] pb-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-md bg-[#162A1B] text-[#74C365] font-mono text-[11px] font-bold inline-flex items-center justify-center">
                    02
                  </span>
                  <h3 className="text-sm font-bold text-[#0F1F18]">
                    Legal Verification Documents ({category})
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-[#2E6F40]">
                  Dynamically adapted by applicant type
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {DOC_TEMPLATES[category].map((doc) => (
                  <div
                    key={doc.type}
                    className="bg-[#F7F8F5] p-3.5 rounded-xl border border-[#DCE3DD]"
                  >
                    <div className="text-[11px] font-bold text-[#0F1F18] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                      {doc.type}
                    </div>
                    <input
                      type="text"
                      placeholder={doc.placeholder}
                      value={docRefs[doc.type] || ''}
                      onChange={(e) =>
                        setDocRefs((prev) => ({ ...prev, [doc.type]: e.target.value }))
                      }
                      className="kkh-input mt-2 w-full px-2.5 h-8 text-[11px] font-mono"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Step 03: Tree Count & Geo-Tagged Evidence */}
            <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3DD] pb-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-md bg-[#162A1B] text-[#74C365] font-mono text-[11px] font-bold inline-flex items-center justify-center">
                    03
                  </span>
                  <h3 className="text-sm font-bold text-[#111E15]">
                    Tree Inventory &amp; Geo-Tagged Evidence
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={() => setTrees([...trees, { species: 'Teak', count: 1 }])}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Species</span>
                  </Button>
                  <label className="btn-tactile inline-flex items-center gap-1.5 h-7 px-3 rounded-[10px] bg-[#162A1B] hover:bg-[#213E28] text-white text-[11px] font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#74C365]" />
                    <span>Upload Photo</span>
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {trees.map((t, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 bg-[#F7F8F5] p-2 rounded-xl border border-[#DCE3DD]"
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
                      className="kkh-input flex-1 px-2.5 h-8 text-xs"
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
                      className="kkh-input w-20 px-2.5 h-8 text-xs tabular-nums"
                    />
                    {trees.length > 1 && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setTrees(trees.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-[#A91101]" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-[#4F6258] font-medium flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5 text-[#2E6F40]" /> Sample Geo-Photos:
                </span>
                {SAMPLE_PHOTOS.map((s) => (
                  <Button
                    key={s.label}
                    variant="subtle"
                    size="xs"
                    pill
                    onClick={() => attachSamplePhoto(s)}
                  >
                    + {s.label.split(' ')[0]} {s.label.split(' ')[1]}
                  </Button>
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
                        className="btn-tactile absolute top-2 right-2 bg-[#A91101] hover:bg-[#8C0E01] text-white p-1.5 rounded-full shadow cursor-pointer"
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
          <div className="xl:col-span-4 xl:sticky xl:top-32 bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_4px_14px_rgba(15,41,30,0.08)] overflow-hidden">
            <div className="bg-[#162A1B] text-white px-5 py-4 border-b border-white/10">
              <div className="text-[10px] uppercase tracking-widest text-[#74C365] font-bold">
                Pre-Submission Check
              </div>
              <h3 className="text-sm font-bold mt-0.5">Application Summary</h3>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-[#DCE3DD]">
                <span className="text-[#4F6258]">Category</span>
                <strong className="text-[#0F1F18]">{category}</strong>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#DCE3DD]">
                <span className="text-[#4F6258]">Jurisdiction</span>
                <strong className="text-[#0F1F18] text-right">
                  {village}, {taluk.split(' ')[0]}
                </strong>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#DCE3DD]">
                <span className="text-[#4F6258]">Legal Documents</span>
                <strong className="text-[#15803D]">
                  {DOC_TEMPLATES[category].length} / {DOC_TEMPLATES[category].length} Ready
                </strong>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#DCE3DD]">
                <span className="text-[#4F6258]">Trees Declared</span>
                <strong className="text-[#0F1F18] tabular-nums">{totalTreesDeclared} trees</strong>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#DCE3DD]">
                <span className="text-[#4F6258]">Geo-Tagged Photos</span>
                <strong className="text-[#0F1F18] tabular-nums">{photos.length} attached</strong>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-[#4F6258]">Forest Dept NOC</span>
                <strong className={scheduledSelected ? 'text-[#B45309]' : 'text-[#15803D]'}>
                  {scheduledSelected ? 'Auto-Required' : 'Not Required'}
                </strong>
              </div>

              <Button
                type="submit"
                variant="accent"
                size="lg"
                pill
                disabled={busy}
                className="w-full mt-2"
              >
                <Sparkles className="w-4 h-4" />
                <Send className="w-3.5 h-3.5" />
                <span>Submit &amp; Run AI CanopyVision</span>
              </Button>
              <p className="text-[11px] text-[#4F6258] leading-relaxed">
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
            <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-mono text-[#2E6F40] font-bold">{selectedApp.id}</div>
                  <h3 className="text-base font-bold text-[#0F1F18]">{selectedApp.applicantName}</h3>
                  <div className="text-xs text-[#4F6258]">
                    {selectedApp.applicantCategory} · {selectedApp.village}, {selectedApp.taluk} ·
                    Survey {selectedApp.surveyNumber}
                  </div>
                </div>
                <div className="text-xs text-right space-y-1">
                  <div className="font-mono text-[#4F6258]">{selectedApp.gpsPolygon}</div>
                  <StatusBadge status={selectedApp.status} />
                </div>
              </div>
              <p className="text-xs text-[#0F1F18] bg-[#F7F8F5] p-3 rounded-xl border border-[#DCE3DD]">
                <strong>Purpose:</strong> {selectedApp.reason}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {selectedApp.legalDocs?.map((d, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl border border-[#DCE3DD] bg-[#F7F8F5] text-xs"
                  >
                    <div className="font-bold text-[#0F1F18] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
                      {d.type}
                    </div>
                    <div className="font-mono text-[11px] text-[#4F6258] mt-0.5">{d.refNo}</div>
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
          <div className="bg-white p-8 rounded-2xl text-center text-sm text-[#4F6258] border border-[#DCE3DD]">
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
          <div className="bg-white p-8 rounded-2xl text-center text-sm text-[#4F6258] border border-[#DCE3DD]">
            Select an application from the directory.
          </div>
        ))}
    </div>
  );
}
