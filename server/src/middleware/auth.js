import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { fail } from './errorHandler.js';

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      name: user.name,
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const queryToken = typeof req.query?.token === 'string' ? req.query.token.trim() : '';
    const token = bearer || queryToken;

    if (!token) {
      return fail(res, 401, 'UNAUTHORIZED', 'Authentication token is required.');
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.sub).lean();
    if (!user || user.active === false) {
      return fail(res, 401, 'UNAUTHORIZED', 'Account no longer active.');
    }

    req.user = user;
    return next();
  } catch {
    return fail(res, 401, 'INVALID_TOKEN', 'Invalid or expired authentication token.');
  }
}

export function requireRole(...allowedRoles) {
  const allowed = new Set(allowedRoles.flat());
  return (req, res, next) => {
    if (!req.user) {
      return fail(res, 401, 'UNAUTHORIZED', 'Authentication required.');
    }
    if (!allowed.has(req.user.role)) {
      return fail(
        res,
        403,
        'FORBIDDEN',
        `Role "${req.user.role}" is not authorized for this action.`
      );
    }
    return next();
  };
}

/**
 * Enforces territorial jurisdiction (village/taluk/range) on permit file actions.
 */
export function assertJurisdiction(user, app) {
  const j = user.jurisdiction || {};
  if (user.role === 'VAO') {
    const villages = j.villages || [];
    if (villages.length > 0 && !villages.includes(app.village)) {
      const err = new Error(
        `VAO jurisdiction violation: village "${app.village}" is outside assigned villages [${villages.join(', ')}].`
      );
      err.statusCode = 403;
      err.code = 'JURISDICTION_FORBIDDEN';
      throw err;
    }
  }
  if (user.role === 'TAHSILDAR') {
    const taluks = j.taluks || [];
    if (taluks.length > 0 && !taluks.includes(app.taluk)) {
      const err = new Error(
        `Tahsildar jurisdiction violation: taluk "${app.taluk}" is outside assigned taluks [${taluks.join(', ')}].`
      );
      err.statusCode = 403;
      err.code = 'JURISDICTION_FORBIDDEN';
      throw err;
    }
  }
  if (user.role === 'FRO' || user.role === 'FORESTER') {
    const ranges = j.ranges || [];
    if (ranges.length > 0 && !ranges.includes(app.range)) {
      const err = new Error(
        `${user.role} jurisdiction violation: range "${app.range}" is outside assigned ranges [${ranges.join(', ')}].`
      );
      err.statusCode = 403;
      err.code = 'JURISDICTION_FORBIDDEN';
      throw err;
    }
  }
}
