/** Pure helpers for naming downloaded files. */

export function formatPersonNameForFilename(rawName?: string | null): string {
  if (!rawName || !rawName.trim()) {
    return 'Candidate';
  }
  let clean = rawName.trim().replace(/\s+/g, ' ');
  if (clean === clean.toUpperCase()) {
    clean = clean.split(' ').map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : '')).join(' ');
  }
  return clean.replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') || 'Candidate';
}

export function buildDownloadFilename(rawName?: string | null, target?: string | null, format = 'pdf'): string {
  const cleanName = formatPersonNameForFilename(rawName);
  const targetClean = target
    ? target.trim().replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '')
    : '';
  const ext = (format || 'pdf').toLowerCase().replace('.', '');
  return targetClean ? `${cleanName}_${targetClean}.${ext}` : `${cleanName}.${ext}`;
}

export function filenameFromContentDisposition(disposition: string, fallback: string): string {
  if (!disposition) return fallback;

  // RFC 5987 filename*=UTF-8''... header format
  const rfc5987Match = /filename\*=UTF-8''([^;\s]+)/i.exec(disposition);
  if (rfc5987Match?.[1]) {
    try {
      const decoded = decodeURIComponent(rfc5987Match[1].replace(/["']/g, '').trim());
      if (decoded && !decoded.includes('=?') && !decoded.includes('=_')) {
        return sanitizeFilename(decoded);
      }
    } catch {
      // ignore
    }
  }

  // Standard filename="..." header format
  const standardMatch = /filename="?([^";\n]+)"?/i.exec(disposition);
  if (standardMatch?.[1]) {
    let fn = standardMatch[1].replace(/["']/g, '').trim();

    // Decode RFC 2047 Q-encoding if present: =?UTF-8?Q?text?=
    if (fn.startsWith('=?') && fn.includes('?Q?')) {
      const qMatch = /=\?[^?]+\?[Qq]\?([^?]+)\?=/i.exec(fn);
      if (qMatch?.[1]) {
        try {
          fn = decodeURIComponent(qMatch[1].replace(/=([0-9A-Fa-f]{2})/g, '%$1').replace(/_/g, ' '));
        } catch {
          fn = qMatch[1].replace(/=5F/gi, '_').replace(/=20/gi, '_');
        }
      }
    }

    // Strip any mangled MIME wrappers
    fn = fn.replace(/^=_UTF-8_[QB]_/i, '')
           .replace(/^=\?UTF-8\?[QB]\?/i, '')
           .replace(/\?=_?$/i, '')
           .replace(/=5F/gi, '_')
           .replace(/\.pdf[=_]+$/i, '.pdf')
           .replace(/\.docx[=_]+$/i, '.docx')
           .replace(/[=_]+$/, '');

    if (fn && !fn.startsWith('=?') && !fn.startsWith('=_') && fn.includes('.')) {
      return sanitizeFilename(fn);
    }
  }

  return fallback;
}

function sanitizeFilename(fn: string): string {
  return fn.replace(/[^\w.-]/g, '_').replace(/_+/g, '_').replace(/\.pdf[=_]+$/i, '.pdf').replace(/\.docx[=_]+$/i, '.docx');
}
