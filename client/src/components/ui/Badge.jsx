import React from 'react';

export const STATUS_META = {
  PENDING_VAO: {
    label: 'Pending VAO',
    cls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/30',
    dot: 'bg-[#B45309]',
  },
  PENDING_TAHSILDAR: {
    label: 'Pending Tahsildar',
    cls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/30',
    dot: 'bg-[#B45309]',
  },
  PENDING_FOREST: {
    label: 'Forest NOC',
    cls: 'bg-[#EFF2ED] text-[#2E6F40] border-[#2E6F40]/30',
    dot: 'bg-[#2E6F40]',
  },
  PENDING_SUB_COLLECTOR: {
    label: 'Ready: Sub-Collector',
    cls: 'bg-[#E8F7DF] text-[#162A1B] border-[#2E6F40]/35',
    dot: 'bg-[#15803D]',
  },
  APPROVED_PERMIT_ISSUED: {
    label: 'Permit Issued',
    cls: 'bg-[#E8F7DF] text-[#15803D] border-[#15803D]/30',
    dot: 'bg-[#15803D]',
  },
  IN_TRANSIT: {
    label: 'In Transit',
    cls: 'bg-[#EFF2ED] text-[#162A1B] border-[#162A1B]/25',
    dot: 'bg-[#2E6F40]',
  },
  FLAGGED_AT_CHECKPOST: {
    label: 'AI Flagged',
    cls: 'bg-[#A91101] text-white border-[#A91101]',
    dot: 'bg-white',
  },
  CLEARED_COMPLETED: {
    label: 'Cleared',
    cls: 'bg-[#162A1B] text-[#74C365] border-[#162A1B]',
    dot: 'bg-[#74C365]',
  },
  HOLD_CLARIFICATION: {
    label: 'On Hold',
    cls: 'bg-[#EFF2ED] text-[#4F6258] border-[#DCE3DD]',
    dot: 'bg-[#4F6258]',
  },
  REJECTED: {
    label: 'Rejected',
    cls: 'bg-[#FEF2F2] text-[#A91101] border-[#FECACA]',
    dot: 'bg-[#A91101]',
  },
};

export function StatusBadge({ status, className = '' }) {
  const meta = STATUS_META[status] || {
    label: status?.replace(/_/g, ' ') || 'Unknown',
    cls: 'bg-[#EFF2ED] text-[#111E15] border-[#DCE3DD]',
    dot: 'bg-[#4F6258]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-semibold tracking-tight whitespace-nowrap ${meta.cls} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
      {meta.label}
    </span>
  );
}
