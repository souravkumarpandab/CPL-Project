const TOKEN_KEY = 'cpl_s8_admin_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(url, options = {}) {
  const token = getStoredToken();
  const headers = {
    ...(options.headers || {}),
  };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
}

export const api = {
  getState: () => request('/api/state'),
  login: (passcode) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),
  verifyAuth: () => request('/api/auth/verify', { method: 'POST' }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),

  startAuction: () => request('/api/auction/start', { method: 'POST' }),
  pauseAuction: () => request('/api/auction/pause', { method: 'POST' }),
  resumeAuction: () => request('/api/auction/resume', { method: 'POST' }),
  selectCategory: (category, roundMode = 'MAIN') =>
    request('/api/auction/category', {
      method: 'POST',
      body: JSON.stringify({ category, roundMode }),
    }),
  drawSix: () => request('/api/auction/draw-six', { method: 'POST' }),
  selectPlayer: (playerId) =>
    request('/api/auction/select-player', {
      method: 'POST',
      body: JSON.stringify({ playerId }),
    }),
  startBidding: () => request('/api/auction/start-bidding', { method: 'POST' }),
  placeBid: (teamId) =>
    request('/api/auction/bid', {
      method: 'POST',
      body: JSON.stringify({ teamId }),
    }),
  incrementBid: () => request('/api/auction/increment-bid', { method: 'POST' }),
  markSold: () => request('/api/auction/sold', { method: 'POST' }),
  markUnsold: () => request('/api/auction/unsold', { method: 'POST' }),
  nextPlayer: () => request('/api/auction/next-player', { method: 'POST' }),
  skipPlayer: () => request('/api/auction/skip-player', { method: 'POST' }),
  clearOutcome: () => request('/api/auction/clear-outcome', { method: 'POST' }),
  undo: () => request('/api/auction/undo', { method: 'POST' }),
  resetAuction: (clearPlayers = false) =>
    request('/api/auction/reset', {
      method: 'POST',
      body: JSON.stringify({ clearPlayers }),
    }),

  updateTeam: (id, payload) =>
    request(`/api/teams/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  uploadTeamLogo: (id, file) => {
    const fd = new FormData();
    fd.append('logo', file);
    return request(`/api/teams/${id}/logo`, { method: 'POST', body: fd });
  },

  uploadExcel: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request('/api/excel/upload', { method: 'POST', body: fd });
  },
  refreshExcel: () => request('/api/excel/refresh', { method: 'POST' }),
  cacheAllPhotos: () => request('/api/players/cache-photos', { method: 'POST' }),
  detectFaces: () => request('/api/players/detect-faces', { method: 'POST' }),
  uploadPlayerPhoto: (playerId, file) => {
    const fd = new FormData();
    fd.append('photo', file);
    return request(`/api/players/${playerId}/photo`, { method: 'POST', body: fd });
  },
  updatePlayerPhotoFit: (playerId, payload) =>
    request(`/api/players/${playerId}/photo-fit`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  uploadPlayerPhotosBatch: (files) => {
    const fd = new FormData();
    for (const f of files) {
      fd.append('photos', f);
    }
    return request('/api/players/upload-photos-batch', { method: 'POST', body: fd });
  },
  loadDemo: () => request('/api/demo/load', { method: 'POST' }),
  updateSettings: (payload) =>
    request('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};
