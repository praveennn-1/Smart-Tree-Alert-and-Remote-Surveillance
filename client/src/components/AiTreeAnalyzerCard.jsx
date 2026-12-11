import React, { useState } from 'react';
import { Cpu, AlertTriangle, CheckCircle2, RefreshCw, Eye, EyeOff } from 'lucide-react';
import GeoTreePhoto from './GeoTreePhoto';
import Button from './ui/Button';

export default function AiTreeAnalyzerCard({ application, onRunAnalysis, busy }) {
  const [showOverlay, setShowOverlay] = useState(true);
  const ai = application?.aiAnalysis;
  const photos = application?.photos || [];

  return (
    <div className="bg-white rounded-2xl border border-[#DCE3DD] shadow-[0_1px_2px_rgba(15,41,30,0.05)] overflow-hidden animate-page-enter">
      {/* Clean Enterprise Card Header */}
      <div className="px-5 py-4 border-b border-[#DCE3DD] flex flex-wrap items-center justify-between gap-3 bg-white">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#EFF2ED] border border-[#DCE3DD] text-[#0F291E] flex items-center justify-center shrink-0">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#0F1F18]">
              AI Tree Evidence &amp; Count Analyzer
            </h3>
            <p className="text-[11px] text-[#4F6258]">
              Automated canopy detection, species classification, and timber volume estimation
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowOverlay((s) => !s)}
          >
            {showOverlay ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showOverlay ? 'Hide Bounding Boxes' : 'Show Bounding Boxes'}</span>
          </Button>
          {onRunAnalysis && (
            <Button
              variant="primary"
              size="sm"
              onClick={onRunAnalysis}
              disabled={busy}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
              <span>Re-Run AI Scan</span>
            </Button>
          )}
        </div>
      </div>

      {/* Mandatory AI Advisory Disclaimer */}
      <div className="bg-[#FEF3C7]/70 border-b border-[#F59E0B]/25 px-5 py-2.5 flex items-center gap-2 text-[#92400E] text-xs font-semibold">
        <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
        <span>
          {ai?.disclaimer ||
            'AI Advisory Only — Final Verification & Legal Decision Rests with Competent Authority.'}
        </span>
      </div>

      <div className="p-5 space-y-5">
        {photos.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {photos.map((photo, index) => (
              <GeoTreePhoto
                key={photo.id}
                photo={photo}
                detections={index === 0 ? ai?.detections || [] : []}
                showDetections={showOverlay}
              />
            ))}
          </div>
        )}

        {ai ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
                <div className="text-[11px] text-[#4F6258] font-bold uppercase tracking-wide">
                  Detected Trees
                </div>
                <div className="text-xl font-extrabold text-[#0F1F18] mt-1 tabular-nums">
                  {ai.detectedTreeCount}
                  <span className="text-xs font-medium text-[#4F6258] ml-1">
                    / {ai.declaredTreeCount} declared
                  </span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
                <div className="text-[11px] text-[#4F6258] font-bold uppercase tracking-wide">
                  Est. Volume
                </div>
                <div className="text-xl font-extrabold text-[#0F1F18] mt-1 tabular-nums">
                  {ai.totalEstimatedVolumeCuFt} <span className="text-xs font-semibold">cu.ft</span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
                <div className="text-[11px] text-[#4F6258] font-bold uppercase tracking-wide">
                  Confidence
                </div>
                <div className="text-xl font-extrabold text-[#15803D] mt-1 tabular-nums">
                  {ai.overallConfidence}%
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F8F5] border border-[#DCE3DD]">
                <div className="text-[11px] text-[#4F6258] font-bold uppercase tracking-wide">
                  Scheduled Species
                </div>
                <div className="text-sm font-bold mt-2">
                  {ai.requiresForestClearance ? (
                    <span className="text-[#B45309]">Yes (Forest NOC)</span>
                  ) : (
                    <span className="text-[#15803D]">No (Exempt)</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs p-3.5 rounded-xl bg-[#EFF2ED] border border-[#DCE3DD] text-[#0F1F18]">
              {ai.countMismatch ? (
                <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
              )}
              <div>
                <span className="font-bold">AI Field Advisory: </span>
                {ai.advisoryNote}
              </div>
            </div>

            <div className="overflow-x-auto border border-[#DCE3DD] rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#EFF2ED] border-b border-[#DCE3DD] text-[#4F6258] uppercase text-[10px]">
                    <th className="py-2.5 px-3">Species</th>
                    <th className="py-2.5 px-3">Botanical Name</th>
                    <th className="py-2.5 px-3">Detected / Declared</th>
                    <th className="py-2.5 px-3">Avg Girth</th>
                    <th className="py-2.5 px-3">Est. Volume</th>
                    <th className="py-2.5 px-3">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE3DD]">
                  {ai.speciesBreakdown?.map((row) => (
                    <tr key={row.species} className="hover:bg-[#F7F8F5]">
                      <td className="py-2.5 px-3 font-semibold text-[#0F1F18]">
                        {row.species}
                        {row.scheduledSpecies && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold">
                            Scheduled
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 italic text-[#4F6258]">{row.botanicalName}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums">
                        {row.detectedCount} / {row.declaredCount}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">{row.avgGirthCm} cm</td>
                      <td className="py-2.5 px-3 font-semibold tabular-nums">
                        {row.estimatedVolumeCuFt} cu.ft
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[#15803D] font-bold tabular-nums">
                        {row.confidence}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="text-xs text-[#4F6258] py-6 text-center">
            No AI scan run yet. Click &quot;Re-Run AI Scan&quot; to analyze uploaded tree photos.
          </div>
        )}
      </div>
    </div>
  );
}
