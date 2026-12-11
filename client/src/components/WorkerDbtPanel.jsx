import React, { useState, useEffect } from 'react';
import {
  HardHat,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  IndianRupee,
  ShieldAlert,
} from 'lucide-react';
import Button from './ui/Button';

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
    onSaveWorkers(updated);
  }

  function removeWorker(idx) {
    const updated = workers.filter((_, i) => i !== idx);
    setWorkers(updated);
    onSaveWorkers(updated);
  }

  return (
    <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] overflow-hidden animate-page-enter">
      {/* Clean Enterprise Card Header */}
      <div className="px-5 py-4 border-b border-[#DCE3DD] flex flex-wrap items-center justify-between gap-3 bg-white">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#EFF2ED] border border-[#DCE3DD] text-[#0F291E] flex items-center justify-center shrink-0">
            <HardHat className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#0F1F18]">
              Worker Safety Roster &amp; PFMS Direct Benefit Transfer (DBT)
            </h3>
            <p className="text-[11px] text-[#4F6258]">
              Mandatory pre-permit safety verification and post-cutting direct wage disbursement
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-full bg-[#F7F8F5] border border-[#DCE3DD] text-[#0F1F18] font-semibold tabular-nums">
            Crew: {workers.length}
          </span>
          {allSafe ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E8F7DF] text-[#15803D] border border-[#15803D]/25 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> Safety Ready
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#A91101] text-white font-semibold">
              <ShieldAlert className="w-3.5 h-3.5" /> Safety Incomplete
            </span>
          )}
        </div>
      </div>

      <div className="p-5 space-y-4">
        {!allSafe && (
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#A91101] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-[#A91101] shrink-0 mt-0.5" />
            <div>
              <strong>Mandatory Pre-Permit Gate:</strong> Verified ID, Helmet, First-Aid Kit, and
              Active Accident Insurance must be confirmed for every worker before Sub-Collector
              approval.
            </div>
          </div>
        )}

        <div className="overflow-x-auto border border-[#DCE3DD] rounded-xl">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-[#EFF2ED] border-b border-[#DCE3DD] text-[#4F6258] uppercase text-[10px]">
                <th className="py-2.5 px-3">Worker &amp; ID</th>
                <th className="py-2.5 px-3">Role &amp; Contacts</th>
                <th className="py-2.5 px-3">Safety &amp; Insurance</th>
                <th className="py-2.5 px-3">Attendance &amp; Wage</th>
                <th className="py-2.5 px-3">PFMS DBT Payout</th>
                {!readOnly && <th className="py-2.5 px-3 text-right">Remove</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE3DD]">
              {workers.map((w, idx) => (
                <tr key={w.id} className="align-top hover:bg-[#F7F8F5]">
                  <td className="py-3 px-3">
                    <div className="font-bold text-[#0F1F18]">{w.name}</div>
                    <div className="font-mono text-[11px] text-[#4F6258]">{w.verifiedId}</div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-[#EFF2ED] text-[#0F291E] font-semibold text-[11px]">
                      {w.role}
                    </span>
                    <div className="text-[11px] text-[#4F6258] mt-1">Ph: {w.phone}</div>
                    <div className="text-[10px] text-[#4F6258]/80">Emerg: {w.emergencyContact}</div>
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
                            className="accent-[#0F291E]"
                          />
                          <span
                            className={
                              w.safety?.[key]
                                ? 'text-[#0F1F18] font-medium'
                                : 'text-[#A91101] font-semibold'
                            }
                          >
                            {label}
                          </span>
                        </label>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-bold text-[#0F1F18] flex items-center gap-0.5 tabular-nums">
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
                        className="accent-[#0F291E]"
                      />
                      <span>Site Attendance</span>
                    </label>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        w.dbtStatus === 'Credited via PFMS/DBT'
                          ? 'bg-[#E8F7DF] text-[#15803D] border border-[#15803D]/25'
                          : w.dbtStatus === 'Initiated'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : 'bg-[#EFF2ED] text-[#4F6258]'
                      }`}
                    >
                      {w.dbtStatus}
                    </span>
                    {w.dbtRef && (
                      <div className="font-mono text-[10px] text-[#4F6258] mt-0.5">{w.dbtRef}</div>
                    )}
                    {w.dbtStatus !== 'Credited via PFMS/DBT' && (
                      <div className="mt-1.5">
                        <Button
                          variant="subtle"
                          size="xs"
                          disabled={busy}
                          onClick={() =>
                            onUpdateDbt(w.id, {
                              attendanceMarked: true,
                              dbtStatus: 'Credited via PFMS/DBT',
                            })
                          }
                        >
                          Disburse PFMS DBT →
                        </Button>
                      </div>
                    )}
                  </td>
                  {!readOnly && (
                    <td className="py-3 px-3 text-right">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => removeWorker(idx)}
                        title="Remove worker"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-[#A91101]" />
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
              {workers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#4F6258]">
                    No workers registered yet. Add cutting crew below.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="text-[#4F6258] tabular-nums">
            Total Wage Pool:{' '}
            <strong className="text-[#0F1F18]">₹{totalWages.toLocaleString('en-IN')}</strong> · DBT
            Credited:{' '}
            <strong className="text-[#15803D]">
              {creditedCount}/{workers.length}
            </strong>
          </div>
          {!readOnly && workers.length > 0 && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#2E6F40]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Safety &amp; DBT updates sync automatically
            </span>
          )}
        </div>

        {!readOnly && (
          <form
            onSubmit={handleAddWorker}
            className="bg-[#F7F8F5] border border-[#DCE3DD] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end"
          >
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#4F6258] mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. K. Senthil"
                value={newWorker.name}
                onChange={(e) => setNewWorker({ ...newWorker, name: e.target.value })}
                className="kkh-input w-full px-2.5 h-9 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#4F6258] mb-1">
                Verified ID *
              </label>
              <input
                type="text"
                required
                placeholder="ESHRAM-TN-..."
                value={newWorker.verifiedId}
                onChange={(e) => setNewWorker({ ...newWorker, verifiedId: e.target.value })}
                className="kkh-input w-full px-2.5 h-9 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#4F6258] mb-1">Phone</label>
              <input
                type="text"
                placeholder="94430 XXXXX"
                value={newWorker.phone}
                onChange={(e) => setNewWorker({ ...newWorker, phone: e.target.value })}
                className="kkh-input w-full px-2.5 h-9 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#4F6258] mb-1">Role</label>
              <select
                value={newWorker.role}
                onChange={(e) => setNewWorker({ ...newWorker, role: e.target.value })}
                className="kkh-input w-full px-2.5 h-9 text-xs"
              >
                <option value="Cutter">Cutter</option>
                <option value="Loader">Loader</option>
                <option value="Supervisor">Supervisor</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#4F6258] mb-1">
                Emergency Contact
              </label>
              <input
                type="text"
                placeholder="Kin Name & Phone"
                value={newWorker.emergencyContact}
                onChange={(e) => setNewWorker({ ...newWorker, emergencyContact: e.target.value })}
                className="kkh-input w-full px-2.5 h-9 text-xs"
              />
            </div>
            <Button type="submit" variant="accent" size="sm" className="h-9" disabled={busy}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add Worker</span>
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
