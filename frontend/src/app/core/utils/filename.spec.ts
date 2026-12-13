import { buildDownloadFilename, filenameFromContentDisposition, formatPersonNameForFilename } from './filename';

describe('filename utils', () => {
  describe('formatPersonNameForFilename', () => {
    it('falls back to Candidate for empty input', () => {
      expect(formatPersonNameForFilename(null)).toBe('Candidate');
      expect(formatPersonNameForFilename('   ')).toBe('Candidate');
    });

    it('title-cases all-caps names and replaces separators', () => {
      expect(formatPersonNameForFilename('JANE  DOE')).toBe('Jane_Doe');
      expect(formatPersonNameForFilename('Jean-Luc Picard')).toBe('Jean_Luc_Picard');
    });
  });

  describe('buildDownloadFilename', () => {
    it('combines name, target and extension', () => {
      expect(buildDownloadFilename('Jane Doe', 'Acme Corp', 'docx')).toBe('Jane_Doe_Acme_Corp.docx');
    });

    it('omits target when missing and defaults to pdf', () => {
      expect(buildDownloadFilename('Jane Doe', null)).toBe('Jane_Doe.pdf');
    });
  });

  describe('filenameFromContentDisposition', () => {
    it('returns fallback when header is empty', () => {
      expect(filenameFromContentDisposition('', 'x.pdf')).toBe('x.pdf');
    });

    it('prefers RFC 5987 filename*', () => {
      const header = `attachment; filename="ignored.pdf"; filename*=UTF-8''Jane%20Doe.pdf`;
      expect(filenameFromContentDisposition(header, 'x.pdf')).toBe('Jane_Doe.pdf');
    });

    it('reads a plain quoted filename', () => {
      expect(filenameFromContentDisposition('attachment; filename="Resume.docx"', 'x.pdf')).toBe('Resume.docx');
    });

    it('decodes RFC 2047 Q-encoded names', () => {
      const header = 'attachment; filename="=?UTF-8?Q?Jane=5FDoe.pdf?="';
      expect(filenameFromContentDisposition(header, 'x.pdf')).toBe('Jane_Doe.pdf');
    });
  });
});
