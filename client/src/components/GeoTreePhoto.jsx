import React from 'react';
import { MapPin, Clock, Smartphone, Cpu } from 'lucide-react';

function PresetScene({ preset }) {
  if (preset === 'timber_truck') {
    return (
      <svg viewBox="0 0 400 220" className="w-full h-full object-cover">
        <defs>
          <linearGradient id="skyTruck" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#dbeafe" />
            <stop offset="100%" stopColor="#f1f5f9" />
          </linearGradient>
        </defs>
        <rect width="400" height="220" fill="url(#skyTruck)" />
        <rect y="160" width="400" height="60" fill="#475569" />
        <line x1="0" y1="190" x2="400" y2="190" stroke="#facc15" strokeWidth="3" strokeDasharray="16 12" />
        {/* Truck flatbed + cab */}
        <rect x="48" y="102" width="210" height="50" rx="4" fill="#3B492C" />
        <rect x="258" y="88" width="84" height="64" rx="6" fill="#6F422B" />
        <rect x="275" y="98" width="52" height="26" rx="3" fill="#F4EFE4" />
        <circle cx="96" cy="158" r="18" fill="#1E281B" />
        <circle cx="96" cy="158" r="8" fill="#D4CBB6" />
        <circle cx="218" cy="158" r="18" fill="#1E281B" />
        <circle cx="218" cy="158" r="8" fill="#D4CBB6" />
        <circle cx="305" cy="158" r="18" fill="#1E281B" />
        <circle cx="305" cy="158" r="8" fill="#D4CBB6" />
        {/* Timber Logs stacked */}
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <rect x="54" y={62 + i * 9} width="198" height="8" rx="4" fill={i % 2 === 0 ? '#6F422B' : '#53301E'} />
            <circle cx="56" cy={66 + i * 9} r="4" fill="#D4CBB6" />
          </g>
        ))}
        <text x="270" y="142" fontSize="9" fill="#F4EFE4" fontWeight="bold">TN-74-AX</text>
      </svg>
    );
  }

  const skyColor = preset === 'teak_plantation' ? '#EAE3D2' : '#F2ECE0';
  const trunkColor = preset === 'teak_plantation' ? '#6F422B' : preset === 'rubber_grove' ? '#6B726D' : '#53301E';
  const canopyColor = preset === 'tamarind_trunk' ? '#3B492C' : preset === 'teak_plantation' ? '#2A3623' : '#55643D';

  return (
    <svg viewBox="0 0 400 220" className="w-full h-full object-cover">
      <rect width="400" height="220" fill={skyColor} />
      <path d="M0 165 Q120 148 240 162 T400 155 L400 220 L0 220 Z" fill="#55643D" opacity="0.88" />
      <path d="M0 180 Q150 168 400 185 L400 220 L0 220 Z" fill="#2A3623" opacity="0.55" />
      {/* Tree trunks and canopies */}
      {[75, 195, 315].map((cx, i) => (
        <g key={cx}>
          <path
            d={`M${cx - 10} 175 L${cx - 6} 78 L${cx + 8} 78 L${cx + 12} 175 Z`}
            fill={trunkColor}
          />
          <circle cx={cx} cy={66 + (i % 2) * 6} r={38} fill={canopyColor} opacity="0.95" />
          <circle cx={cx - 22} cy={78} r={24} fill="#7C8A62" opacity="0.5" />
          <circle cx={cx + 22} cy={76} r={22} fill="#1E281B" opacity="0.45" />
        </g>
      ))}
    </svg>
  );
}

export default function GeoTreePhoto({ photo, detections = [], showDetections = true, compact = false }) {
  return (
    <div className="relative rounded-xl overflow-hidden border border-[#D4CBB6] bg-[#1E281B] shadow-xs">
      <div className={compact ? 'h-36 w-full relative' : 'h-56 w-full relative'}>
        {photo?.dataUrl ? (
          <img
            src={photo.dataUrl}
            alt={photo.label || 'Geo-tagged tree photo'}
            className="w-full h-full object-cover"
          />
        ) : (
          <PresetScene preset={photo?.preset || 'jackfruit_canopy'} />
        )}

        {/* AI Bounding Boxes Overlay */}
        {showDetections &&
          detections.map((det) => (
            <div
              key={det.id}
              style={{
                left: `${det.bbox.x}%`,
                top: `${det.bbox.y}%`,
                width: `${det.bbox.w}%`,
                height: `${det.bbox.h}%`,
              }}
              className="absolute border-2 border-[#D9C598] bg-[#F4EFE4]/15 rounded pointer-events-none"
            >
              <div className="bg-[#1E281B]/90 text-[#F4EFE4] text-[9px] font-mono px-1.5 py-0.5 rounded-br leading-tight inline-flex items-center gap-1">
                <Cpu className="w-2.5 h-2.5" />
                {det.species} {det.confidence}%
              </div>
            </div>
          ))}

        {/* Top-left label */}
        <div className="absolute top-2 left-2 bg-[#1E281B]/80 backdrop-blur-xs text-[#F4EFE4] text-[11px] font-medium px-2 py-0.5 rounded-md border border-[#D9C598]/35">
          {photo?.label || 'Field Evidence'}
        </div>

        {/* Bottom GPS & Timestamp Metadata Badge */}
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-[#1E281B]/95 via-[#2A3623]/80 to-transparent px-2.5 py-2 text-[#F4EFE4] flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono">
          <span className="inline-flex items-center gap-1 text-[#D9C598]">
            <MapPin className="w-3 h-3 shrink-0" />
            {photo?.gps || '8.2456° N, 77.3198° E'} {photo?.accuracy ? `(${photo.accuracy})` : ''}
          </span>
          <span className="inline-flex items-center gap-2 text-[#F4EFE4]">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {photo?.timestamp ? new Date(photo.timestamp).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : 'Verified IST'}
            </span>
            {photo?.device && !compact && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[#D4CBB6]">
                <Smartphone className="w-3 h-3" />
                {photo.device}
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
