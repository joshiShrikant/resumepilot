import { CoPilotCandidateFields } from '../core/models/api.models';
import { ToastService } from '../core/services/toast.service';

/** The empty Launchpad form. */
export function emptyLaunchpadForm() {
  return {
    jobDescriptionId: null as number | null,
    sourceUrl: '',
    applyUrl: '',
    companyName: '',
    jobTitle: '',
    jobLocation: '',
    employmentType: '',
    descriptionText: '',
    templateId: null as number | null,
    targetLanguage: 'en',
    includeCoverLetter: true,
    reuseExistingResume: true,
  };
}

export type LaunchpadForm = ReturnType<typeof emptyLaunchpadForm>;

/** Copies to the clipboard; if that fails, shows the value so it can be copied by hand. */
export function copyToClipboard(toast: ToastService, label: string, value: string): void {
  if (!value) return;
  navigator.clipboard?.writeText(value).then(
    () => toast.success(`Copied ${label}`),
    () => toast.info(`Copy ${label}: ${value}`)
  );
}

/** Candidate fields shown as 1-click copy chips, in display order. */
export function quickCopyEntries(cand: CoPilotCandidateFields): { label: string; value: string }[] {
  return [
    { label: 'First Name', value: cand.firstName },
    { label: 'Last Name', value: cand.lastName },
    { label: 'Email', value: cand.email },
    { label: 'Phone', value: cand.phone },
    { label: 'Location', value: cand.location },
    { label: 'LinkedIn', value: cand.linkedinUrl },
    { label: 'GitHub', value: cand.githubUrl },
    { label: 'Portfolio', value: cand.portfolioUrl },
    { label: 'Current Company', value: cand.currentCompany },
    { label: 'Work Auth', value: cand.workAuthorization },
    { label: 'Notice Period', value: cand.noticePeriod },
    { label: 'Salary', value: cand.salaryExpectation },
  ];
}
