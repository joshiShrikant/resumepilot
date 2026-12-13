import { ResumeTemplate } from '../core/models/api.models';
import { accentColorOf, fontFamilyOf, headerAlignmentOf } from './template-layout';

describe('template-layout', () => {
  it('reads layout values with defaults', () => {
    const tpl = { layoutConfig: { accentColor: '#123456', fontFamily: '' } } as unknown as ResumeTemplate;
    expect(accentColorOf(tpl)).toBe('#123456');
    expect(fontFamilyOf(tpl)).toBe('Helvetica');
    expect(headerAlignmentOf(null)).toBe('LEFT');
    expect(accentColorOf(undefined)).toBe('#1e3a8a');
  });
});
