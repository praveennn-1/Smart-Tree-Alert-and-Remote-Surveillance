import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ShieldCheck, AlertTriangle, ArrowLeft, QrCode, Calendar, MapPin, Trees } from 'lucide-react';
import { api, formatIst } from '../api';
import { StatusBadge } from '../components/ui/Badge';
import TreeHandsLogo from '../components/ui/TreeHandsLogo';
import QrCodeBox from '../components/QrCodeBox';

export default function VerifyOrderPage() {
  const { orderNumber } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .verifyPublicOrder(orderNumber)
      .then(setData)
      .catch((err) => setError(err.message || 'Verification failed.'))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  const verifyUrl = typeof window !== 'undefined' ? window.location.href : `/verify/${orderNumber}`;

  return (
    <div className="min-h-dvh bg-[#F7F8F5] p-4 sm:p-8 flex flex-col items-center justify-center">
      <div className="max-w-xl w-full bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_10px_28px_rgba(17,30,21,0.09)] overflow-hidden">
        <div className="bg-[#162A1B] text-white px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-black border border-white/20 flex items-center justify-center">
              <TreeHandsLogo className="w-7 h-7" trunkColor="#F2E4D8" leafColor="#B7E4AE" accentLeafColor="#74C365" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#74C365]">
                Kanniyakumari Public QR Check
              </div>
              <h1 className="text-sm sm:text-base font-extrabold">Tree Felling Permission Verification</h1>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#B7E4AE] hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Portal Login
          </Link>
        </div>

        <div className="p-6 space-y-4">
          {loading ? (
            <div className="text-center py-8 text-xs text-[#4F6258] font-semibold">
              Checking official registry for {orderNumber}...
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#A91101] font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE3DD] pb-4">
                <div>
                  <div className="text-[11px] font-mono text-[#4F6258] uppercase">Official Order No.</div>
                  <div className="text-xl font-extrabold font-mono text-[#162A1B] flex items-center gap-2 mt-0.5">
                    <ShieldCheck className="w-5 h-5 text-[#15803D]" />
                    <span>{data.orderNumber}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={data.status} />
                  <StatusBadge status={data.routeType} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-8 space-y-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD] flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#4A5D23] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[10px] uppercase font-bold text-[#4F6258]">Village / Taluk / Range</div>
                      <div className="font-bold text-[#111E15]">
                        {data.village} · {data.taluk} · {data.range}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD] flex items-start gap-2">
                    <Calendar className="w-4 h-4 text-[#4A5D23] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[10px] uppercase font-bold text-[#4F6258]">
                        Permit Validity Window (IST)
                      </div>
                      <div className="font-bold text-[#111E15]">
                        {formatIst(data.validFrom)} → {formatIst(data.validTo)}
                      </div>
                      <div className={`text-[11px] font-bold mt-0.5 ${data.windowActive ? 'text-[#15803D]' : 'text-[#A91101]'}`}>
                        {data.windowActive ? 'ACTIVE WINDOW' : 'WINDOW INACTIVE / CLOSED'}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD] flex items-start gap-2">
                    <Trees className="w-4 h-4 text-[#4A5D23] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[10px] uppercase font-bold text-[#4F6258]">
                        Approved Species &amp; Count ({data.totalApprovedCount} Trees)
                      </div>
                      <div className="font-bold text-[#111E15] mt-0.5">
                        {(data.speciesSummary || []).map((s) => `${s.species} ×${s.count}`).join(', ')}
                      </div>
                      <div className="text-[11px] text-[#4F6258] mt-0.5">
                        Replanting Obligation: {data.replantingRequired} saplings
                      </div>
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-4 flex flex-col items-center">
                  <QrCodeBox value={verifyUrl} size={115} label={data.orderNumber} />
                  <div className="text-[10px] text-[#4F6258] mt-1 flex items-center gap-1">
                    <QrCode className="w-3 h-3" /> Official QR
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#EFF2ED] border border-[#DCE3DD] text-[11px] text-[#4F6258] font-medium">
                Privacy Guarantee: {data.note}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
