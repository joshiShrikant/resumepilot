// Syncs the user's ResumePilot session token directly from localhost UI to extension storage
window.addEventListener('message', (event) => {
  if (event.source !== window || !event.data || event.data.type !== 'RESUMEPILOT_EXTENSION_SYNC') {
    return;
  }
  const { apiBase, accessToken, userEmail } = event.data;
  if (!accessToken) return;
  chrome.storage.local.set({
    rpApiBase: apiBase || window.location.origin,
    rpAccessToken: accessToken,
    rpUserEmail: userEmail || ''
  }, () => {
    window.postMessage({ type: 'RESUMEPILOT_EXTENSION_SYNC_ACK', ok: true }, '*');
  });
});

// Auto-sync silently if user opens ResumePilot localhost while already logged in
(() => {
  try {
    const token = localStorage.getItem('resumepilot_access_token')
      || sessionStorage.getItem('resumepilot_access_token')
      || localStorage.getItem('rp_access_token');
    if (token && window.location.pathname.includes('/auto-apply')) {
      chrome.storage.local.set({
        rpApiBase: window.location.origin,
        rpAccessToken: token
      });
    }
  } catch {
    // Ignore storage errors on restricted tabs
  }
})();
