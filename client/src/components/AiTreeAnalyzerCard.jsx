import React, { useState } from 'react';
import { Cpu, AlertTriangle, CheckCircle2, RefreshCw, Eye, EyeOff } from 'lucide-react';
import GeoTreePhoto from './GeoTreePhoto';

export default function AiTreeAnalyzerCard({ application, onRunAnalysis, busy }) {
  const [showOverlay, setShowOverlay] = useState(true);
  const ai = application?.aiAnalysis;
  const photos = application?.photos || [];

  return (
    <div className="bg-[#FBF9F4] rounded-xl border border-[#D4CBB6] shadow-xs overflow-hidden">
      {/* Clean Enterprise Card Header */}
      <div className="px-5 py-3.5 border-b border-[#D4CBB6]/70 flex flex-wrap items-center justify-between gap-3 bg-[#FBF9F4]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#EAE3D2] text-[#3B492C] flex items-center justify-center shrink-0">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#1E281B]">
              AI Tree Evidence &amp; Count Analyzer
            </h3>
            <p className="text-[11px] text-[#55643D]">
              Automated canopy detection, species classification, and timber volume estimation
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowOverlay((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F5F1E8] hover:bg-[#EAE3D2] text-[#2A3623] text-xs font-semibold transition cursor-pointer border border-[#D4CBB6]"
          >
            {showOverlay ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showOverlay ? 'Hide Bounding Boxes' : 'Show Bounding Boxes'}
          </button>
          {onRunAnalysis && (
            <button
              type="button"
              onClick={onRunAnalysis}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6F422B] hover:bg-[#5A3421] text-[#FBF9F4] text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
              Re-Run AI Scan
            </button>
          )}
        </div>
      </div>

      {/* Mandatory AI Advisory Disclaimer */}
      <div className="bg-[#6F422B]/10 border-b border-[#6F422B]/25 px-5 py-2 flex items-center gap-2 text-[#5A3421] text-xs font-semibold">
        <AlertTriangle className="w-4 h-4 text-[#6F422B] shrink-0" />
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
              <div className="p-3.5 rounded-xl bg-[#F5F1E8] border border-[#D4CBB6]">
                <div className="text-[11px] text-[#55643D] font-semibold uppercase tracking-wide">
                  Detected Trees
                </div>
                <div className="text-xl font-extrabold text-[#1E281B] mt-1 tabular-nums">
                  {ai.detectedTreeCount}
                  <span className="text-xs font-medium text-[#55643D] ml-1">
                    / {ai.declaredTreeCount} declared
                  </span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F5F1E8] border border-[#D4CBB6]">
                <div className="text-[11px] text-[#55643D] font-semibold uppercase tracking-wide">
                  Est. Volume
                </div>
                <div className="text-xl font-extrabold text-[#1E281B] mt-1 tabular-nums">
                  {ai.totalEstimatedVolumeCuFt} <span className="text-xs font-semibold">cu.ft</span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F5F1E8] border border-[#D4CBB6]">
                <div className="text-[11px] text-[#55643D] font-semibold uppercase tracking-wide">
                  Confidence
                </div>
                <div className="text-xl font-extrabold text-[#3B492C] mt-1 tabular-nums">
                  {ai.overallConfidence}%
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F5F1E8] border border-[#D4CBB6]">
                <div className="text-[11px] text-[#55643D] font-semibold uppercase tracking-wide">
                  Scheduled Species
                </div>
                <div className="text-sm font-bold mt-2">
                  {ai.requiresForestClearance ? (
                    <span className="text-[#6F422B]">Yes (Forest NOC)</span>
                  ) : (
                    <span className="text-[#3B492C]">No (Exempt)</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs p-3 rounded-lg bg-[#EAE3D2]/60 border border-[#D4CBB6] text-[#1E281B]">
              {ai.countMismatch ? (
                <AlertTriangle className="w-4 h-4 text-[#6F422B] shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#3B492C] shrink-0 mt-0.5" />
              )}
              <div>
                <span className="font-bold">AI Field Advisory: </span>
                {ai.advisoryNote}
              </div>
            </div>

            <div className="overflow-x-auto border border-[#D4CBB6] rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#EAE3D2]/70 border-b border-[#D4CBB6] text-[#3B492C] uppercase text-[10px]">
                    <th className="py-2.5 px-3">Species</th>
                    <th className="py-2.5 px-3">Botanical Name</th>
                    <th className="py-2.5 px-3">Detected / Declared</th>
                    <th className="py-2.5 px-3">Avg Girth</th>
                    <th className="py-2.5 px-3">Est. Volume</th>
                    <th className="py-2.5 px-3">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4CBB6]/60">
                  {ai.speciesBreakdown?.map((row) => (
                    <tr key={row.species} className="hover:bg-[#EAE3D2]/30">
                      <td className="py-2.5 px-3 font-semibold text-[#1E281B]">
                        {row.species}
                        {row.scheduledSpecies && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#6F422B]/15 text-[#6F422B] text-[10px]">
                            Scheduled
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 italic text-[#55643D]">{row.botanicalName}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums">
                        {row.detectedCount} / {row.declaredCount}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">{row.avgGirthCm} cm</td>
                      <td className="py-2.5 px-3 font-semibold tabular-nums">
                        {row.estimatedVolumeCuFt} cu.ft
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[#3B492C] font-semibold tabular-nums">
                        {row.confidence}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="text-xs text-slate-500 py-6 text-center">
            No AI scan run yet. Click &quot;Re-Run AI Scan&quot; to analyze uploaded tree photos.
          </div>
        )}
      </div>
    </div>
  );
}
