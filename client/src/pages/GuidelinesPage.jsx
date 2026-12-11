import React, { useState } from 'react';
import {
  BookOpen,
  ShieldCheck,
  Trees,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import Button from '../components/ui/Button';

const SOP_STEPS = [
  {
    num: '01',
    title: 'Citizen & Institutional Filing',
    detail:
      'Applicants select Individual Citizen, Institution, or Government Department. Required legal records (Patta/Chitta, Trust Resolution, or GO Work Order) adapt dynamically alongside geo-tagged photos.',
  },
  {
    num: '02',
    title: 'AI CanopyVision & Scheduled Tree Check',
    detail:
      'Automated canopy vision counts trunks and estimates cubic-foot volume. Scheduled timber species (Teak, Rosewood) automatically enforce a mandatory Forest Range Officer NOC stage.',
  },
  {
    num: '03',
    title: 'CSPRNG Anti-Collusion & Sequential DSC',
    detail:
      'A cryptographically random inspector draw assigns a cross-zone VAO. Each official (VAO → Tahsildar → Forest Officer → Sub-Collector) signs with a SHA-256 DSC hash.',
  },
  {
    num: '04',
    title: 'Worker Safety Gate, Transit QR & PFMS DBT',
    detail:
      'All cutting crew must pass Helmet, First-Aid & Active Insurance checks before permit issuance. Timber transit requires an AI Load Comparator check and NH-66 / NH-44 QR gate clearance.',
  },
];

export default function GuidelinesPage({ reference, onNavigate }) {
  const [subTab, setSubTab] = useState('SOP'); // SOP | SPECIES
  const speciesProfiles = reference?.speciesProfiles || {};

  return (
    <div className="space-y-6 pb-8 animate-page-enter">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-[#DCE3DD] p-6 flex flex-wrap items-center justify-between gap-4 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#4A5D23]">
            Standard Operating Procedures &amp; Reference
          </div>
          <h1 className="text-2xl font-extrabold text-[#111E15] tracking-tight">
            Governance Guidelines &amp; Species Rules
          </h1>
          <p className="text-xs text-[#4F6258]">
            Statutory felling procedures, anti-collusion verification stages, and scheduled timber
            NOC rules for Padmanabhapuram Sub-Division.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-[#F7F8F5] p-1 rounded-full border border-[#DCE3DD]">
          {[
            { id: 'SOP', label: 'Workflow SOPs', icon: BookOpen },
            { id: 'SPECIES', label: 'Species & NOC Matrix', icon: Trees },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`btn-tactile inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  active
                    ? 'bg-[#162A1B] text-white'
                    : 'text-[#4F6258] hover:text-[#111E15]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {subTab === 'SOP' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SOP_STEPS.map((s, idx) => (
            <div
              key={s.num}
              className={`card-interactive animate-stagger stagger-${idx + 1} bg-white rounded-2xl border border-[#DCE3DD] p-6 space-y-3 shadow-[0_1px_2px_rgba(17,30,21,0.05)]`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-[#4A5D23]">{s.num} /</span>
                <ShieldCheck className="w-4 h-4 text-[#162A1B]" />
              </div>
              <h2 className="text-base font-bold text-[#111E15]">{s.title}</h2>
              <p className="text-xs text-[#4F6258] leading-relaxed">{s.detail}</p>
            </div>
          ))}

          <div className="md:col-span-2 bg-[#162A1B] text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-widest text-[#74C365]">
                Ready to File or Inspect?
              </div>
              <div className="text-lg font-bold">
                Launch the live interactive Operations Workspace.
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="accent" pill onClick={() => onNavigate('WORKSPACE', 'APPLICANT')}>
                <span>Start New Application</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Button variant="darkOutline" pill onClick={() => onNavigate('WORKSPACE', 'OFFICIALS')}>
                <span>Official Approval Desk</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {subTab === 'SPECIES' && (
        <div className="bg-white rounded-2xl border border-[#DCE3DD] overflow-hidden shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
          <div className="p-5 border-b border-[#DCE3DD] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#111E15]">
                Kanniyakumari Timber Species &amp; Forest NOC Classification
              </h2>
              <p className="text-xs text-[#4F6258]">
                Reference parameters used by AI CanopyVision and the Load Comparator engine.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#EFF2ED] border-b border-[#DCE3DD] text-[10px] uppercase tracking-wider text-[#4F6258]">
                  <th className="py-3 px-4">Common Name</th>
                  <th className="py-3 px-4">Botanical Classification</th>
                  <th className="py-3 px-4">Avg Girth</th>
                  <th className="py-3 px-4">Est. Volume / Tree</th>
                  <th className="py-3 px-4">Forest Dept NOC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE3DD]">
                {Object.entries(speciesProfiles).map(([name, info]) => (
                  <tr key={name} className="hover:bg-[#F7F8F5]">
                    <td className="py-3 px-4 font-bold text-[#111E15]">{name}</td>
                    <td className="py-3 px-4 italic text-[#4F6258]">{info.botanical}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{info.avgGirthCm} cm</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{info.cuFtPerTree} cu.ft</td>
                    <td className="py-3 px-4">
                      {info.scheduled ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/30 font-semibold">
                          <AlertTriangle className="w-3 h-3" /> Mandatory Scheduled NOC
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E8F7DF] text-[#15803D] border border-[#15803D]/25 font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> Revenue Exemption Eligible
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
