import React from 'react';
import { MapPin, Clock, Smartphone, Cpu } from 'lucide-react';

function PresetScene({ preset }) {
  if (preset === 'timber_truck') {
    return (
      <svg viewBox="0 0 400 220" className="w-full h-full object-cover">
        <defs>
          <linearGradient id="skyTruck" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B3BAB4" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#EFF2ED" />
          </linearGradient>
        </defs>
        <rect width="400" height="220" fill="url(#skyTruck)" />
        <rect y="160" width="400" height="60" fill="#2A3B32" />
        <line x1="0" y1="190" x2="400" y2="190" stroke="#74C365" strokeWidth="3" strokeDasharray="16 12" />
        <rect x="48" y="102" width="210" height="50" rx="4" fill="#162A1B" />
        <rect x="258" y="88" width="84" height="64" rx="6" fill="#2E6F40" />
        <rect x="275" y="98" width="52" height="26" rx="3" fill="#FFFFFF" />
        <circle cx="96" cy="158" r="18" fill="#0F1F18" />
        <circle cx="96" cy="158" r="8" fill="#DCE3DD" />
        <circle cx="218" cy="158" r="18" fill="#0F1F18" />
        <circle cx="218" cy="158" r="8" fill="#DCE3DD" />
        <circle cx="305" cy="158" r="18" fill="#0F1F18" />
        <circle cx="305" cy="158" r="8" fill="#DCE3DD" />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <rect x="54" y={62 + i * 9} width="198" height="8" rx="4" fill={i % 2 === 0 ? '#7E4528' : '#63351E'} />
            <circle cx="56" cy={66 + i * 9} r="4" fill="#B3BAB4" />
          </g>
        ))}
        <text x="270" y="142" fontSize="9" fill="#FFFFFF" fontWeight="bold" fontFamily="monospace">
          TN-74-AX
        </text>
      </svg>
    );
  }

  const skyColor = preset === 'teak_plantation' ? '#B3BAB4' : '#EFF2ED';
  const trunkColor = preset === 'teak_plantation' ? '#7E4528' : preset === 'rubber_grove' ? '#5E6B64' : '#7E4528';
  const canopyColor = preset === 'tamarind_trunk' ? '#173B2C' : preset === 'teak_plantation' ? '#162A1B' : '#2E6F40';

  return (
    <svg viewBox="0 0 400 220" className="w-full h-full object-cover">
      <rect width="400" height="220" fill={skyColor} />
      <path d="M0 165 Q120 148 240 162 T400 155 L400 220 L0 220 Z" fill="#2E6F40" opacity="0.82" />
      <path d="M0 180 Q150 168 400 185 L400 220 L0 220 Z" fill="#162A1B" opacity="0.6" />
      {[75, 195, 315].map((cx, i) => (
        <g key={cx}>
          <path d={`M${cx - 10} 175 L${cx - 6} 78 L${cx + 8} 78 L${cx + 12} 175 Z`} fill={trunkColor} />
          <circle cx={cx} cy={66 + (i % 2) * 6} r={38} fill={canopyColor} opacity="0.95" />
          <circle cx={cx - 22} cy={78} r={24} fill="#4A5D23" opacity="0.32" />
          <circle cx={cx + 22} cy={76} r={22} fill="#111E15" opacity="0.38" />
        </g>
      ))}
    </svg>
  );
}

export default function GeoTreePhoto({ photo, detections = [], showDetections = true, compact = false }) {
  return (
    <div className="relative rounded-xl overflow-hidden border border-[#DCE3DD] bg-[#162A1B] shadow-[0_1px_2px_rgba(17,30,21,0.05)]">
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
              className="absolute border-2 border-[#74C365] bg-[#4A5D23]/18 rounded pointer-events-none transition-opacity duration-200"
            >
              <div className="bg-[#162A1B]/92 text-[#B7E4AE] text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-br leading-tight inline-flex items-center gap-1">
                <Cpu className="w-2.5 h-2.5" />
                {det.species} {det.confidence}%
              </div>
            </div>
          ))}

        {/* Top-left label */}
        <div className="absolute top-2 left-2 bg-[#162A1B]/85 backdrop-blur-xs text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-md border border-white/15">
          {photo?.label || 'Field Evidence'}
        </div>

        {/* Bottom GPS & Timestamp Metadata Badge */}
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-[#162A1B]/95 via-[#162A1B]/75 to-transparent px-2.5 py-2 text-white flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono">
          <span className="inline-flex items-center gap-1 text-[#74C365]">
            <MapPin className="w-3 h-3 shrink-0" />
            {photo?.gps || '8.2456° N, 77.3198° E'} {photo?.accuracy ? `(${photo.accuracy})` : ''}
          </span>
          <span className="inline-flex items-center gap-2 text-white/90">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {photo?.timestamp
                ? new Date(photo.timestamp).toLocaleString('en-IN', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })
                : 'Verified IST'}
            </span>
            {photo?.device && !compact && (
              <span className="hidden sm:inline-flex items-center gap-1 text-white/65">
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
