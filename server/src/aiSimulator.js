export const AI_DISCLAIMER =
  'AI Advisory Only — Final Verification & Legal Decision Rests with Competent Authority.';

export const SPECIES_PROFILES = {
  Teak: {
    botanical: 'Tectona grandis',
    scheduled: true,
    avgGirthCm: 142,
    cuFtPerTree: 22.5,
  },
  Jackfruit: {
    botanical: 'Artocarpus heterophyllus',
    scheduled: false,
    avgGirthCm: 128,
    cuFtPerTree: 16.0,
  },
  Rubber: {
    botanical: 'Hevea brasiliensis',
    scheduled: false,
    avgGirthCm: 96,
    cuFtPerTree: 9.5,
  },
  Tamarind: {
    botanical: 'Tamarindus indica',
    scheduled: false,
    avgGirthCm: 158,
    cuFtPerTree: 24.0,
  },
  Rosewood: {
    botanical: 'Dalbergia latifolia',
    scheduled: true,
    avgGirthCm: 150,
    cuFtPerTree: 26.0,
  },
  Coconut: {
    botanical: 'Cocos nucifera',
    scheduled: false,
    avgGirthCm: 84,
    cuFtPerTree: 6.5,
  },
};

export function analyzeTreeEvidence({ photos = [], requestedTrees = [] }) {
  const totalDeclared = requestedTrees.reduce((sum, t) => sum + Number(t.count || 0), 0);
  const photoCount = Math.max(photos.length, 1);

  // Build realistic detections based on declared species or default Kanniyakumari mix
  const speciesBreakdown =
    requestedTrees.length > 0
      ? requestedTrees.map((item, idx) => {
          const profile = SPECIES_PROFILES[item.species] || SPECIES_PROFILES.Jackfruit;
          const declared = Number(item.count || 1);
          // Slight realistic CV variance on larger counts, exact on small counts
          const detectedCount = declared >= 10 && idx === 0 ? declared + 1 : declared;
          const girthCm = Math.round(profile.avgGirthCm + ((idx * 7) % 15) - 5);
          const estVolumeCuFt = Number((detectedCount * profile.cuFtPerTree).toFixed(1));
          return {
            species: item.species,
            botanicalName: profile.botanical,
            scheduledSpecies: profile.scheduled,
            detectedCount,
            declaredCount: declared,
            avgGirthCm: girthCm,
            estimatedVolumeCuFt: estVolumeCuFt,
            confidence: Number((92.4 + ((idx * 2.1) % 5.8)).toFixed(1)),
          };
        })
      : [
          {
            species: 'Jackfruit',
            botanicalName: SPECIES_PROFILES.Jackfruit.botanical,
            scheduledSpecies: false,
            detectedCount: 4,
            declaredCount: 4,
            avgGirthCm: 126,
            estimatedVolumeCuFt: 64.0,
            confidence: 94.6,
          },
        ];

  const detectedTreeCount = speciesBreakdown.reduce((s, b) => s + b.detectedCount, 0);
  const totalVolumeCuFt = Number(
    speciesBreakdown.reduce((s, b) => s + b.estimatedVolumeCuFt, 0).toFixed(1)
  );
  const overallConfidence = Number(
    (
      speciesBreakdown.reduce((s, b) => s + b.confidence, 0) /
      Math.max(speciesBreakdown.length, 1)
    ).toFixed(1)
  );

  // Generate bounding boxes for visual overlay on primary evidence photo
  const detections = [];
  let boxIdx = 0;
  for (const sb of speciesBreakdown) {
    const boxesForSpecies = Math.min(sb.detectedCount, 4);
    for (let i = 0; i < boxesForSpecies; i++) {
      const col = boxIdx % 3;
      const row = Math.floor(boxIdx / 3);
      detections.push({
        id: `DET-${boxIdx + 1}`,
        label: `${sb.species} #${i + 1}`,
        species: sb.species,
        confidence: Number((sb.confidence - (i % 3) * 0.8).toFixed(1)),
        girthCm: sb.avgGirthCm + (i % 2 === 0 ? 4 : -3),
        bbox: {
          x: 8 + col * 30,
          y: 14 + (row % 2) * 34,
          w: 24,
          h: 44,
        },
      });
      boxIdx++;
    }
  }

  const requiresForestClearance = speciesBreakdown.some((b) => b.scheduledSpecies);
  const countMismatch = totalDeclared > 0 && detectedTreeCount !== totalDeclared;

  return {
    analyzedAt: new Date().toISOString(),
    modelVersion: 'KKH42-CanopyVision-v2.4 (Simulated)',
    photosAnalyzed: photoCount,
    detectedTreeCount,
    declaredTreeCount: totalDeclared || detectedTreeCount,
    totalEstimatedVolumeCuFt: totalVolumeCuFt,
    overallConfidence,
    requiresForestClearance,
    countMismatch,
    advisoryNote: countMismatch
      ? `Vision model detected ${detectedTreeCount} trunks vs ${totalDeclared} declared. Field VAO must verify overlapping canopies.`
      : requiresForestClearance
        ? 'Scheduled timber species (Teak/Rosewood) identified. Forest Department parallel clearance recommended.'
        : 'Detected tree count and species align with applicant declaration.',
    speciesBreakdown,
    detections,
    disclaimer: AI_DISCLAIMER,
  };
}

export function compareLoadVsPermit(application, loadDetails) {
  const permit = application.permit;
  const permittedTrees = permit?.permittedTrees || application.requestedTrees || [];
  const permittedCount = permittedTrees.reduce((s, t) => s + Number(t.count || 0), 0);
  const permittedVolume =
    permit?.maxVolumeCuFt ||
    Number(
      permittedTrees
        .reduce((s, t) => {
          const prof = SPECIES_PROFILES[t.species] || SPECIES_PROFILES.Jackfruit;
          return s + Number(t.count || 0) * prof.cuFtPerTree;
        }, 0)
        .toFixed(1)
    );

  const loadedLogs = Number(loadDetails.logCount || 0);
  const loadedVolume = Number(loadDetails.volumeCuFt || 0);
  const loadedSpecies = (loadDetails.speciesBreakdown || []).map((s) => s.species);
  const permittedSpecies = permittedTrees.map((s) => s.species);

  const anomalies = [];

  if (loadedLogs > permittedCount) {
    const excess = loadedLogs - permittedCount;
    anomalies.push({
      severity: 'CRITICAL',
      code: 'LOG_COUNT_EXCEEDED',
      message: `Loaded log count (${loadedLogs}) exceeds permitted tree count (${permittedCount}) by +${excess} logs.`,
    });
  }

  const volumeDiffPct =
    permittedVolume > 0 ? ((loadedVolume - permittedVolume) / permittedVolume) * 100 : 0;

  if (volumeDiffPct > 15) {
    anomalies.push({
      severity: 'CRITICAL',
      code: 'VOLUME_EXCESS_CRITICAL',
      message: `Loaded timber volume (${loadedVolume} cu.ft) is +${volumeDiffPct.toFixed(1)}% above permitted ceiling (${permittedVolume} cu.ft).`,
    });
  } else if (volumeDiffPct > 5) {
    anomalies.push({
      severity: 'WARNING',
      code: 'VOLUME_VARIANCE_AMBER',
      message: `Loaded volume (${loadedVolume} cu.ft) shows +${volumeDiffPct.toFixed(1)}% variance over estimate (${permittedVolume} cu.ft). Secondary check-post measurement advised.`,
    });
  }

  const unpermittedSpecies = loadedSpecies.filter((sp) => !permittedSpecies.includes(sp));
  if (unpermittedSpecies.length > 0) {
    anomalies.push({
      severity: 'CRITICAL',
      code: 'SPECIES_MISMATCH',
      message: `Unpermitted species detected in load manifest: ${unpermittedSpecies.join(', ')}.`,
    });
  }

  const hasCritical = anomalies.some((a) => a.severity === 'CRITICAL');
  const hasWarning = anomalies.some((a) => a.severity === 'WARNING');

  const status = hasCritical
    ? 'CRITICAL_DISCREPANCY'
    : hasWarning
      ? 'WARNING'
      : 'COMPLIANT';

  return {
    evaluatedAt: new Date().toISOString(),
    status,
    permittedCount,
    loadedLogs,
    permittedVolumeCuFt: permittedVolume,
    loadedVolumeCuFt: loadedVolume,
    volumeVariancePct: Number(volumeDiffPct.toFixed(1)),
    speciesMatch: unpermittedSpecies.length === 0,
    anomalies,
    confidence: 96.4,
    disclaimer: AI_DISCLAIMER,
  };
}
