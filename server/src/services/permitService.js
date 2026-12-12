import crypto from 'node:crypto';
import { Application } from '../models/Application.js';
import { Village } from '../models/Village.js';
import { getActiveSettings } from '../models/Settings.js';

export function computeTreeListHash({ surveyNumber, village, trees }) {
  const normalized = {
    surveyNumber: String(surveyNumber || '').trim().toUpperCase(),
    village: String(village || '').trim().toLowerCase(),
    trees: (trees || []).map((t) => ({
      treeNo: String(t.treeNo || ''),
      species: String(t.species || '').trim(),
      count: Number(t.count || 0),
      approxGirthCm: Number(t.approxGirthCm || 0),
    })),
  };
  return crypto.createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

export async function determineApplicationRouting({
  villageName,
  landCategory,
  applicantType,
  trees = [],
  session = null,
}) {
  const [villageDoc, settings] = await Promise.all([
    Village.findOne({ name: villageName }).session(session).lean(),
    getActiveSettings(session),
  ]);

  const speciesMap = new Map(
    (settings.speciesCatalog || []).map((s) => [s.name.toLowerCase(), s])
  );

  const hasSandalwood = trees.some(
    (t) => speciesMap.get(String(t.species || '').toLowerCase())?.category === 'SANDALWOOD' ||
      String(t.species || '').toLowerCase() === 'sandalwood'
  );
  const isHillOrPrivateForest =
    Boolean(villageDoc?.hillArea) ||
    Boolean(villageDoc?.ecoSensitive) ||
    landCategory === 'HILL_PRIVATE_FOREST';

  let effectiveRoute = 'ROUTE_A';
  if (hasSandalwood && !isHillOrPrivateForest) {
    effectiveRoute = 'ROUTE_C';
  } else if (isHillOrPrivateForest) {
    effectiveRoute = 'ROUTE_B';
  }

  let routeType = effectiveRoute;
  if (applicantType === 'GOVT_UTILITY') {
    routeType = 'ROUTE_D';
  }

  return { routeType, effectiveRoute, villageDoc };
}

/**
 * Used by Sensor Monitoring module to verify if an ACTIVE approved permit covers (lat, lng) at atDate.
 */
export async function findMatchingApprovedPermit({ lat, lng, atDate = new Date() }) {
  const eventTime = new Date(atDate);
  const pointGeometry = {
    type: 'Point',
    coordinates: [Number(lng), Number(lat)],
  };

  const activeStates = ['APPROVED', 'FELLING_IN_PROGRESS'];

  const polygonMatch = await Application.findOne({
    state: { $in: activeStates },
    validFrom: { $lte: eventTime },
    validTo: { $gte: eventTime },
    location: {
      $geoIntersects: {
        $geometry: pointGeometry,
      },
    },
  });

  if (polygonMatch) {
    return polygonMatch;
  }

  const nearbyPointPermit = await Application.findOne({
    state: { $in: activeStates },
    validFrom: { $lte: eventTime },
    validTo: { $gte: eventTime },
    'location.type': 'Point',
    location: {
      $nearSphere: {
        $geometry: pointGeometry,
        $maxDistance: 150,
      },
    },
  });

  return nearbyPointPermit || null;
}
