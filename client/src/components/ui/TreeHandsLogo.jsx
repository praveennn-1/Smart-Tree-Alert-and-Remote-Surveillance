import React from 'react';

const LEFT_CANOPY_LEAVES = [
  // Outer left & lower fringe
  { x: 14, y: 63, r: -108, s: 0.9 },
  { x: 13, y: 54, r: -92, s: 1.0 },
  { x: 18, y: 45, r: -72, s: 0.95 },
  { x: 24, y: 69, r: -130, s: 0.85 },
  { x: 31, y: 69, r: -115, s: 0.75 },
  // Mid-left canopy
  { x: 21, y: 36, r: -58, s: 1.05 },
  { x: 30, y: 34, r: -42, s: 1.1 },
  { x: 29, y: 58, r: -95, s: 0.9 },
  { x: 38, y: 48, r: -52, s: 0.9 },
  // Upper-left crown
  { x: 29, y: 24, r: -44, s: 1.15 },
  { x: 38, y: 24, r: -26, s: 1.15 },
  { x: 47, y: 27, r: -14, s: 1.2 },
  { x: 44, y: 15, r: -24, s: 1.1 },
  { x: 54, y: 16, r: -8, s: 1.2 },
  // Inner canopy
  { x: 52, y: 36, r: -18, s: 1.05 },
  { x: 42, y: 40, r: -34, s: 0.95 },
];

const CENTER_TOP_LEAVES = [
  { x: 60, y: 11, r: 4, s: 1.1 },
  { x: 60, y: 24, r: -6, s: 1.0 },
  { x: 60, y: 36, r: 10, s: 0.9 },
];

function Leaf({ x, y, r, s = 1, fill }) {
  return (
    <path
      d="M0,-4.6 C2.7,-2.2 2.7,2.2 0,4.6 C-2.7,2.2 -2.7,-2.2 0,-4.6 Z"
      fill={fill}
      transform={`translate(${x}, ${y}) rotate(${r}) scale(${s})`}
    />
  );
}

const HAND_TRUNK_PATH =
  'M44 95 C47.5 85 48 74 47 67.5 C41.5 66 31.5 65.5 23.5 64 C21.8 63.6 22 61.8 23.8 61.5 C31.5 60.8 39 61 44.5 61.2 C36.5 58 26.8 55.8 20.5 52 C19.2 51.2 20 49.4 21.8 50 C29.2 52.2 37.5 54.2 44.8 56.5 C38.5 50.5 31.5 46 26.2 41.8 C25 40.8 26.2 39 27.8 40 C34 44.2 40.5 48.5 46.5 53.5 C42.2 46.5 38.2 40.5 35.2 35.2 C34.5 33.8 36.2 32.6 37.4 34 C41.2 39.2 45.2 45.2 49.2 51.2 C49.8 44.5 46.5 38.2 42.4 33 C41.5 31.8 43.2 30.4 44.6 31.8 C50 37.2 55 44.5 57.2 53.8 C58.1 65.5 58 80 58.6 95 Z';

export default function TreeHandsLogo({
  className = 'w-6 h-6',
  trunkColor = 'currentColor',
  leafColor = 'currentColor',
  accentLeafColor,
  ...props
}) {
  const secondaryLeaf = accentLeafColor || leafColor;

  return (
    <svg
      viewBox="0 0 120 100"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Left & mirrored right cupped-hand tree trunks */}
      <path d={HAND_TRUNK_PATH} fill={trunkColor} />
      <path d={HAND_TRUNK_PATH} fill={trunkColor} transform="translate(120, 0) scale(-1, 1)" />

      {/* Symmetric + organic canopy leaves */}
      {LEFT_CANOPY_LEAVES.map((leaf, idx) => (
        <React.Fragment key={idx}>
          <Leaf
            x={leaf.x}
            y={leaf.y}
            r={leaf.r}
            s={leaf.s}
            fill={idx % 2 === 0 ? leafColor : secondaryLeaf}
          />
          <Leaf
            x={120 - leaf.x}
            y={leaf.y + (idx % 3 === 0 ? -1.5 : 1)}
            r={-leaf.r}
            s={leaf.s}
            fill={idx % 2 === 0 ? secondaryLeaf : leafColor}
          />
        </React.Fragment>
      ))}

      {CENTER_TOP_LEAVES.map((leaf, idx) => (
        <Leaf
          key={`c-${idx}`}
          x={leaf.x}
          y={leaf.y}
          r={leaf.r}
          s={leaf.s}
          fill={idx % 2 === 0 ? secondaryLeaf : leafColor}
        />
      ))}
    </svg>
  );
}
