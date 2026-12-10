import React from 'react';
import { X, Printer, FileCheck2 } from 'lucide-react';
import QrCodeBox from './QrCodeBox';

export default function PhysicalRegisterModal({ application, latestHash, onClose }) {
  if (!application) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#1E281B]/75 backdrop-blur-xs flex items-start justify-center overflow-y-auto p-4 sm:p-6">
      <div className="print-sheet bg-[#FBF9F4] w-full max-w-4xl rounded-xl shadow-2xl border-2 border-[#2A3623] overflow-hidden my-4">
        {/* Top Modal Controls (hidden on print) */}
        <div className="no-print bg-[#2A3623] text-[#F4EFE4] px-5 py-3 flex items-center justify-between border-b-2 border-[#6F422B]">
          <div className="flex items-center gap-2 text-sm font-bold">
            <FileCheck2 className="w-4 h-4 text-[#D9C598]" />
            Dual Online / Physical Office Register Copy — Form TC/KKH-42
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6F422B] hover:bg-[#5A3421] text-[#FBF9F4] text-xs font-bold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print / Save PDF Register
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-[#3B492C] hover:bg-[#55643D] text-[#F4EFE4] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Tamil Nadu Revenue Department Physical Register Body */}
        <div className="p-6 sm:p-8 space-y-5 text-[#1E281B] bg-white">
          <div className="border-b-2 border-[#2A3623] pb-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-[#55643D]">
                Government of Tamil Nadu · Revenue Department · Kanniyakumari District
              </div>
              <h2 className="text-xl font-extrabold text-[#2A3623] mt-0.5">
                PADMANABHAPURAM SUB-COLLECTOR OFFICE — TREE FELLING REGISTER
              </h2>
              <div className="text-xs text-slate-700 mt-1">
                Register Entry Form: <strong>TC/KKH-42</strong> · Digital Sync ID:{' '}
                <strong className="font-mono">{application.id}</strong> · Generated:{' '}
                {new Date().toLocaleString('en-IN')}
              </div>
            </div>
            <QrCodeBox
              size={84}
              label={application.id}
              value={JSON.stringify({
                id: application.id,
                permit: application.permit?.permitNumber || 'PENDING',
                hash: latestHash?.slice(0, 16),
              })}
            />
          </div>

          {/* Section A: Applicant & Land Record */}
          <table className="w-full text-xs border border-slate-400 border-collapse">
            <tbody>
              <tr className="bg-[#EAE3D2]/70 text-[#2A3623]">
                <th colSpan={4} className="text-left p-2 border border-slate-400 font-bold uppercase">
                  Part I — Applicant &amp; Land Revenue Particulars
                </th>
              </tr>
              <tr>
                <td className="p-2 border border-slate-300 font-semibold w-1/4">Applicant Name</td>
                <td className="p-2 border border-slate-300 w-1/4">{application.applicantName}</td>
                <td className="p-2 border border-slate-300 font-semibold w-1/4">Category</td>
                <td className="p-2 border border-slate-300 w-1/4">{application.applicantCategory}</td>
              </tr>
              <tr>
                <td className="p-2 border border-slate-300 font-semibold">Taluk / Village</td>
                <td className="p-2 border border-slate-300">
                  {application.taluk} / {application.village}
                </td>
                <td className="p-2 border border-slate-300 font-semibold">Survey No. &amp; GPS</td>
                <td className="p-2 border border-slate-300 font-mono text-[11px]">
                  {application.surveyNumber} ({application.gpsPolygon})
                </td>
              </tr>
              <tr>
                <td className="p-2 border border-slate-300 font-semibold">Trees Permitted / Req.</td>
                <td className="p-2 border border-slate-300" colSpan={3}>
                  {application.requestedTrees
                    .map((t) => `${t.count} × ${t.species}`)
                    .join(', ')}{' '}
                  | Permit No:{' '}
                  <strong className="font-mono">
                    {application.permit?.permitNumber || 'Pending Approval'}
                  </strong>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Section B: Multi-Tier Official Signatures */}
          <table className="w-full text-xs border border-slate-400 border-collapse">
            <thead>
              <tr className="bg-[#EAE3D2]/70 text-[#2A3623]">
                <th colSpan={4} className="text-left p-2 border border-slate-400 font-bold uppercase">
                  Part II — Sequential Official Verification &amp; Digital Signature Hashes
                </th>
              </tr>
              <tr className="bg-slate-50 text-[11px]">
                <th className="p-2 border border-slate-300 text-left">Stage</th>
                <th className="p-2 border border-slate-300 text-left">Signing Official</th>
                <th className="p-2 border border-slate-300 text-left">Remarks</th>
                <th className="p-2 border border-slate-300 text-left">DSC Hash &amp; Date</th>
              </tr>
            </thead>
            <tbody>
              {application.workflowHistory?.map((w, i) => (
                <tr key={i}>
                  <td className="p-2 border border-slate-300 font-semibold">{w.stage}</td>
                  <td className="p-2 border border-slate-300">{w.actorName}</td>
                  <td className="p-2 border border-slate-300">{w.remarks}</td>
                  <td className="p-2 border border-slate-300 font-mono text-[10px]">
                    <div>{w.signatureHash}</div>
                    <div>{new Date(w.timestamp).toLocaleDateString('en-IN')}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Section C: Worker Safety & DBT + Transit */}
          <table className="w-full text-xs border border-slate-400 border-collapse">
            <tbody>
              <tr className="bg-[#EAE3D2]/70 text-[#2A3623]">
                <th colSpan={2} className="text-left p-2 border border-slate-400 font-bold uppercase">
                  Part III — Worker DBT &amp; Check-Post Transit Status
                </th>
              </tr>
              <tr>
                <td className="p-2 border border-slate-300 font-semibold w-1/3">
                  Registered Workers &amp; DBT
                </td>
                <td className="p-2 border border-slate-300">
                  {application.workers?.length || 0} worker(s) registered ·{' '}
                  {application.workers?.map((w) => `${w.name} (${w.dbtStatus})`).join('; ') ||
                    'None'}
                </td>
              </tr>
              <tr>
                <td className="p-2 border border-slate-300 font-semibold">
                  Transit Pass &amp; Check-Post
                </td>
                <td className="p-2 border border-slate-300">
                  {application.transitPass
                    ? `${application.transitPass.passId} · Vehicle ${application.loadDetails?.vehicleReg} · AI Load Status: ${application.loadComparison?.status} · Check-Post: ${application.checkPostVerification?.status || 'Pending'}`
                    : 'Not dispatched yet'}
                </td>
              </tr>
              <tr>
                <td className="p-2 border border-slate-300 font-semibold">
                  Ledger Anchor SHA-256
                </td>
                <td className="p-2 border border-slate-300 font-mono text-[11px]">
                  {latestHash || 'Verified via KKH-42 Audit Chain'}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="pt-6 flex justify-between items-end text-xs text-slate-700">
            <div>
              <div>Clerk / Record Keeper</div>
              <div className="mt-6 border-t border-slate-400 pt-1 w-44">Office Seal &amp; Date</div>
            </div>
            <div className="text-right">
              <div>Countersigned</div>
              <div className="mt-6 border-t border-slate-400 pt-1 w-56">
                Sub-Collector, Padmanabhapuram
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
