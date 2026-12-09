const DEFAULT_API_BASE = 'http://localhost:4202';

async function getConfig() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['rpApiBase', 'rpAccessToken', 'rpUserEmail'], (res) => {
      resolve({
        apiBase: (res.rpApiBase || DEFAULT_API_BASE).replace(/\/+$/, ''),
        accessToken: res.rpAccessToken || '',
        userEmail: res.rpUserEmail || ''
      });
    });
  });
}

async function apiFetch(path, options = {}) {
  const cfg = await getConfig();
  if (!cfg.accessToken) {
    throw new Error('Not signed in to ResumePilot. Open ResumePilot Auto-Apply page and click "Sync Extension", or paste your token below.');
  }
  const url = `${cfg.apiBase}${path}`;
  const headers = Object.assign(
    {
      Authorization: `Bearer ${cfg.accessToken}`
    },
    options.headers || {}
  );
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const json = await res.json();
      msg = json.message || msg;
    } catch {
      // Ignore parse failures
    }
    throw new Error(msg);
  }
  return res;
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    switch (msg.type) {
      case 'LIST_APPLICATIONS': {
        const res = await apiFetch('/api/v1/auto-apply?size=15');
        const payload = await res.json();
        return { ok: true, data: payload.data };
      }
      case 'MATCH_FOR_URL': {
        const res = await apiFetch(`/api/v1/auto-apply/match?url=${encodeURIComponent(msg.url || '')}`);
        const payload = await res.json();
        return { ok: true, data: payload.data };
      }
      case 'CAPTURE_TAB_JOB': {
        const res = await apiFetch('/api/v1/auto-apply/capture-tab', {
          method: 'POST',
          body: JSON.stringify(msg.payload)
        });
        const payload = await res.json();
        return { ok: true, data: payload.data };
      }
      case 'ANSWER_QUESTIONS': {
        const res = await apiFetch(`/api/v1/auto-apply/${msg.applicationId}/answer-questions`, {
          method: 'POST',
          body: JSON.stringify({ questions: msg.questions || [] })
        });
        const payload = await res.json();
        return { ok: true, data: payload.data };
      }
      case 'UPDATE_STATUS': {
        const res = await apiFetch(`/api/v1/auto-apply/${msg.applicationId}/status`, {
          method: 'PATCH',
          body: JSON.stringify(msg.payload)
        });
        const payload = await res.json();
        return { ok: true, data: payload.data };
      }
      case 'FETCH_DOCUMENT_PDF': {
        const res = await apiFetch(msg.endpoint, { method: 'POST' });
        const buffer = await res.arrayBuffer();
        const disposition = res.headers.get('content-disposition') || '';
        const match = disposition.match(/filename\*?=(?:UTF-8''|")?([^";\r\n]+)/i);
        const filename = match ? decodeURIComponent(match[1].replace(/"/g, '').trim()) : (msg.fallbackFilename || 'resume.pdf');
        return {
          ok: true,
          base64: arrayBufferToBase64(buffer),
          filename,
          mimeType: res.headers.get('content-type') || 'application/pdf'
        };
      }
      default:
        return { ok: false, error: `Unknown message type: ${msg.type}` };
    }
  })()
    .then(sendResponse)
    .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
  return true;
});
