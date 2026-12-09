(() => {
  if (window.__rpCoPilotLoaded) {
    return;
  }
  window.__rpCoPilotLoaded = true;

  function setNativeValue(element, value) {
    if (value === null || value === undefined) return false;
    const str = String(value);
    if (!str) return false;
    const proto = element.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) {
      setter.call(element, str);
    } else {
      element.value = str;
    }
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    element.dispatchEvent(new Event('blur', { bubbles: true }));
    return true;
  }

  function isVisible(el) {
    if (!el || el.disabled || el.type === 'hidden') return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && (el.offsetWidth > 0 || el.offsetHeight > 0 || el.type === 'file');
  }

  function getFieldLabel(el) {
    const parts = [];
    if (el.id) {
      const explicitLabel = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (explicitLabel) parts.push(explicitLabel.innerText);
    }
    const parentLabel = el.closest('label');
    if (parentLabel) parts.push(parentLabel.innerText);

    const ariaLabel = el.getAttribute('aria-label');
    if (ariaLabel) parts.push(ariaLabel);

    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      labelledBy.split(/\s+/).forEach((id) => {
        const ref = document.getElementById(id);
        if (ref) parts.push(ref.innerText);
      });
    }

    // Look at surrounding ATS question container (Greenhouse, Lever, Ashby, Workday)
    const wrapper = el.closest('.field, .application-question, [data-automation-id], [class*="field"], [class*="question"], .form-group, li, div');
    if (wrapper) {
      const heading = wrapper.querySelector('label, .label, legend, [data-automation-id="formFieldLabel"], h3, h4, span');
      if (heading && heading !== el && !heading.contains(el)) {
        parts.push(heading.innerText);
      }
    }

    if (el.placeholder) parts.push(el.placeholder);
    if (el.name) parts.push(el.name);
    if (el.id) parts.push(el.id);

    return parts
      .map((p) => (p || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join(' | ');
  }

  function detectCaptchaOrGate() {
    const iframes = Array.from(document.querySelectorAll('iframe'));
    const hasCaptchaIframe = iframes.some((f) => {
      const src = (f.src || '').toLowerCase();
      return src.includes('recaptcha') || src.includes('hcaptcha') || src.includes('turnstile') || src.includes('challenges.cloudflare.com');
    });
    const hasWidget = !!document.querySelector('.g-recaptcha, .cf-turnstile, .h-captcha, [data-sitekey]');
    const hasEmailVerification = /verification code|verify your email|enter security code/i.test(document.body.innerText || '');
    return { hasCaptcha: hasCaptchaIframe || hasWidget, hasEmailVerification };
  }

  function markHighlight(el, ok) {
    el.style.outline = ok ? '2px solid #16a34a' : '2px solid #d97706';
    el.style.outlineOffset = '1px';
  }

  function matchSelectOption(selectEl, desiredValue) {
    if (!desiredValue) return false;
    const target = String(desiredValue).toLowerCase().trim();
    const options = Array.from(selectEl.options || []);
    let best = options.find((o) => o.text.toLowerCase().trim() === target || o.value.toLowerCase().trim() === target);
    if (!best) {
      best = options.find((o) => o.text.toLowerCase().includes(target) || target.includes(o.text.toLowerCase().trim()));
    }
    if (!best && (target === 'true' || target === 'yes' || target.startsWith('yes'))) {
      best = options.find((o) => /^yes\b/i.test(o.text.trim()) || o.value.toLowerCase() === 'yes' || o.value.toLowerCase() === 'true');
    }
    if (!best && (target === 'false' || target === 'no' || target.startsWith('no'))) {
      best = options.find((o) => /^no\b/i.test(o.text.trim()) || o.value.toLowerCase() === 'no' || o.value.toLowerCase() === 'false');
    }
    if (best && !best.disabled && best.value !== '') {
      selectEl.value = best.value;
      selectEl.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    return false;
  }

  function resolveCandidateValue(labelLower, candidate, customAnswersMap) {
    if (!candidate) return null;

    if (labelLower.includes('first name') || labelLower.includes('given name') || labelLower.includes('first_name')) {
      return candidate.firstName;
    }
    if (labelLower.includes('last name') || labelLower.includes('family name') || labelLower.includes('surname') || labelLower.includes('last_name')) {
      return candidate.lastName;
    }
    if ((labelLower.includes('full name') || labelLower === 'name') && !labelLower.includes('company')) {
      return candidate.fullName;
    }
    if (labelLower.includes('email')) {
      return candidate.email;
    }
    if (labelLower.includes('phone') || labelLower.includes('mobile') || labelLower.includes('telephone')) {
      return candidate.phone;
    }
    if (labelLower.includes('linkedin')) {
      return candidate.linkedinUrl;
    }
    if (labelLower.includes('github') || labelLower.includes('git')) {
      return candidate.githubUrl;
    }
    if (labelLower.includes('portfolio') || labelLower.includes('website') || labelLower.includes('personal url') || labelLower.includes('other website')) {
      return candidate.portfolioUrl || candidate.githubUrl || candidate.linkedinUrl;
    }
    if (labelLower.includes('current company') || labelLower.includes('current employer') || labelLower.includes('org')) {
      return candidate.currentCompany;
    }
    if (labelLower.includes('current title') || labelLower.includes('job title') || labelLower.includes('headline')) {
      return candidate.currentTitle || candidate.headline;
    }
    if (labelLower.includes('city') && !labelLower.includes('citizenship')) {
      return candidate.city || candidate.location;
    }
    if (labelLower.includes('country')) {
      return candidate.country;
    }
    if (labelLower.includes('location') || labelLower.includes('address')) {
      return candidate.location;
    }
    if (labelLower.includes('sponsor') || labelLower.includes('visa')) {
      return candidate.requiresSponsorship ? 'Yes' : 'No';
    }
    if (labelLower.includes('authorized') || labelLower.includes('authorised') || labelLower.includes('right to work') || labelLower.includes('eligible to work')) {
      return candidate.workAuthorization || 'Yes';
    }
    if (labelLower.includes('notice period') || labelLower.includes('earliest start') || labelLower.includes('availability')) {
      return candidate.noticePeriod;
    }
    if (labelLower.includes('salary') || labelLower.includes('compensation') || labelLower.includes('desired pay')) {
      return candidate.salaryExpectation;
    }
    if (labelLower.includes('relocate') || labelLower.includes('relocation')) {
      return candidate.willingToRelocate ? 'Yes' : 'No';
    }
    if (labelLower.includes('years of experience') || labelLower.includes('how many years')) {
      return candidate.yearsExperience;
    }
    if (labelLower.includes('cover letter') || labelLower.includes('additional information') || labelLower.includes('note to hiring')) {
      return candidate.defaultCoverNote || candidate.summary;
    }

    // Check custom saved answers dictionary
    if (customAnswersMap) {
      for (const [q, a] of Object.entries(customAnswersMap)) {
        const qNorm = q.toLowerCase().replace(/\s+/g, ' ').trim();
        if (qNorm && (labelLower.includes(qNorm) || qNorm.includes(labelLower.split(' | ')[0]))) {
          return a;
        }
      }
    }
    return null;
  }

  async function attachFileToInput(fileInput, docEndpoint, fallbackFilename) {
    if (!docEndpoint) return false;
    const response = await new Promise((resolve) => {
      chrome.runtime.sendMessage(
        { type: 'FETCH_DOCUMENT_PDF', endpoint: docEndpoint, fallbackFilename },
        resolve
      );
    });
    if (!response || !response.ok || !response.base64) {
      return false;
    }
    const binary = atob(response.base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const file = new File([bytes], response.filename || fallbackFilename, { type: response.mimeType || 'application/pdf' });
    const dt = new DataTransfer();
    dt.items.add(file);
    fileInput.files = dt.files;
    fileInput.dispatchEvent(new Event('input', { bubbles: true }));
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    markHighlight(fileInput, true);
    return true;
  }

  function renderOverlayPill(summary) {
    const existing = document.getElementById('rp-copilot-overlay');
    if (existing) existing.remove();

    const pill = document.createElement('div');
    pill.id = 'rp-copilot-overlay';
    pill.style.cssText = [
      'position:fixed',
      'right:18px',
      'bottom:18px',
      'z-index:2147483647',
      'background:#0f172a',
      'color:#ffffff',
      'padding:12px 14px',
      'border-radius:12px',
      'box-shadow:0 10px 28px rgba(0,0,0,0.35)',
      'font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif',
      'font-size:13px',
      'max-width:340px',
      'line-height:1.4',
      'border:1px solid #334155'
    ].join(';');

    const warnings = [];
    if (summary.hasCaptcha) warnings.push('CAPTCHA detected — solve manually');
    if (summary.hasEmailVerification) warnings.push('Verification code check on page');
    const warnHtml = warnings.length
      ? `<div style="margin-top:6px;padding:6px 8px;background:#78350f;color:#fef3c7;border-radius:6px;font-size:12px;">⚠ ${warnings.join(' & ')}</div>`
      : '';

    pill.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
        <strong style="color:#38bdf8;">ResumePilot Co-Pilot</strong>
        <button id="rp-pill-close" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:15px;">✕</button>
      </div>
      <div>Filled <strong>${summary.filled}</strong> / ${summary.detected} fields${summary.resumeAttached ? ' • Resume PDF attached ✓' : ''}${summary.coverAttached ? ' • Cover PDF attached ✓' : ''}</div>
      <div style="color:#94a3b8;font-size:11.5px;margin-top:3px;">Review all fields carefully, then click Submit yourself.</div>
      ${warnHtml}
      <div style="display:flex;gap:8px;margin-top:9px;">
        <button id="rp-pill-applied" style="flex:1;padding:6px 8px;border:none;border-radius:6px;background:#16a34a;color:#fff;font-weight:600;cursor:pointer;font-size:12px;">Mark Applied ✓</button>
        <button id="rp-pill-manual" style="padding:6px 8px;border:none;border-radius:6px;background:#d97706;color:#fff;font-weight:600;cursor:pointer;font-size:12px;">Needs Action</button>
      </div>
    `;
    document.body.appendChild(pill);

    pill.querySelector('#rp-pill-close').onclick = () => pill.remove();
    pill.querySelector('#rp-pill-applied').onclick = () => {
      chrome.runtime.sendMessage({
        type: 'UPDATE_STATUS',
        applicationId: summary.applicationId,
        payload: {
          status: 'APPLIED',
          fieldsDetectedCount: summary.detected,
          fieldsFilledCount: summary.filled
        }
      }, () => {
        pill.querySelector('#rp-pill-applied').textContent = 'Saved as Applied ✓';
      });
    };
    pill.querySelector('#rp-pill-manual').onclick = () => {
      chrome.runtime.sendMessage({
        type: 'UPDATE_STATUS',
        applicationId: summary.applicationId,
        payload: {
          status: 'NEEDS_MANUAL_ACTION',
          fieldsDetectedCount: summary.detected,
          fieldsFilledCount: summary.filled
        }
      }, () => {
        pill.querySelector('#rp-pill-manual').textContent = 'Flagged';
      });
    };
  }

  window.__rpCaptureCurrentPage = () => {
    const title = (document.querySelector('h1')?.innerText || document.title || '').trim();
    const companyMeta = document.querySelector('meta[property="og:site_name"]')?.getAttribute('content') || '';
    const ldScripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
    let ldCompany = '';
    let ldLocation = '';
    for (const s of ldScripts) {
      try {
        const parsed = JSON.parse(s.textContent || '{}');
        const node = Array.isArray(parsed) ? parsed.find((x) => x['@type'] === 'JobPosting') : parsed;
        if (node && node['@type'] === 'JobPosting') {
          ldCompany = node.hiringOrganization?.name || '';
          ldLocation = node.jobLocation?.address?.addressLocality || '';
        }
      } catch {
        // Ignore invalid JSON-LD
      }
    }

    const jdContainers = [
      '.jobs-description__content',
      '#content',
      '.posting-page',
      '[data-automation-id="jobPostingDescription"]',
      'main',
      'article'
    ];
    let descriptionText = '';
    for (const sel of jdContainers) {
      const el = document.querySelector(sel);
      if (el && el.innerText && el.innerText.trim().length > 150) {
        descriptionText = el.innerText.trim();
        break;
      }
    }
    if (!descriptionText) {
      descriptionText = (document.body.innerText || '').trim().slice(0, 15000);
    }

    const applyAnchor = Array.from(document.querySelectorAll('a[href]')).find((a) => {
      const txt = (a.innerText || '').toLowerCase();
      const href = (a.href || '').toLowerCase();
      return txt.includes('apply') || href.includes('greenhouse.io') || href.includes('lever.co') || href.includes('ashbyhq.com') || href.includes('myworkdayjobs.com');
    });

    return {
      url: window.location.href,
      applyUrl: applyAnchor ? applyAnchor.href : window.location.href,
      companyName: ldCompany || companyMeta || window.location.hostname.replace(/^www\./, '').split('.')[0],
      jobTitle: title.split(/[|\-–]/)[0].trim() || 'Software Role',
      jobLocation: ldLocation,
      descriptionText
    };
  };

  window.__rpRunAutoFill = async (packet) => {
    const fillPayload = packet.fillPayload || {};
    const candidate = fillPayload.candidate || {};
    const docs = fillPayload.documents || {};
    const customMap = Object.assign({}, fillPayload.customAnswersMap || {});
    if (Array.isArray(packet.screeningQa)) {
      packet.screeningQa.forEach((qa) => {
        if (qa.question && qa.answer) customMap[qa.question] = qa.answer;
      });
    }

    const inputs = Array.from(document.querySelectorAll('input, textarea, select')).filter(isVisible);
    let detected = 0;
    let filled = 0;
    let resumeAttached = false;
    let coverAttached = false;
    const unmatchedQuestions = [];

    for (const el of inputs) {
      const type = (el.type || '').toLowerCase();
      if (type === 'submit' || type === 'button' || type === 'password' || type === 'search') {
        continue;
      }
      detected++;
      const label = getFieldLabel(el);
      const labelLower = label.toLowerCase();

      if (type === 'file') {
        const isCover = labelLower.includes('cover letter') || labelLower.includes('cover_letter');
        if (isCover && docs.coverLetterPdfPath) {
          const ok = await attachFileToInput(el, docs.coverLetterPdfPath, docs.coverLetterFilename || 'cover_letter.pdf');
          if (ok) {
            filled++;
            coverAttached = true;
          }
        } else if (docs.resumePdfPath) {
          const ok = await attachFileToInput(el, docs.resumePdfPath, docs.resumeFilename || 'resume.pdf');
          if (ok) {
            filled++;
            resumeAttached = true;
          }
        }
        continue;
      }

      if (type === 'checkbox' || type === 'radio') {
        continue;
      }

      if (el.value && el.value.trim().length > 0) {
        filled++;
        continue;
      }

      const val = resolveCandidateValue(labelLower, candidate, customMap);
      if (el.tagName === 'SELECT') {
        if (val && matchSelectOption(el, val)) {
          markHighlight(el, true);
          filled++;
        } else {
          markHighlight(el, false);
        }
      } else if (val) {
        if (setNativeValue(el, val)) {
          markHighlight(el, true);
          filled++;
        }
      } else if ((el.tagName === 'TEXTAREA' || type === 'text') && label.length >= 6) {
        unmatchedQuestions.push({ el, label });
      }
    }

    // Request drafted answers from ResumePilot for remaining unanswered form questions
    if (unmatchedQuestions.length > 0 && unmatchedQuestions.length <= 15) {
      const qLabels = unmatchedQuestions.map((u) => u.label.split(' | ')[0]).filter(Boolean);
      if (qLabels.length > 0) {
        const aiRes = await new Promise((resolve) => {
          chrome.runtime.sendMessage(
            { type: 'ANSWER_QUESTIONS', applicationId: packet.id, questions: qLabels },
            resolve
          );
        });
        if (aiRes && aiRes.ok && aiRes.data && Array.isArray(aiRes.data.screeningQa)) {
          for (const item of unmatchedQuestions) {
            const primary = item.label.split(' | ')[0].toLowerCase().trim();
            const match = aiRes.data.screeningQa.find((qa) =>
              qa.question && (qa.question.toLowerCase().trim() === primary || primary.includes(qa.question.toLowerCase().trim()))
            );
            if (match && match.answer && !match.answer.startsWith('[Verify manually')) {
              if (setNativeValue(item.el, match.answer)) {
                markHighlight(item.el, true);
                filled++;
              }
            } else {
              markHighlight(item.el, false);
            }
          }
        }
      }
    }

    const gates = detectCaptchaOrGate();
    await new Promise((resolve) => {
      chrome.runtime.sendMessage({
        type: 'UPDATE_STATUS',
        applicationId: packet.id,
        payload: {
          status: (gates.hasCaptcha || gates.hasEmailVerification) ? 'NEEDS_MANUAL_ACTION' : 'IN_BROWSER_REVIEW',
          fieldsDetectedCount: detected,
          fieldsFilledCount: filled
        }
      }, resolve);
    });

    const summary = {
      applicationId: packet.id,
      detected,
      filled,
      resumeAttached,
      coverAttached,
      hasCaptcha: gates.hasCaptcha,
      hasEmailVerification: gates.hasEmailVerification
    };
    renderOverlayPill(summary);
    return summary;
  };
})();
