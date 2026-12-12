const API_BASE = '/api';

export function getStoredToken() {
  return typeof localStorage !== 'undefined' ? localStorage.getItem('arbor_kk_token') || '' : '';
}

export function setStoredToken(token) {
  if (typeof localStorage === 'undefined') return;
  if (token) localStorage.setItem('arbor_kk_token', token);
  else localStorage.removeItem('arbor_kk_token');
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok || payload?.success === false) {
    const msg = payload?.error?.message || `Request failed (${res.status})`;
    const err = new Error(msg);
    err.code = payload?.error?.code;
    err.status = res.status;
    throw err;
  }

  return payload?.data ?? payload;
}

export function withMediaToken(url) {
  if (!url) return '';
  const token = getStoredToken();
  if (!token) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}token=${encodeURIComponent(token)}`;
}

export function formatIst(dateInput) {
  if (!dateInput) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
    hour12: true,
  }).format(new Date(dateInput));
}

export const api = {
  getDemoAccounts: () => request('/auth/demo-accounts'),
  login: (email, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: () => request('/auth/me'),

  getSummary: () => request('/dashboard/summary'),
  getAlerts: (params = {}) => {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined));
    const qs = new URLSearchParams(clean).toString();
    return request(`/alerts${qs ? `?${qs}` : ''}`);
  },
  getAlertDetail: (alertId) => request(`/alerts/${alertId}`),
  acknowledgeAlert: (alertId, notes) =>
    request(`/alerts/${alertId}/acknowledge`, { method: 'POST', body: JSON.stringify({ notes }) }),
  dispatchAlert: (alertId, notes) =>
    request(`/alerts/${alertId}/dispatch`, { method: 'POST', body: JSON.stringify({ notes }) }),
  resolveAlert: (alertId, body) =>
    request(`/alerts/${alertId}/resolve`, { method: 'POST', body: JSON.stringify(body) }),
  exportAlertsCsvUrl: (params = {}) => {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined));
    const qs = new URLSearchParams({ ...clean, token: getStoredToken() }).toString();
    return `${API_BASE}/alerts/export.csv?${qs}`;
  },

  getSettings: () => request('/alerts/settings'),
  updateSettings: (patch) =>
    request('/alerts/settings', { method: 'PUT', body: JSON.stringify(patch) }),

  getDevices: () => request('/devices/registry'),
  registerDevice: (body) =>
    request('/devices/registry', { method: 'POST', body: JSON.stringify(body) }),
  updateDeviceConsent: (deviceId, consentGiven) =>
    request(`/devices/${deviceId}/consent`, {
      method: 'PATCH',
      body: JSON.stringify({ consentGiven }),
    }),

  // KKH-42 Permit Workflow Endpoints
  getWorkflowMeta: () => request('/applications/meta/villages'),
  getApplications: (params = {}) => {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined));
    const qs = new URLSearchParams(clean).toString();
    return request(`/applications${qs ? `?${qs}` : ''}`);
  },
  getApplication: (id) => request(`/applications/${id}`),
  createApplication: (body) =>
    request('/applications', { method: 'POST', body: JSON.stringify(body) }),
  updateApplicationTrees: (id, body) =>
    request(`/applications/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  requestConsent: (id, body) =>
    request(`/applications/${id}/request-consent`, { method: 'POST', body: JSON.stringify(body) }),
  submitConsent: (id, body) =>
    request(`/applications/${id}/consent`, { method: 'POST', body: JSON.stringify(body) }),
  submitNoc: (id, body) =>
    request(`/applications/${id}/noc`, { method: 'POST', body: JSON.stringify(body) }),
  submitApplication: (id) =>
    request(`/applications/${id}/submit`, { method: 'POST', body: JSON.stringify({}) }),
  submitRouteDNotice: (id, body) =>
    request(`/applications/${id}/route-d/notice-response`, { method: 'POST', body: JSON.stringify(body) }),
  vaoAction: (id, body) =>
    request(`/applications/${id}/revenue/vao`, { method: 'POST', body: JSON.stringify(body) }),
  tahsildarAction: (id, body) =>
    request(`/applications/${id}/revenue/tahsildar`, { method: 'POST', body: JSON.stringify(body) }),
  raiseQuery: (id, body) =>
    request(`/applications/${id}/queries`, { method: 'POST', body: JSON.stringify(body) }),
  replyQuery: (id, queryId, body) =>
    request(`/applications/${id}/queries/${queryId}/reply`, { method: 'POST', body: JSON.stringify(body) }),
  assignFro: (id, body) =>
    request(`/applications/${id}/assign-fro`, { method: 'POST', body: JSON.stringify(body) }),
  scheduleInspection: (id, body) =>
    request(`/applications/${id}/inspection/schedule`, { method: 'POST', body: JSON.stringify(body) }),
  recordEnumeration: (id, body) =>
    request(`/applications/${id}/inspection/enumeration`, { method: 'POST', body: JSON.stringify(body) }),
  signMahazar: (id, body) =>
    request(`/applications/${id}/inspection/mahazar`, { method: 'POST', body: JSON.stringify(body) }),
  completeInspection: (id, body) =>
    request(`/applications/${id}/inspection/complete`, { method: 'POST', body: JSON.stringify(body) }),
  scheduleAgenda: (id, body) =>
    request(`/applications/${id}/committee/agenda`, { method: 'POST', body: JSON.stringify(body) }),
  addCommitteeRemark: (id, body) =>
    request(`/applications/${id}/committee/remark`, { method: 'POST', body: JSON.stringify(body) }),
  recordResolution: (id, body) =>
    request(`/applications/${id}/committee/resolution`, { method: 'POST', body: JSON.stringify(body) }),
  sanctionApplication: (id, body) =>
    request(`/applications/${id}/sanction`, { method: 'POST', body: JSON.stringify(body) }),
  recordFelling: (id, body) =>
    request(`/applications/${id}/felling`, { method: 'POST', body: JSON.stringify(body) }),
  postFellingVerify: (id, body) =>
    request(`/applications/${id}/post-felling-verify`, { method: 'POST', body: JSON.stringify(body) }),
  issueTransitPermit: (id, body) =>
    request(`/applications/${id}/transit-permit`, { method: 'POST', body: JSON.stringify(body) }),
  handoverSandalwood: (id, body) =>
    request(`/applications/${id}/sandalwood-handover`, { method: 'POST', body: JSON.stringify(body) }),
  submitReplanting: (id, body) =>
    request(`/applications/${id}/replanting/submit`, { method: 'POST', body: JSON.stringify(body) }),
  verifyReplanting: (id, body) =>
    request(`/applications/${id}/replanting/verify`, { method: 'POST', body: JSON.stringify(body) }),
  addOversightComment: (id, body) =>
    request(`/applications/${id}/oversight-comment`, { method: 'POST', body: JSON.stringify(body) }),
  uploadCorrectionDoc: (id, body) =>
    request(`/applications/${id}/documents`, { method: 'POST', body: JSON.stringify(body) }),

  // Admin & Public Verification
  getAdminOverview: () => request('/admin/overview'),
  createAdminUser: (body) =>
    request('/admin/users', { method: 'POST', body: JSON.stringify(body) }),
  updateAdminUser: (userId, body) =>
    request(`/admin/users/${userId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  updateVillage: (villageId, body) =>
    request(`/admin/villages/${villageId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  updateAdminSettings: (body) =>
    request('/admin/settings', { method: 'PUT', body: JSON.stringify(body) }),
  verifyPublicOrder: (orderNumber) => request(`/verify/${encodeURIComponent(orderNumber)}`),

  uploadImage: (file, folder = 'general') => {
    const form = new FormData();
    form.append('folder', folder);
    form.append('file', file);
    return request('/media/upload', { method: 'POST', body: form });
  },

  getAudit: (limit = 100) => request(`/audit?limit=${limit}`),
  verifyAuditChain: () => request('/audit/verify'),
  getNotifications: () => request('/notifications'),
};
