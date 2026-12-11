import React from 'react';
import { X, Printer, FileCheck2 } from 'lucide-react';
import QrCodeBox from './QrCodeBox';
import Button from './ui/Button';
import TreeHandsLogo from './ui/TreeHandsLogo';

export default function PhysicalRegisterModal({ application, latestHash, onClose }) {
  if (!application) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0F1F18]/75 backdrop-blur-xs flex items-start justify-center overflow-y-auto overscroll-contain p-2 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
      <div className="print-sheet animate-modal-enter bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-[#DCE3DD] overflow-hidden my-2 sm:my-4">
        {/* Top Modal Controls (hidden on print) */}
        <div className="no-print bg-[#162A1B] text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold">
            <FileCheck2 className="w-4 h-4 text-[#74C365]" />
            <span>Dual Online / Physical Office Register Copy — Form TC/KKH-42</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="accent" size="sm" pill onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF Register</span>
            </Button>
            <Button variant="darkOutline" size="sm" onClick={onClose} aria-label="Close modal">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Printable Tamil Nadu Revenue Department Physical Register Body */}
        <div className="p-6 sm:p-8 space-y-5 text-[#111E15] bg-white">
          <div className="border-b-2 border-[#162A1B] pb-4 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#EFF2ED] border border-[#DCE3DD] flex items-center justify-center shrink-0">
                <TreeHandsLogo
                  className="w-9 h-9"
                  trunkColor="#7E4528"
                  leafColor="#4A5D23"
                  accentLeafColor="#2E6F40"
                />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-[#2E6F40]">
                  Government of Tamil Nadu · Revenue Department · Kanniyakumari District
                </div>
                <h2 className="text-xl font-extrabold text-[#162A1B] mt-0.5">
                  PADMANABHAPURAM SUB-COLLECTOR OFFICE — TREE FELLING REGISTER
                </h2>
                <div className="text-xs text-[#4F6258] mt-1">
                  Register Entry Form: <strong>TC/KKH-42</strong> · Digital Sync ID:{' '}
                  <strong className="font-mono text-[#0F1F18]">{application.id}</strong> · Generated:{' '}
                  {new Date().toLocaleString('en-IN')}
                </div>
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
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-xs border border-[#B8C7BE] border-collapse">
            <tbody>
              <tr className="bg-[#EFF2ED] text-[#0F291E]">
                <th colSpan={4} className="text-left p-2 border border-[#B8C7BE] font-bold uppercase">
                  Part I — Applicant &amp; Land Revenue Particulars
                </th>
              </tr>
              <tr>
                <td className="p-2 border border-[#DCE3DD] font-semibold w-1/4">Applicant Name</td>
                <td className="p-2 border border-[#DCE3DD] w-1/4">{application.applicantName}</td>
                <td className="p-2 border border-[#DCE3DD] font-semibold w-1/4">Category</td>
                <td className="p-2 border border-[#DCE3DD] w-1/4">{application.applicantCategory}</td>
              </tr>
              <tr>
                <td className="p-2 border border-[#DCE3DD] font-semibold">Taluk / Village</td>
                <td className="p-2 border border-[#DCE3DD]">
                  {application.taluk} / {application.village}
                </td>
                <td className="p-2 border border-[#DCE3DD] font-semibold">Survey No. &amp; GPS</td>
                <td className="p-2 border border-[#DCE3DD] font-mono text-[11px]">
                  {application.surveyNumber} ({application.gpsPolygon})
                </td>
              </tr>
              <tr>
                <td className="p-2 border border-[#DCE3DD] font-semibold">Trees Permitted / Req.</td>
                <td className="p-2 border border-[#DCE3DD]" colSpan={3}>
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
          </div>

          {/* Section B: Multi-Tier Official Signatures */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-xs border border-[#B8C7BE] border-collapse">
            <thead>
              <tr className="bg-[#EFF2ED] text-[#0F291E]">
                <th colSpan={4} className="text-left p-2 border border-[#B8C7BE] font-bold uppercase">
                  Part II — Sequential Official Verification &amp; Digital Signature Hashes
                </th>
              </tr>
              <tr className="bg-[#F7F8F5] text-[11px]">
                <th className="p-2 border border-[#DCE3DD] text-left">Stage</th>
                <th className="p-2 border border-[#DCE3DD] text-left">Signing Official</th>
                <th className="p-2 border border-[#DCE3DD] text-left">Remarks</th>
                <th className="p-2 border border-[#DCE3DD] text-left">DSC Hash &amp; Date</th>
              </tr>
            </thead>
            <tbody>
              {application.workflowHistory?.map((w, i) => (
                <tr key={i}>
                  <td className="p-2 border border-[#DCE3DD] font-semibold">{w.stage}</td>
                  <td className="p-2 border border-[#DCE3DD]">{w.actorName}</td>
                  <td className="p-2 border border-[#DCE3DD]">{w.remarks}</td>
                  <td className="p-2 border border-[#DCE3DD] font-mono text-[10px]">
                    <div>{w.signatureHash}</div>
                    <div>{new Date(w.timestamp).toLocaleDateString('en-IN')}</div>
                  </td>
                </tr>
              ))}
            </tbody>
            </table>
          </div>

          {/* Section C: Worker Safety & DBT + Transit */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-xs border border-[#B8C7BE] border-collapse">
            <tbody>
              <tr className="bg-[#EFF2ED] text-[#0F291E]">
                <th colSpan={2} className="text-left p-2 border border-[#B8C7BE] font-bold uppercase">
                  Part III — Worker DBT &amp; Check-Post Transit Status
                </th>
              </tr>
              <tr>
                <td className="p-2 border border-[#DCE3DD] font-semibold w-1/3">
                  Registered Workers &amp; DBT
                </td>
                <td className="p-2 border border-[#DCE3DD]">
                  {application.workers?.length || 0} worker(s) registered ·{' '}
                  {application.workers?.map((w) => `${w.name} (${w.dbtStatus})`).join('; ') ||
                    'None'}
                </td>
              </tr>
              <tr>
                <td className="p-2 border border-[#DCE3DD] font-semibold">
                  Transit Pass &amp; Check-Post
                </td>
                <td className="p-2 border border-[#DCE3DD]">
                  {application.transitPass
                    ? `${application.transitPass.passId} · Vehicle ${application.loadDetails?.vehicleReg} · AI Load Status: ${application.loadComparison?.status} · Check-Post: ${application.checkPostVerification?.status || 'Pending'}`
                    : 'Not dispatched yet'}
                </td>
              </tr>
              <tr>
                <td className="p-2 border border-[#DCE3DD] font-semibold">
                  Ledger Anchor SHA-256
                </td>
                <td className="p-2 border border-[#DCE3DD] font-mono text-[11px]">
                  {latestHash || 'Verified via KKH-42 Audit Chain'}
                </td>
              </tr>
            </tbody>
            </table>
          </div>

          <div className="pt-6 flex flex-wrap justify-between items-end gap-6 text-xs text-[#4F6258]">
            <div>
              <div>Clerk / Record Keeper</div>
              <div className="mt-6 border-t border-[#B8C7BE] pt-1 w-44">Office Seal &amp; Date</div>
            </div>
            <div className="text-right">
              <div>Countersigned</div>
              <div className="mt-6 border-t border-[#B8C7BE] pt-1 w-56">
                Sub-Collector, Padmanabhapuram
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
