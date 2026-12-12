/**
 * Single source-of-truth workflow transition table for KKH-42 Tree-Cutting Governance.
 * Every state transition and role authorization is validated strictly against this table.
 */
export const TRANSITION_TABLE = [
  {
    id: 'REQUEST_CONSENT',
    fromStates: ['DRAFT'],
    toState: 'AWAITING_CONSENT',
    allowedRoles: ['APPLICANT', 'LANDOWNER'],
    requiredDocs: [],
    requiredFields: ['surveyNumber', 'village', 'taluk', 'trees'],
    sideEffects: ['CREATE_CONSENTS_AND_NOCS', 'NOTIFY_OWNERS'],
    description: 'Freeze tree-list hash and dispatch consent & co-owner NOC requests.',
  },
  {
    id: 'SUBMIT_APPLICATION',
    fromStates: ['AWAITING_CONSENT'],
    toState: 'SUBMITTED',
    allowedRoles: ['APPLICANT', 'LANDOWNER'],
    requiredDocs: ['CONSENT_ACCEPTED', 'CO_OWNER_NOCS_SIGNED'],
    requiredFields: ['treeListHash'],
    sideEffects: ['GENERATE_ACK_PDF', 'START_SLA', 'OPEN_PARALLEL_CHANNELS'],
    description: 'Verify all landowner/co-owner consents, generate Ack Receipt PDF, and open parallel Revenue + Forest channels.',
  },
  {
    id: 'ENTER_FOREST_SCRUTINY',
    fromStates: ['SUBMITTED'],
    toState: 'FOREST_SCRUTINY',
    allowedRoles: ['SYSTEM', 'APPLICANT', 'LANDOWNER', 'DFO_OFFICE_CLERK'],
    requiredDocs: [],
    requiredFields: ['acknowledgmentNumber'],
    sideEffects: ['NOTIFY_VAO_AND_CLERK'],
    description: 'Route file into parallel Revenue (VAO_PENDING) and Forest Scrutiny (FOREST_SCRUTINY).',
  },
  {
    id: 'RAISE_QUERY',
    fromStates: ['FOREST_SCRUTINY'],
    toState: 'QUERY_RAISED',
    allowedRoles: ['DFO_OFFICE_CLERK'],
    requiredDocs: [],
    requiredFields: ['question'],
    sideEffects: ['PAUSE_SLA', 'NOTIFY_APPLICANT'],
    description: 'DFO Clerk raises portal query; pauses SLA timer.',
  },
  {
    id: 'REPLY_QUERY',
    fromStates: ['QUERY_RAISED'],
    toState: 'FOREST_SCRUTINY',
    allowedRoles: ['APPLICANT', 'LANDOWNER'],
    requiredDocs: [],
    requiredFields: ['replyText'],
    sideEffects: ['RESUME_SLA', 'NOTIFY_CLERK'],
    description: 'Applicant answers query and resumes SLA clock.',
  },
  {
    id: 'ASSIGN_TO_FRO',
    fromStates: ['FOREST_SCRUTINY'],
    toState: 'ASSIGNED_TO_FRO',
    allowedRoles: ['DFO'],
    requiredDocs: [],
    requiredFields: ['assignedFroId'],
    sideEffects: ['NOTIFY_FRO'],
    description: 'DFO assigns scrutinized application to range-matched FRO.',
  },
  {
    id: 'SCHEDULE_INSPECTION',
    fromStates: ['ASSIGNED_TO_FRO'],
    toState: 'INSPECTION_SCHEDULED',
    allowedRoles: ['FRO'],
    requiredDocs: [],
    requiredFields: ['scheduledDate'],
    sideEffects: ['NOTIFY_INSPECTION_NOTICE'],
    description: 'FRO schedules joint site inspection and notifies Applicant, Landowner, and VAO.',
  },
  {
    id: 'COMPLETE_INSPECTION',
    fromStates: ['INSPECTION_SCHEDULED'],
    toState: 'INSPECTED',
    allowedRoles: ['FRO'],
    requiredDocs: ['FIELD_INSPECTION_REPORT'],
    requiredFields: ['enumerationItems', 'mahazarSigned'],
    sideEffects: ['AUTO_COMPARE_ENUMERATION', 'LOCK_INSPECTION_DOCS'],
    description: 'FRO submits enumeration, signed Joint Mahazar, and inspection report (requires REVENUE_VERIFIED).',
  },
  {
    id: 'PLACE_ON_COMMITTEE_AGENDA',
    fromStates: ['INSPECTED'],
    toState: 'COMMITTEE_PENDING',
    allowedRoles: ['COMMITTEE_SECRETARY'],
    requiredDocs: [],
    requiredFields: ['agendaDate'],
    routeFilter: (app) => app.effectiveRoute === 'ROUTE_B',
    sideEffects: ['NOTIFY_COMMITTEE'],
    description: 'ROUTE_B only: Committee Secretary places file on District Hill Area Committee agenda.',
  },
  {
    id: 'RECORD_COMMITTEE_RESOLUTION',
    fromStates: ['COMMITTEE_PENDING'],
    toState: 'COMMITTEE_DECIDED',
    allowedRoles: ['COMMITTEE_SECRETARY'],
    requiredDocs: ['COMMITTEE_RESOLUTION_PDF'],
    requiredFields: ['minutes', 'decision'],
    routeFilter: (app) => app.effectiveRoute === 'ROUTE_B',
    sideEffects: ['GENERATE_RESOLUTION_PDF'],
    description: 'ROUTE_B only: Secretary records minutes & generates Committee Resolution PDF.',
  },
  {
    id: 'FORWARD_TO_SANCTION_FROM_INSPECTED',
    fromStates: ['INSPECTED'],
    toState: 'SANCTION_PENDING',
    allowedRoles: ['FRO', 'DFO'],
    requiredDocs: ['FIELD_INSPECTION_REPORT'],
    requiredFields: ['revenueVerified'],
    routeFilter: (app) => app.effectiveRoute !== 'ROUTE_B',
    sideEffects: ['NOTIFY_SANCTION_AUTHORITY'],
    description: 'ROUTE_A/C: Forward inspected & revenue-verified file directly to DFO sanction queue.',
  },
  {
    id: 'FORWARD_TO_SANCTION_FROM_COMMITTEE',
    fromStates: ['COMMITTEE_DECIDED'],
    toState: 'SANCTION_PENDING',
    allowedRoles: ['COMMITTEE_SECRETARY', 'DISTRICT_COLLECTOR'],
    requiredDocs: ['COMMITTEE_RESOLUTION_PDF'],
    requiredFields: ['revenueVerified'],
    routeFilter: (app) => app.effectiveRoute === 'ROUTE_B',
    sideEffects: ['NOTIFY_COLLECTOR'],
    description: 'ROUTE_B: Forward Committee-decided file to District Collector for final sanction.',
  },
  {
    id: 'SANCTION_APPROVE',
    fromStates: ['SANCTION_PENDING'],
    toState: 'APPROVED',
    allowedRoles: ['DFO', 'DISTRICT_COLLECTOR'],
    requiredDocs: ['FIELD_INSPECTION_REPORT'],
    requiredFields: ['revenueVerified', 'validDays'],
    roleGuard: (role, app) =>
      app.effectiveRoute === 'ROUTE_B' ? role === 'DISTRICT_COLLECTOR' : role === 'DFO',
    sideEffects: ['ISSUE_ORDER_PDF_QR', 'CREATE_REPLANTING_TRACKER', 'COMPLETE_SLA', 'FORWARD_TO_FRO_AND_PARTIES'],
    description: 'Competent sanctioning authority (DFO for A/C, District Collector for B) issues official Tree Felling Order PDF + QR.',
  },
  {
    id: 'SANCTION_REJECT',
    fromStates: ['SANCTION_PENDING', 'COMMITTEE_DECIDED'],
    toState: 'REJECTED',
    allowedRoles: ['DFO', 'DISTRICT_COLLECTOR'],
    requiredDocs: [],
    requiredFields: ['reason'],
    roleGuard: (role, app) =>
      app.effectiveRoute === 'ROUTE_B' ? role === 'DISTRICT_COLLECTOR' : role === 'DFO',
    sideEffects: ['COMPLETE_SLA', 'NOTIFY_REJECTION'],
    description: 'Competent authority rejects application with mandatory written reason.',
  },
  {
    id: 'LOG_FELLING',
    fromStates: ['APPROVED'],
    toState: 'FELLING_IN_PROGRESS',
    allowedRoles: ['APPLICANT', 'LANDOWNER'],
    requiredDocs: [],
    requiredFields: ['treesFelled', 'workerCount'],
    sideEffects: ['COMPARE_FELLING_WITH_ORDER'],
    description: 'Applicant logs felling execution, worker count, wages (restricted), and start/end photos.',
  },
  {
    id: 'POST_FELLING_VERIFY',
    fromStates: ['FELLING_IN_PROGRESS'],
    toState: 'POST_FELLING_VERIFIED',
    allowedRoles: ['FRO'],
    requiredDocs: ['POST_FELLING_REPORT'],
    requiredFields: ['logCount', 'estimatedVolumeCuFt'],
    sideEffects: ['FLAG_UNORDERED_TREES'],
    description: 'FRO logs post-felling timber verification & measurement report.',
  },
  {
    id: 'ISSUE_TRANSIT_PERMIT',
    fromStates: ['POST_FELLING_VERIFIED'],
    toState: 'TRANSIT_ISSUED',
    allowedRoles: ['DFO'],
    requiredDocs: ['TRANSIT_PERMIT_PDF'],
    requiredFields: ['propertyMark', 'vehicleNumber'],
    routeFilter: (app) => app.routeType !== 'ROUTE_C',
    sideEffects: ['GENERATE_TRANSIT_PDF_QR'],
    description: 'DFO issues Property Mark & Timber Transit Permit PDF + QR (blocked for ROUTE_C Sandalwood).',
  },
  {
    id: 'HANDOVER_SANDALWOOD',
    fromStates: ['POST_FELLING_VERIFIED'],
    toState: 'HANDED_OVER',
    allowedRoles: ['DFO', 'FRO'],
    requiredDocs: ['SANDALWOOD_DEPOT_RECEIPT_PDF'],
    requiredFields: ['depotName'],
    routeFilter: (app) => app.routeType === 'ROUTE_C',
    sideEffects: ['GENERATE_HANDOVER_PDF'],
    description: 'ROUTE_C only: Record handover of felled sandalwood to Forest Department depot.',
  },
  {
    id: 'ENTER_REPLANTING_MONITORING',
    fromStates: ['TRANSIT_ISSUED', 'HANDED_OVER'],
    toState: 'REPLANTING_MONITORING',
    allowedRoles: ['APPLICANT', 'LANDOWNER', 'FRO', 'DFO'],
    requiredDocs: [],
    requiredFields: [],
    sideEffects: ['SCHEDULE_REPLANTING_REMINDERS'],
    description: 'Transition file into 3, 6, and 12 month replanting monitoring.',
  },
  {
    id: 'CLOSE_FILE',
    fromStates: ['REPLANTING_MONITORING'],
    toState: 'CLOSED',
    allowedRoles: ['DFO', 'FRO'],
    requiredDocs: [],
    requiredFields: ['depositReleased'],
    sideEffects: ['MARK_CLOSED'],
    description: 'Release security deposit after verified replanting and close file.',
  },
];

export const REVENUE_TRANSITION_TABLE = [
  {
    id: 'VAO_VERIFY',
    fromStates: ['VAO_PENDING', 'REVENUE_RETURNED'],
    toState: 'TAHSILDAR_PENDING',
    allowedRoles: ['VAO'],
    requiredDocs: ['CHITTA_ADANGAL'],
    description: 'VAO verifies ownership against revenue records and uploads Chitta/Adangal.',
  },
  {
    id: 'VAO_RETURN_DISCREPANCY',
    fromStates: ['VAO_PENDING'],
    toState: 'REVENUE_RETURNED',
    allowedRoles: ['VAO'],
    requiredFields: ['reason'],
    description: 'VAO raises boundary/title discrepancy.',
  },
  {
    id: 'TAHSILDAR_APPROVE',
    fromStates: ['TAHSILDAR_PENDING'],
    toState: 'REVENUE_VERIFIED',
    allowedRoles: ['TAHSILDAR'],
    requiredDocs: ['FMB_BOUNDARY'],
    description: 'Tahsildar verifies FMB & demarcation, setting REVENUE_VERIFIED and locking revenue docs.',
  },
  {
    id: 'TAHSILDAR_RETURN',
    fromStates: ['TAHSILDAR_PENDING'],
    toState: 'REVENUE_RETURNED',
    allowedRoles: ['TAHSILDAR'],
    requiredFields: ['reason'],
    description: 'Tahsildar returns revenue file to VAO with reason.',
  },
  {
    id: 'TAHSILDAR_REJECT',
    fromStates: ['TAHSILDAR_PENDING'],
    toState: 'REVENUE_REJECTED',
    allowedRoles: ['TAHSILDAR'],
    requiredFields: ['reason'],
    description: 'Tahsildar rejects on title grounds with written reason.',
  },
];

export function findTransitionRule(fromState, toState) {
  return TRANSITION_TABLE.find(
    (t) => t.fromStates.includes(fromState) && t.toState === toState
  );
}

export function assertWorkflowTransition({ app, toState, actorRole }) {
  if (actorRole === 'ADMIN') {
    const err = new Error('ADMIN cannot approve, alter, or advance permit files.');
    err.statusCode = 403;
    err.code = 'ADMIN_CANNOT_ACT_ON_FILE';
    throw err;
  }

  const targetRules = TRANSITION_TABLE.filter((t) => t.toState === toState);
  if (
    targetRules.length > 0 &&
    !targetRules.some((r) => r.allowedRoles.includes(actorRole))
  ) {
    const err = new Error(
      `Role ${actorRole} is never authorized to transition a file to ${toState}.`
    );
    err.statusCode = 403;
    err.code = 'ROLE_FORBIDDEN_FOR_STAGE';
    throw err;
  }

  const rule = findTransitionRule(app.state, toState);
  if (!rule) {
    const err = new Error(`Invalid state transition: ${app.state} -> ${toState} is not permitted.`);
    err.statusCode = 400;
    err.code = 'INVALID_STATE_TRANSITION';
    throw err;
  }

  if (!rule.allowedRoles.includes(actorRole)) {
    const err = new Error(
      `Role ${actorRole} is not allowed to execute ${rule.id} (${app.state} -> ${toState}).`
    );
    err.statusCode = 403;
    err.code = 'ROLE_FORBIDDEN_FOR_STAGE';
    throw err;
  }

  if (rule.routeFilter && !rule.routeFilter(app)) {
    const err = new Error(
      `Transition ${rule.id} is invalid for route ${app.routeType} (${app.effectiveRoute}).`
    );
    err.statusCode = 400;
    err.code = 'INVALID_ROUTE_TRANSITION';
    throw err;
  }

  if (rule.roleGuard && !rule.roleGuard(actorRole, app)) {
    const expected = app.effectiveRoute === 'ROUTE_B' ? 'DISTRICT_COLLECTOR' : 'DFO';
    const err = new Error(
      `Only ${expected} can sanction/reject files on ${app.effectiveRoute} (received ${actorRole}).`
    );
    err.statusCode = 403;
    err.code = 'SANCTION_AUTHORITY_MISMATCH';
    throw err;
  }

  return rule;
}

export function assertRevenueTransition({ currentRevenueState, toState, actorRole }) {
  if (actorRole === 'ADMIN') {
    const err = new Error('ADMIN cannot alter revenue verification status.');
    err.statusCode = 403;
    err.code = 'ADMIN_CANNOT_ACT_ON_FILE';
    throw err;
  }

  const rule = REVENUE_TRANSITION_TABLE.find(
    (r) => r.fromStates.includes(currentRevenueState) && r.toState === toState
  );
  if (!rule) {
    const err = new Error(
      `Invalid revenue state transition: ${currentRevenueState} -> ${toState}.`
    );
    err.statusCode = 400;
    err.code = 'INVALID_REVENUE_TRANSITION';
    throw err;
  }

  if (!rule.allowedRoles.includes(actorRole)) {
    const err = new Error(
      `Role ${actorRole} cannot execute revenue action ${rule.id}.`
    );
    err.statusCode = 403;
    err.code = 'ROLE_FORBIDDEN_FOR_STAGE';
    throw err;
  }

  return rule;
}
