import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileCheck2, PlusCircle, Clock, ArrowRight, Filter } from 'lucide-react';
import { formatIst } from '../api';
import Button from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';

export default function ApplicationsListPage({ user, applications = [] }) {
  const [routeFilter, setRouteFilter] = useState('ALL');
  const [stateFilter, setStateFilter] = useState('ALL');

  const canCreate = user?.role === 'APPLICANT' || user?.role === 'LANDOWNER';

  const filtered = useMemo(() => {
    return applications.filter((a) => {
      if (routeFilter !== 'ALL' && a.routeType !== routeFilter) return false;
      if (stateFilter === 'ACTIONABLE') {
        return !['APPROVED', 'REJECTED', 'CLOSED'].includes(a.state);
      }
      if (stateFilter === 'APPROVED_ACTIVE') {
        return ['APPROVED', 'FELLING_IN_PROGRESS', 'POST_FELLING_VERIFIED', 'TRANSIT_ISSUED', 'HANDED_OVER', 'REPLANTING_MONITORING'].includes(a.state);
      }
      return true;
    });
  }, [applications, routeFilter, stateFilter]);

  return (
    <div className="space-y-5 pb-8 animate-page-enter">
      <div className="bg-white rounded-2xl border border-[#DCE3DD] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#4A5D23]">
            KKH-42 Parallel Revenue &amp; Forest Workflow
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-[#111E15] flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-[#4A5D23]" />
            <span>Permit Files Queue ({filtered.length})</span>
          </h1>
          <p className="text-xs text-[#4F6258] mt-0.5">
            Scoped strictly to {user?.role} jurisdiction · SLA figures are sample, verify with office.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <Filter className="w-3.5 h-3.5 text-[#4F6258]" />
            <select
              value={routeFilter}
              onChange={(e) => setRouteFilter(e.target.value)}
              className="kkh-input px-2.5 h-8 text-xs"
            >
              <option value="ALL">All Routes (A–D)</option>
              <option value="ROUTE_A">Route A · Patta Timber</option>
              <option value="ROUTE_B">Route B · Hill Area Committee</option>
              <option value="ROUTE_C">Route C · Sandalwood Depot</option>
              <option value="ROUTE_D">Route D · Govt/Utility</option>
            </select>
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="kkh-input px-2.5 h-8 text-xs"
            >
              <option value="ALL">All Stages</option>
              <option value="ACTIONABLE">In Progress / Scrutiny</option>
              <option value="APPROVED_ACTIVE">Sanctioned / Post-Order</option>
            </select>
          </div>

          {canCreate && (
            <Link to="/applications/new">
              <Button variant="accent" size="sm" pill>
                <PlusCircle className="w-3.5 h-3.5" />
                <span>New Permit Draft</span>
              </Button>
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5">
        {filtered.map((app) => (
          <div
            key={app._id}
            className="bg-white rounded-2xl border border-[#DCE3DD] p-4 sm:p-5 shadow-[0_1px_2px_rgba(17,30,21,0.05)] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-[#162A1B] text-[#B7E4AE]">
                  {app.acknowledgmentNumber || `DRAFT-${String(app._id).slice(-5)}`}
                </span>
                {app.orderNumber && (
                  <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#E8F7DF] text-[#15803D] border border-[#15803D]/30">
                    {app.orderNumber}
                  </span>
                )}
                <StatusBadge status={app.routeType} />
                <StatusBadge status={app.state} />
                <StatusBadge status={app.revenueState} />
                {app.sla && <StatusBadge status={app.sla.status} />}
              </div>

              <div className="text-sm font-bold text-[#111E15]">
                Survey {app.surveyNumber} · {app.village}, {app.taluk} ({app.range})
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4F6258]">
                <span>
                  Applicant: <strong className="text-[#111E15]">{app.applicantName}</strong> ({app.applicantMaskedId})
                </span>
                <span>
                  Trees: <strong className="text-[#111E15]">{app.totalTrees}</strong> (
                  {(app.trees || []).map((t) => `${t.species} ×${t.count}`).join(', ')})
                </span>
                {app.sla?.dueAt && (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                    <Clock className="w-3 h-3" /> SLA {app.sla.totalSlaDays}d (sample, verify with office) · Due {formatIst(app.sla.dueAt)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {app.orderNumber && (
                <Link to={`/verify/${app.orderNumber}`}>
                  <Button variant="secondary" size="sm">
                    QR Verify
                  </Button>
                </Link>
              )}
              <Link to={`/applications/${app._id}`}>
                <Button variant="primary" size="sm" pill>
                  <span>Open File Dossier</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="bg-white rounded-2xl border border-[#DCE3DD] p-10 text-center text-xs text-[#4F6258]">
            No permit applications match your role &amp; filter selection.
          </div>
        )}
      </div>
    </div>
  );
}
