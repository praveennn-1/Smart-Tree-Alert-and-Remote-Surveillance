const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getReference: () => request('/reference'),
  getApplications: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/applications${qs ? `?${qs}` : ''}`);
  },
  getApplication: (id) => request(`/applications/${id}`),
  createApplication: (payload) =>
    request('/applications', { method: 'POST', body: JSON.stringify(payload) }),
  analyzeAi: (id, photos) =>
    request(`/applications/${id}/analyze-ai`, {
      method: 'POST',
      body: JSON.stringify(photos ? { photos } : {}),
    }),
  updateWorkers: (id, payload) =>
    request(`/applications/${id}/workers`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  updateWorkerDbt: (id, workerId, payload) =>
    request(`/applications/${id}/workers/${workerId}/dbt`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  assignInspector: (id) =>
    request(`/applications/${id}/assign-inspector`, { method: 'POST' }),
  toggleForest: (id, requiresForestClearance, actorRole, actorName) =>
    request(`/applications/${id}/toggle-forest`, {
      method: 'POST',
      body: JSON.stringify({ requiresForestClearance, actorRole, actorName }),
    }),
  advanceWorkflow: (id, payload) =>
    request(`/applications/${id}/advance`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logLoad: (id, payload) =>
    request(`/applications/${id}/load`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyCheckPost: (id, payload) =>
    request(`/applications/${id}/checkpost-verify`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  saveImportExport: (id, payload) =>
    request(`/applications/${id}/import-export`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAudit: () => request('/audit'),
  getAlerts: () => request('/alerts'),
  acknowledgeAlert: (id, actorName) =>
    request(`/alerts/${id}/acknowledge`, {
      method: 'POST',
      body: JSON.stringify({ actorName }),
    }),
  simulateAlert: (applicationId = null) =>
    request('/alerts/simulate', {
      method: 'POST',
      body: JSON.stringify({ applicationId }),
    }),
  resetDemo: () => request('/admin/reset', { method: 'POST' }),
};
