import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, ArrowRight, Trees, ShieldAlert } from 'lucide-react';
import { api } from '../api';
import Button from '../components/ui/Button';

export default function NewApplicationPage({ user, showToast, onRefresh }) {
  const navigate = useNavigate();
  const [meta, setMeta] = useState(null);
  const [selectedParcelKey, setSelectedParcelKey] = useState('');
  const [applicantType, setApplicantType] = useState(
    user?.role === 'LANDOWNER' ? 'LANDOWNER' : 'BUYER_CONTRACTOR'
  );
  const [purpose, setPurpose] = useState('sale');
  const [firmName, setFirmName] = useState('Sample Timber Traders');
  const [propertyMark, setPropertyMark] = useState('KK-PM-NEW');
  const [trees, setTrees] = useState([
    { treeNo: 'T-01', species: 'Teak', count: 1, approxGirthCm: 105 },
  ]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .getWorkflowMeta()
      .then((m) => {
        setMeta(m);
        if (m.parcels?.length) {
          setSelectedParcelKey(`${m.parcels[0].surveyNumber}|${m.parcels[0].village}`);
        }
      })
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const selectedParcel = meta?.parcels?.find(
    (p) => `${p.surveyNumber}|${p.village}` === selectedParcelKey
  );
  const selectedVillage = meta?.villages?.find((v) => v.name === selectedParcel?.village);

  function predictRoute() {
    if (!selectedVillage) return 'ROUTE_A';
    const hasSandal = trees.some((t) => t.species.toLowerCase() === 'sandalwood');
    const isHill = selectedVillage.hillArea || selectedVillage.ecoSensitive || selectedParcel?.landCategory === 'HILL_PRIVATE_FOREST';
    const eff = hasSandal && !isHill ? 'ROUTE_C' : isHill ? 'ROUTE_B' : 'ROUTE_A';
    return applicantType === 'GOVT_UTILITY' ? `ROUTE_D (follows ${eff})` : eff;
  }

  function updateTree(idx, key, val) {
    setTrees((prev) => prev.map((t, i) => (i === idx ? { ...t, [key]: val } : t)));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selectedParcel) return;
    setBusy(true);
    try {
      const created = await api.createApplication({
        surveyNumber: selectedParcel.surveyNumber,
        village: selectedParcel.village,
        taluk: selectedParcel.taluk,
        applicantType,
        purpose,
        firmDetails: applicantType === 'APPLICANT' || applicantType === 'BUYER_CONTRACTOR'
          ? { firmName, propertyMark }
          : { firmName: applicantType === 'GOVT_UTILITY' ? 'Utility Agency Works' : '', propertyMark: '' },
        trees: trees.map((t) => ({
          treeNo: t.treeNo,
          species: t.species,
          count: Number(t.count),
          approxGirthCm: Number(t.approxGirthCm),
          lat: selectedVillage?.centerGps?.lat || 8.241,
          lng: selectedVillage?.centerGps?.lng || 77.315,
        })),
      });
      await onRefresh();
      showToast(`Draft created (${created.application.routeType}). Dispatch Landowner consent next.`);
      navigate(`/applications/${created.application._id}`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-10 animate-page-enter">
      <div className="rounded-xl bg-[#FEF3C7]/75 border border-[#F59E0B]/35 px-4 py-2.5 flex items-center gap-2 text-xs text-[#78350F] font-semibold">
        <ShieldAlert className="w-4 h-4 text-[#B45309] shrink-0" />
        <span>
          Stage 0 Draft: Creating a draft freezes an exact tree-list hash. Submitting without all
          Landowner &amp; Co-Owner NOC signatures is automatically blocked server-side.
        </span>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-[#DCE3DD] p-6 space-y-5 shadow-[0_1px_2px_rgba(17,30,21,0.05)]"
      >
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#4A5D23]">
            Stage 0 · New Felling Application Draft
          </div>
          <h1 className="text-xl font-extrabold text-[#111E15] flex items-center gap-2 mt-0.5">
            <Trees className="w-5 h-5 text-[#4A5D23]" />
            <span>Create Digital Tree-Cutting Draft</span>
          </h1>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-[#4F6258] mb-1">
              Dummy Survey Parcel &amp; Village
            </label>
            <select
              value={selectedParcelKey}
              onChange={(e) => setSelectedParcelKey(e.target.value)}
              className="kkh-input w-full px-3 h-9"
            >
              {(meta?.parcels || []).map((p) => (
                <option key={`${p.surveyNumber}|${p.village}`} value={`${p.surveyNumber}|${p.village}`}>
                  Survey {p.surveyNumber} · {p.village} ({p.taluk}) · {p.landCategory} ({p.owners.length} owner{p.owners.length > 1 ? 's/joint' : ''})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#4F6258] mb-1">Applicant Capacity</label>
            <select
              value={applicantType}
              onChange={(e) => setApplicantType(e.target.value)}
              className="kkh-input w-full px-3 h-9"
            >
              <option value="LANDOWNER">Landowner Self-Application</option>
              <option value="BUYER_CONTRACTOR">Timber Buyer / Contractor</option>
              <option value="GOVT_UTILITY">Government / Utility Agency (Route D)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#4F6258] mb-1">Purpose of Felling</label>
            <select
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="kkh-input w-full px-3 h-9"
            >
              <option value="sale">Timber Sale</option>
              <option value="domestic">Domestic Use</option>
              <option value="land_clearing">Land Clearing / Agrarian</option>
              <option value="public_work">Public Infrastructure Work</option>
            </select>
          </div>

          <div className="p-2.5 rounded-xl bg-[#EFF2ED] border border-[#DCE3DD]">
            <div className="text-[10px] font-bold uppercase text-[#4F6258]">Predicted Auto-Route</div>
            <div className="text-xs font-extrabold text-[#162A1B] mt-0.5">{predictRoute()}</div>
            <div className="text-[10px] text-[#4F6258]">
              {selectedVillage?.hillArea ? 'Notified Hill Area · ' : 'Non-Hill Patta · '}
              {selectedParcel?.owners?.length > 1 ? 'Joint Co-Owner NOC required' : 'Single owner consent'}
            </div>
          </div>
        </div>

        {applicantType === 'BUYER_CONTRACTOR' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-[#4F6258] mb-1">Timber Firm Name</label>
              <input
                type="text"
                value={firmName}
                onChange={(e) => setFirmName(e.target.value)}
                className="kkh-input w-full px-3 h-9"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#4F6258] mb-1">Property Mark Details</label>
              <input
                type="text"
                value={propertyMark}
                onChange={(e) => setPropertyMark(e.target.value)}
                className="kkh-input w-full px-3 h-9 font-mono"
              />
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#111E15]">Tree List (Hashed for Landowner Consent)</span>
            <Button
              size="xs"
              variant="secondary"
              onClick={() =>
                setTrees((prev) => [
                  ...prev,
                  { treeNo: `T-0${prev.length + 1}`, species: 'Teak', count: 1, approxGirthCm: 90 },
                ])
              }
            >
              <Plus className="w-3 h-3" /> Add Tree Row
            </Button>
          </div>

          {trees.map((t, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
              <input
                type="text"
                value={t.treeNo}
                onChange={(e) => updateTree(idx, 'treeNo', e.target.value)}
                placeholder="Tree #"
                className="kkh-input col-span-3 px-2.5 h-9 font-mono"
              />
              <select
                value={t.species}
                onChange={(e) => updateTree(idx, 'species', e.target.value)}
                className="kkh-input col-span-4 px-2.5 h-9"
              >
                {(meta?.settings?.speciesCatalog || [
                  { name: 'Teak' },
                  { name: 'Rosewood' },
                  { name: 'Sandalwood' },
                  { name: 'Jackfruit' },
                  { name: 'Rubber' },
                ]).map((sp) => (
                  <option key={sp.name} value={sp.name}>{sp.name}</option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                value={t.count}
                onChange={(e) => updateTree(idx, 'count', e.target.value)}
                title="Count"
                className="kkh-input col-span-2 px-2.5 h-9 font-mono"
              />
              <input
                type="number"
                min="10"
                value={t.approxGirthCm}
                onChange={(e) => updateTree(idx, 'approxGirthCm', e.target.value)}
                title="Approx Girth (cm)"
                className="kkh-input col-span-2 px-2.5 h-9 font-mono"
              />
              <button
                type="button"
                disabled={trees.length <= 1}
                onClick={() => setTrees((prev) => prev.filter((_, i) => i !== idx))}
                className="col-span-1 h-9 flex items-center justify-center text-[#A91101] disabled:opacity-30 cursor-pointer"
                title="Remove row"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <Button type="submit" variant="primary" size="md" pill disabled={busy} className="w-full sm:w-auto">
          <span>Create Draft &amp; Proceed to Stage 0 Consent</span>
          <ArrowRight className="w-4 h-4" />
        </Button>
      </form>
    </div>
  );
}
