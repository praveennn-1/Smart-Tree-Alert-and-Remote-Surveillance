import React, { useState, useEffect } from 'react';
import {
  HardHat,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  IndianRupee,
  Save,
  ShieldAlert,
} from 'lucide-react';

export default function WorkerDbtPanel({
  application,
  onSaveWorkers,
  onUpdateDbt,
  readOnly = false,
  busy = false,
}) {
  const [workers, setWorkers] = useState(application?.workers || []);
  const [newWorker, setNewWorker] = useState({
    name: '',
    verifiedId: '',
    phone: '',
    role: 'Cutter',
    emergencyContact: '',
    wageAmount: 1800,
    safety: { helmet: true, harness: true, firstAid: true, insuranceActive: true },
  });

  useEffect(() => {
    setWorkers(application?.workers || []);
  }, [application?.id, application?.workers]);

  const allSafe =
    workers.length > 0 &&
    workers.every((w) => w.safety?.helmet && w.safety?.firstAid && w.safety?.insuranceActive);

  const totalWages = workers.reduce((s, w) => s + Number(w.wageAmount || 0), 0);
  const creditedCount = workers.filter((w) => w.dbtStatus === 'Credited via PFMS/DBT').length;

  function handleAddWorker(e) {
    e.preventDefault();
    if (!newWorker.name.trim() || !newWorker.verifiedId.trim()) return;
    const added = {
      ...newWorker,
      id: `WK-${Date.now().toString().slice(-4)}`,
      attendanceMarked: false,
      dbtStatus: 'Pending',
      dbtRef: null,
    };
    const updated = [...workers, added];
    setWorkers(updated);
    setNewWorker({
      name: '',
      verifiedId: '',
      phone: '',
      role: 'Cutter',
      emergencyContact: '',
      wageAmount: 1800,
      safety: { helmet: true, harness: true, firstAid: true, insuranceActive: true },
    });
    onSaveWorkers(updated);
  }

  function toggleSafety(idx, field) {
    const updated = workers.map((w, i) =>
      i === idx ? { ...w, safety: { ...w.safety, [field]: !w.safety?.[field] } } : w
    );
    setWorkers(updated);
  }

  function removeWorker(idx) {
    const updated = workers.filter((_, i) => i !== idx);
    setWorkers(updated);
    onSaveWorkers(updated);
  }

  return (
    <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs overflow-hidden">
      {/* Clean Enterprise Card Header */}
      <div className="px-5 py-3.5 border-b border-[#D4CBB6]/70 flex flex-wrap items-center justify-between gap-3 bg-[#FBF9F4]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#EAE3D2] text-[#3B492C] flex items-center justify-center shrink-0">
            <HardHat className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#1E281B]">
              Worker Safety Roster &amp; PFMS Direct Benefit Transfer (DBT)
            </h3>
            <p className="text-[11px] text-[#55643D]">
              Mandatory pre-permit safety verification and post-cutting direct wage disbursement
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] border border-[#D4CBB6] text-[#1E281B] font-semibold tabular-nums">
            Crew: {workers.length}
          </span>
          {allSafe ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EAE3D2] text-[#2A3623] border border-[#7C8A62] font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> Safety Ready
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#6F422B] text-[#FBF9F4] font-semibold">
              <ShieldAlert className="w-3.5 h-3.5" /> Safety Incomplete
            </span>
          )}
        </div>
      </div>

      <div className="p-5 space-y-4">
        {!allSafe && (
          <div className="p-3 rounded-lg bg-[#6F422B]/10 border border-[#6F422B]/30 text-xs text-[#5A3421] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-[#6F422B] shrink-0 mt-0.5" />
            <div>
              <strong>Mandatory Pre-Permit Gate:</strong> Verified ID, Helmet, First-Aid Kit, and
              Active Accident Insurance must be confirmed for every worker before Sub-Collector
              approval.
            </div>
          </div>
        )}

        <div className="overflow-x-auto border border-[#D4CBB6] rounded-xl">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-[#EAE3D2]/70 border-b border-[#D4CBB6] text-[#3B492C] uppercase text-[10px]">
                <th className="py-2.5 px-3">Worker &amp; ID</th>
                <th className="py-2.5 px-3">Role &amp; Contacts</th>
                <th className="py-2.5 px-3">Safety &amp; Insurance</th>
                <th className="py-2.5 px-3">Attendance &amp; Wage</th>
                <th className="py-2.5 px-3">PFMS DBT Payout</th>
                {!readOnly && <th className="py-2.5 px-3 text-right">Remove</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4CBB6]/60">
              {workers.map((w, idx) => (
                <tr key={w.id} className="align-top hover:bg-[#EAE3D2]/25">
                  <td className="py-3 px-3">
                    <div className="font-bold text-[#1E281B]">{w.name}</div>
                    <div className="font-mono text-[11px] text-[#55643D]">{w.verifiedId}</div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-[#EAE3D2] text-[#2A3623] font-semibold text-[11px]">
                      {w.role}
                    </span>
                    <div className="text-[11px] text-slate-600 mt-1">Ph: {w.phone}</div>
                    <div className="text-[10px] text-slate-500">Emerg: {w.emergencyContact}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                      {[
                        ['helmet', 'Helmet'],
                        ['harness', 'Harness'],
                        ['firstAid', 'First-Aid'],
                        ['insuranceActive', 'Insurance'],
                      ].map(([key, label]) => (
                        <label
                          key={key}
                          className="inline-flex items-center gap-1 cursor-pointer select-none"
                        >
                          <input
                            type="checkbox"
                            disabled={readOnly}
                            checked={Boolean(w.safety?.[key])}
                            onChange={() => toggleSafety(idx, key)}
                            className="accent-[#3B492C]"
                          />
                          <span
                            className={
                              w.safety?.[key] ? 'text-[#2A3623] font-medium' : 'text-[#6F422B] font-semibold'
                            }
                          >
                            {label}
                          </span>
                        </label>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-bold text-[#1E281B] flex items-center gap-0.5 tabular-nums">
                      <IndianRupee className="w-3 h-3" />
                      {Number(w.wageAmount || 0).toLocaleString('en-IN')}
                    </div>
                    <label className="inline-flex items-center gap-1 mt-1 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(w.attendanceMarked)}
                        onChange={(e) =>
                          onUpdateDbt(w.id, { attendanceMarked: e.target.checked })
                        }
                        className="accent-[#3B492C]"
                      />
                      <span>Site Attendance</span>
                    </label>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                        w.dbtStatus === 'Credited via PFMS/DBT'
                          ? 'bg-[#EAE3D2] text-[#2A3623] border border-[#7C8A62]'
                          : w.dbtStatus === 'Initiated'
                            ? 'bg-[#6F422B]/15 text-[#6F422B]'
                            : 'bg-[#D4CBB6]/45 text-[#1E281B]'
                      }`}
                    >
                      {w.dbtStatus}
                    </span>
                    {w.dbtRef && (
                      <div className="font-mono text-[10px] text-[#55643D] mt-0.5">{w.dbtRef}</div>
                    )}
                    {w.dbtStatus !== 'Credited via PFMS/DBT' && (
                      <div className="mt-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onUpdateDbt(w.id, {
                              attendanceMarked: true,
                              dbtStatus: 'Credited via PFMS/DBT',
                            })
                          }
                          className="text-[11px] font-bold text-[#3B492C] hover:text-[#6F422B] hover:underline cursor-pointer"
                        >
                          Disburse PFMS DBT →
                        </button>
                      </div>
                    )}
                  </td>
                  {!readOnly && (
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => removeWorker(idx)}
                        className="p-1 text-[#7C8A62] hover:text-[#6F422B] cursor-pointer"
                        title="Remove worker"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {workers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No workers registered yet. Add cutting crew below.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="text-[#55643D] tabular-nums">
            Total Wage Pool:{' '}
            <strong className="text-[#1E281B]">₹{totalWages.toLocaleString('en-IN')}</strong> · DBT
            Credited:{' '}
            <strong className="text-[#3B492C]">
              {creditedCount}/{workers.length}
            </strong>
          </div>
          {!readOnly && workers.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onSaveWorkers(workers)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#3B492C] hover:bg-[#2A3623] text-[#FBF9F4] font-semibold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> Save Safety Checklist
            </button>
          )}
        </div>

        {!readOnly && (
          <form
            onSubmit={handleAddWorker}
            className="bg-[#F5F1E8] border border-[#D4CBB6] rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end"
          >
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#3B492C] mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. K. Senthil"
                value={newWorker.name}
                onChange={(e) => setNewWorker({ ...newWorker, name: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs bg-[#FBF9F4] border border-[#D4CBB6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#3B492C] mb-1">
                Verified ID *
              </label>
              <input
                type="text"
                required
                placeholder="ESHRAM-TN-..."
                value={newWorker.verifiedId}
                onChange={(e) => setNewWorker({ ...newWorker, verifiedId: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs bg-[#FBF9F4] border border-[#D4CBB6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#3B492C] mb-1">Phone</label>
              <input
                type="text"
                placeholder="94430 XXXXX"
                value={newWorker.phone}
                onChange={(e) => setNewWorker({ ...newWorker, phone: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs bg-[#FBF9F4] border border-[#D4CBB6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#3B492C] mb-1">Role</label>
              <select
                value={newWorker.role}
                onChange={(e) => setNewWorker({ ...newWorker, role: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs bg-[#FBF9F4] border border-[#D4CBB6] rounded-lg"
              >
                <option value="Cutter">Cutter</option>
                <option value="Loader">Loader</option>
                <option value="Supervisor">Supervisor</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#3B492C] mb-1">
                Emergency Contact
              </label>
              <input
                type="text"
                placeholder="Kin Name & Phone"
                value={newWorker.emergencyContact}
                onChange={(e) => setNewWorker({ ...newWorker, emergencyContact: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs bg-[#FBF9F4] border border-[#D4CBB6] rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[#6F422B] hover:bg-[#5A3421] text-[#FBF9F4] text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Worker
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
