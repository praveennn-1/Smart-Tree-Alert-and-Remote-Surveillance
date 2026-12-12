import React from 'react';

export const STATUS_META = {
  // KKH-42 Main Application States
  DRAFT: { label: 'Draft', cls: 'bg-[#EFF2ED] text-[#4F6258] border-[#DCE3DD]', dot: 'bg-[#4F6258]' },
  AWAITING_CONSENT: { label: 'Awaiting Consent / NOC', cls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/35', dot: 'bg-[#B45309]' },
  SUBMITTED: { label: 'Submitted', cls: 'bg-[#EFF2ED] text-[#162A1B] border-[#162A1B]/25', dot: 'bg-[#162A1B]' },
  FOREST_SCRUTINY: { label: 'Forest Scrutiny', cls: 'bg-[#EFF2ED] text-[#2E6F40] border-[#2E6F40]/30', dot: 'bg-[#2E6F40]' },
  QUERY_RAISED: { label: 'Query Raised (SLA Paused)', cls: 'bg-[#FEF2F2] text-[#A91101] border-[#FECACA]', dot: 'bg-[#A91101]' },
  ASSIGNED_TO_FRO: { label: 'Assigned to FRO', cls: 'bg-[#EFF2ED] text-[#2E6F40] border-[#2E6F40]/30', dot: 'bg-[#2E6F40]' },
  INSPECTION_SCHEDULED: { label: 'Inspection Scheduled', cls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/35', dot: 'bg-[#B45309]' },
  INSPECTED: { label: 'Inspected', cls: 'bg-[#E8F7DF] text-[#162A1B] border-[#2E6F40]/35', dot: 'bg-[#2E6F40]' },
  COMMITTEE_PENDING: { label: 'Committee Pending', cls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/35', dot: 'bg-[#B45309]' },
  COMMITTEE_DECIDED: { label: 'Committee Decided', cls: 'bg-[#E8F7DF] text-[#162A1B] border-[#2E6F40]/35', dot: 'bg-[#2E6F40]' },
  SANCTION_PENDING: { label: 'Sanction Pending', cls: 'bg-[#E8F7DF] text-[#162A1B] border-[#4A5D23]/40', dot: 'bg-[#4A5D23]' },
  APPROVED: { label: 'Approved Permit Order', cls: 'bg-[#E8F7DF] text-[#15803D] border-[#15803D]/35', dot: 'bg-[#15803D]' },
  REJECTED: { label: 'Rejected', cls: 'bg-[#FEF2F2] text-[#A91101] border-[#FECACA]', dot: 'bg-[#A91101]' },
  FELLING_IN_PROGRESS: { label: 'Felling Logged', cls: 'bg-[#F5EBE4] text-[#7E4528] border-[#7E4528]/35', dot: 'bg-[#7E4528]' },
  POST_FELLING_VERIFIED: { label: 'Post-Felling Verified', cls: 'bg-[#E8F7DF] text-[#162A1B] border-[#2E6F40]/35', dot: 'bg-[#2E6F40]' },
  TRANSIT_ISSUED: { label: 'Transit Pass Issued', cls: 'bg-[#162A1B] text-[#B7E4AE] border-[#162A1B]', dot: 'bg-[#74C365]' },
  HANDED_OVER: { label: 'Handed Over (Depot)', cls: 'bg-[#162A1B] text-[#B7E4AE] border-[#162A1B]', dot: 'bg-[#74C365]' },
  REPLANTING_MONITORING: { label: 'Replanting 3/6/12m', cls: 'bg-[#E8F7DF] text-[#15803D] border-[#15803D]/30', dot: 'bg-[#15803D]' },
  CLOSED: { label: 'Closed & Deposit Released', cls: 'bg-[#162A1B] text-[#74C365] border-[#162A1B]', dot: 'bg-[#74C365]' },

  // Revenue Channel Sub-States
  NOT_STARTED: { label: 'Rev: Not Started', cls: 'bg-[#EFF2ED] text-[#4F6258] border-[#DCE3DD]', dot: 'bg-[#4F6258]' },
  VAO_PENDING: { label: 'Rev: VAO Pending', cls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/35', dot: 'bg-[#B45309]' },
  TAHSILDAR_PENDING: { label: 'Rev: Tahsildar Pending', cls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/35', dot: 'bg-[#B45309]' },
  REVENUE_VERIFIED: { label: 'REVENUE VERIFIED', cls: 'bg-[#E8F7DF] text-[#15803D] border-[#15803D]/35', dot: 'bg-[#15803D]' },
  REVENUE_RETURNED: { label: 'Rev: Returned Discrepancy', cls: 'bg-[#FEF2F2] text-[#A91101] border-[#FECACA]', dot: 'bg-[#A91101]' },
  REVENUE_REJECTED: { label: 'Rev: Title Rejected', cls: 'bg-[#A91101] text-white border-[#A91101]', dot: 'bg-white' },

  // Routes & SLA Status
  ROUTE_A: { label: 'Route A · Patta Timber', cls: 'bg-[#EFF2ED] text-[#162A1B] border-[#162A1B]/25', dot: 'bg-[#4A5D23]' },
  ROUTE_B: { label: 'Route B · Hill Area Committee', cls: 'bg-[#F5EBE4] text-[#7E4528] border-[#7E4528]/35', dot: 'bg-[#7E4528]' },
  ROUTE_C: { label: 'Route C · Sandalwood Depot', cls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/40', dot: 'bg-[#B45309]' },
  ROUTE_D: { label: 'Route D · Utility Agency', cls: 'bg-[#EFF2ED] text-[#2E6F40] border-[#2E6F40]/35', dot: 'bg-[#2E6F40]' },
  RUNNING: { label: 'SLA Running', cls: 'bg-[#E8F7DF] text-[#15803D] border-[#15803D]/30', dot: 'bg-[#15803D]' },
  PAUSED: { label: 'SLA Paused', cls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/35', dot: 'bg-[#B45309]' },
  WARNING_75: { label: 'SLA 75% Warning', cls: 'bg-[#FEF3C7] text-[#92400E] border-[#B45309]', dot: 'bg-[#B45309]' },
  BREACHED: { label: 'SLA BREACHED', cls: 'bg-[#A91101] text-white border-[#A91101]', dot: 'bg-white' },

  // Alert statuses & severities
  HIGH: { label: 'HIGH', cls: 'bg-[#A91101] text-white border-[#A91101]', dot: 'bg-white' },
  MEDIUM: { label: 'MEDIUM', cls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/35', dot: 'bg-[#B45309]' },
  LOW: { label: 'LOW', cls: 'bg-[#EFF2ED] text-[#4F6258] border-[#DCE3DD]', dot: 'bg-[#4F6258]' },
  NEW: { label: 'NEW', cls: 'bg-[#A91101] text-white border-[#A91101]', dot: 'bg-white' },
  ACKNOWLEDGED: { label: 'ACKNOWLEDGED', cls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/35', dot: 'bg-[#B45309]' },
  DISPATCHED: { label: 'DISPATCHED', cls: 'bg-[#EFF2ED] text-[#162A1B] border-[#162A1B]/25', dot: 'bg-[#4A5D23]' },
  RESOLVED: { label: 'RESOLVED', cls: 'bg-[#E8F7DF] text-[#15803D] border-[#15803D]/30', dot: 'bg-[#15803D]' },

  // Device statuses
  ONLINE: { label: 'ONLINE', cls: 'bg-[#E8F7DF] text-[#15803D] border-[#15803D]/30', dot: 'bg-[#15803D]' },
  OFFLINE: { label: 'OFFLINE', cls: 'bg-[#A91101] text-white border-[#A91101]', dot: 'bg-white' },
};

export function StatusBadge({ status, className = '' }) {
  const meta = STATUS_META[status] || {
    label: status?.replace(/_/g, ' ') || 'Unknown',
    cls: 'bg-[#EFF2ED] text-[#111E15] border-[#DCE3DD]',
    dot: 'bg-[#4F6258]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold tracking-tight whitespace-nowrap ${meta.cls} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
      {meta.label}
    </span>
  );
}
