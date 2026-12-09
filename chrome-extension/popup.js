const connStatus = document.getElementById('conn-status');
const appSelect = document.getElementById('app-select');
const btnCapture = document.getElementById('btn-capture');
const btnAutofill = document.getElementById('btn-autofill');
const btnMarkApplied = document.getElementById('btn-mark-applied');
const btnOpenUi = document.getElementById('btn-open-ui');
const statusBanner = document.getElementById('status-banner');
const apiBaseInput = document.getElementById('api-base-input');
const tokenInput = document.getElementById('token-input');
const btnSaveConfig = document.getElementById('btn-save-config');

let applications = [];

function showBanner(msg, isError = false) {
  statusBanner.textContent = msg;
  statusBanner.classList.remove('hidden', 'error');
  if (isError) statusBanner.classList.add('error');
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function ensureContentScript(tabId) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['copilot-content.js']
  });
}

async function loadState() {
  chrome.storage.local.get(['rpApiBase', 'rpAccessToken'], async (cfg) => {
    const apiBase = cfg.rpApiBase || 'http://localhost:4202';
    apiBaseInput.value = apiBase;
    tokenInput.value = cfg.rpAccessToken || '';

    if (!cfg.rpAccessToken) {
      connStatus.textContent = 'Not synced — open Auto Apply in ResumePilot & click Sync Extension';
      btnAutofill.disabled = true;
      btnMarkApplied.disabled = true;
      return;
    }

    const res = await chrome.runtime.sendMessage({ type: 'LIST_APPLICATIONS' });
    if (!res || !res.ok) {
      connStatus.textContent = 'Connection error';
      showBanner(res?.error || 'Could not reach ResumePilot API', true);
      return;
    }

    applications = res.data?.items || [];
    connStatus.textContent = `Connected (${applications.length} packet${applications.length === 1 ? '' : 's'})`;
    appSelect.innerHTML = '';

    if (applications.length === 0) {
      const opt = document.createElement('option');
      opt.textContent = 'No prepared packets yet — click Capture above';
      appSelect.appendChild(opt);
      btnAutofill.disabled = true;
      btnMarkApplied.disabled = true;
      return;
    }

    const tab = await getActiveTab();
    const matchedRes = tab?.url
      ? await chrome.runtime.sendMessage({ type: 'MATCH_FOR_URL', url: tab.url })
      : null;
    const matchedId = matchedRes?.ok && matchedRes.data ? matchedRes.data.id : null;

    applications.forEach((app) => {
      const opt = document.createElement('option');
      opt.value = String(app.id);
      opt.textContent = `${app.companyName} — ${app.jobTitle} [${app.status}]`;
      if (matchedId && app.id === matchedId) opt.selected = true;
      appSelect.appendChild(opt);
    });

    btnAutofill.disabled = false;
    btnMarkApplied.disabled = false;
  });
}

btnCapture.addEventListener('click', async () => {
  try {
    const tab = await getActiveTab();
    if (!tab?.id) throw new Error('No active browser tab found');
    await ensureContentScript(tab.id);
    const [{ result: captured }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => window.__rpCaptureCurrentPage()
    });
    btnCapture.disabled = true;
    btnCapture.textContent = 'Tailoring & Saving...';
    const res = await chrome.runtime.sendMessage({ type: 'CAPTURE_TAB_JOB', payload: captured });
    if (!res || !res.ok) throw new Error(res?.error || 'Capture failed');
    showBanner(`Prepared packet for ${res.data.companyName} (${res.data.jobTitle})!`);
    await loadState();
  } catch (err) {
    showBanner(err?.message || String(err), true);
  } finally {
    btnCapture.disabled = false;
    btnCapture.textContent = 'Capture Job from Current Tab';
  }
});

btnAutofill.addEventListener('click', async () => {
  try {
    const selectedId = Number(appSelect.value);
    const packet = applications.find((a) => a.id === selectedId);
    if (!packet) throw new Error('Select a prepared application packet first');

    const tab = await getActiveTab();
    if (!tab?.id) throw new Error('No active browser tab');
    await ensureContentScript(tab.id);
    btnAutofill.disabled = true;
    btnAutofill.textContent = 'Filling Form...';

    const [{ result: summary }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (pkt) => window.__rpRunAutoFill(pkt),
      args: [packet]
    });

    showBanner(
      `Filled ${summary.filled}/${summary.detected} fields`
      + (summary.resumeAttached ? ' + Resume PDF' : '')
      + '. Review carefully & click Submit!'
    );
  } catch (err) {
    showBanner(err?.message || String(err), true);
  } finally {
    btnAutofill.disabled = false;
    btnAutofill.textContent = 'Auto-Fill Application & Attach CV';
  }
});

btnMarkApplied.addEventListener('click', async () => {
  const selectedId = Number(appSelect.value);
  if (!selectedId) return;
  const res = await chrome.runtime.sendMessage({
    type: 'UPDATE_STATUS',
    applicationId: selectedId,
    payload: { status: 'APPLIED' }
  });
  if (res?.ok) {
    showBanner('Marked as Applied ✓');
    await loadState();
  } else {
    showBanner(res?.error || 'Failed to update status', true);
  }
});

btnOpenUi.addEventListener('click', () => {
  const base = (apiBaseInput.value || 'http://localhost:4202').replace(/\/+$/, '');
  chrome.tabs.create({ url: `${base}/auto-apply` });
});

btnSaveConfig.addEventListener('click', () => {
  chrome.storage.local.set({
    rpApiBase: (apiBaseInput.value || 'http://localhost:4202').trim(),
    rpAccessToken: (tokenInput.value || '').trim()
  }, async () => {
    showBanner('Saved connection settings');
    await loadState();
  });
});

loadState();
