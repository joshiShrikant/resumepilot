import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import {
  MasterCertification,
  MasterEducation,
  MasterExperience,
  MasterProject,
  MasterResume,
  UpdateMasterResumeRequest,
} from '../core/models/api.models';
import { DEFAULT_SKILL_CATEGORIES, SkillCategory, classifySkill, toCategoryValue } from './skill-taxonomy';

const splitLines = (text: string | null | undefined): string[] =>
  (text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

const splitCommas = (text: string | null | undefined): string[] =>
  (text || '').split(',').map((s) => s.trim()).filter(Boolean);

/**
 * The master resume reactive form: structure, row builders, loading from a
 * MasterResume and building the save request. Provided by
 * MasterResumeComponent so its tabs share one instance.
 */
@Injectable()
export class MasterResumeFormService {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  /** Known categories, including custom ones added this session (inserted before OTHER). */
  readonly skillCategories: SkillCategory[] = DEFAULT_SKILL_CATEGORIES.map((c) => ({ ...c }));

  readonly form = this.fb.group({
    versionLabel: ['Master v1'],
    personalDetails: this.fb.group({
      fullName: [''],
      email: [''],
      phone: [''],
      location: [''],
      linkedinUrl: [''],
      githubUrl: [''],
      portfolioUrl: [''],
      photoUrl: [''],
      includePhoto: [false],
    }),
    professionalSummary: [''],
    skills: this.fb.array<FormGroup>([]),
    experiences: this.fb.array<FormGroup>([]),
    projects: this.fb.array<FormGroup>([]),
    education: this.fb.array<FormGroup>([]),
    certifications: this.fb.array<FormGroup>([]),
    awardsText: [''],
    otherText: [''],
  });

  get skillsArray(): FormArray<FormGroup> {
    return this.form.get('skills') as FormArray<FormGroup>;
  }
  get experiencesArray(): FormArray<FormGroup> {
    return this.form.get('experiences') as FormArray<FormGroup>;
  }
  get projectsArray(): FormArray<FormGroup> {
    return this.form.get('projects') as FormArray<FormGroup>;
  }
  get educationArray(): FormArray<FormGroup> {
    return this.form.get('education') as FormArray<FormGroup>;
  }
  get certificationsArray(): FormArray<FormGroup> {
    return this.form.get('certifications') as FormArray<FormGroup>;
  }

  // ---- Skills ----

  addSkill(skillName: string, category: string, proficiencyLevel = 'ADVANCED'): void {
    this.skillsArray.push(
      this.fb.group({
        category: [category, Validators.required],
        skillName: [skillName, Validators.required],
        proficiencyLevel: [proficiencyLevel],
      })
    );
  }

  /** Adds skills not already present (case-insensitive), auto-classified. Returns the ones added. */
  mergeSkills(names: string[]): string[] {
    const existing = new Set(
      this.skillsArray.controls.map((c) => (c.get('skillName')?.value || '').trim().toLowerCase()).filter(Boolean)
    );
    const added: string[] = [];
    for (const name of names) {
      const key = name.toLowerCase();
      if (existing.has(key)) continue;
      existing.add(key);
      added.push(name);
      this.addSkill(name, classifySkill(name));
    }
    return added;
  }

  /** Removes a skill row. Returns its name, or null if it was not found. */
  removeSkill(ctrl: FormGroup): string | null {
    const index = this.skillsArray.controls.indexOf(ctrl);
    if (index < 0) return null;
    const name = ctrl.get('skillName')?.value || 'Skill';
    this.skillsArray.removeAt(index);
    return name;
  }

  /** Skill rows in a category; OTHER also collects rows with unknown categories. */
  getSkillsForCategory(categoryValue: string): FormGroup[] {
    const knownValues = new Set(this.skillCategories.map((sc) => sc.value));
    return this.skillsArray.controls.filter((c) => {
      const val = (c.get('category')?.value || 'OTHER').toUpperCase();
      if (categoryValue === 'OTHER') {
        return val === 'OTHER' || !knownValues.has(val);
      }
      return val === categoryValue;
    });
  }

  /**
   * Adds a user-named category. Returns the matching existing category if
   * there is one (by value or label), otherwise the new one.
   */
  addCustomCategory(raw: string): { category: SkillCategory; existed: boolean } {
    const label = raw.trim();
    const value = toCategoryValue(label);
    const existing = this.skillCategories.find(
      (c) => c.value === value || c.label.toLowerCase() === label.toLowerCase()
    );
    if (existing) return { category: existing, existed: true };
    const category = { value, label };
    this.insertCategory(category);
    return { category, existed: false };
  }

  /** Makes sure a category coming from saved data can be shown and selected. */
  ensureCategoryRegistered(catRaw: string): void {
    if (!catRaw) return;
    const clean = catRaw.trim();
    const value = toCategoryValue(clean);
    if (this.skillCategories.some((c) => c.value === value || c.value === clean.toUpperCase())) return;
    const label = clean
      .split('_')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
    this.insertCategory({ value, label: label || clean });
  }

  // ---- Notes ----

  /** Appends notes to "Other Information", skipping lines already present. Returns the ones added. */
  appendNotes(notes: string[]): string[] {
    const ctrl = this.form.get('otherText');
    const current = (ctrl?.value || '').trim();
    const existing = new Set(current.split('\n').map((l: string) => l.trim().toLowerCase()));
    const toAppend = notes.filter((n) => !existing.has(n.toLowerCase()));
    if (toAppend.length > 0) {
      ctrl?.setValue(current.length > 0 ? `${current}\n${toAppend.join('\n')}` : toAppend.join('\n'));
    }
    return toAppend;
  }

  // ---- Photo ----

  setPhoto(dataUrl: string): void {
    this.form.get('personalDetails.photoUrl')?.setValue(dataUrl);
    this.form.get('personalDetails.includePhoto')?.setValue(true);
  }

  clearPhoto(): void {
    this.form.get('personalDetails.photoUrl')?.setValue('');
    this.form.get('personalDetails.includePhoto')?.setValue(false);
  }

  // ---- Rows ----

  /** Adds an experience row; new blank rows go to the top by default. */
  addExperience(exp?: MasterExperience, prepend = !exp): void {
    const isCurrent = !!exp?.current;
    const group = this.fb.group({
      companyName: [exp?.companyName || '', Validators.required],
      jobTitle: [exp?.jobTitle || '', Validators.required],
      location: [exp?.location || ''],
      startDate: [exp?.startDate || '', Validators.required],
      endDate: [isCurrent ? 'Present' : exp?.endDate || '', isCurrent ? [] : [Validators.required]],
      current: [isCurrent],
      responsibilitiesText: [(exp?.responsibilities || []).join('\n')],
      achievementsText: [(exp?.achievements || []).join('\n')],
      technologiesText: [(exp?.technologies || []).join(', ')],
    });
    this.wireCurrentEndDateToggle(group);
    this.insertRow(this.experiencesArray, group, prepend);
  }

  /** Adds a project row; new blank rows go to the top by default. */
  addProject(proj?: MasterProject, prepend = !proj): void {
    const isCurrent = !!proj?.current;
    const group = this.fb.group({
      projectName: [proj?.projectName || '', Validators.required],
      role: [proj?.role || ''],
      projectUrl: [proj?.projectUrl || ''],
      startDate: [proj?.startDate || '', Validators.required],
      endDate: [isCurrent ? 'Present' : proj?.endDate || '', isCurrent ? [] : [Validators.required]],
      current: [isCurrent],
      description: [proj?.description || ''],
      responsibilitiesText: [(proj?.responsibilities || []).join('\n')],
      achievementsText: [(proj?.achievements || []).join('\n')],
      technologiesText: [(proj?.technologies || []).join(', ')],
    });
    this.wireCurrentEndDateToggle(group);
    this.insertRow(this.projectsArray, group, prepend);
  }

  addEducation(edu?: MasterEducation): void {
    this.educationArray.push(
      this.fb.group({
        institution: [edu?.institution || '', Validators.required],
        degree: [edu?.degree || '', Validators.required],
        fieldOfStudy: [edu?.fieldOfStudy || ''],
        location: [edu?.location || ''],
        startDate: [edu?.startDate || ''],
        endDate: [edu?.endDate || ''],
        gpa: [edu?.gpa || ''],
        honors: [edu?.honors || ''],
      })
    );
  }

  addCertification(cert?: MasterCertification): void {
    this.certificationsArray.push(
      this.fb.group({
        name: [cert?.name || '', Validators.required],
        issuingOrganization: [cert?.issuingOrganization || ''],
        issueDate: [cert?.issueDate || ''],
        expirationDate: [cert?.expirationDate || ''],
        credentialId: [cert?.credentialId || ''],
        credentialUrl: [cert?.credentialUrl || ''],
      })
    );
  }

  // ---- Load / save ----

  /** Replaces the whole form with a loaded master resume. */
  load(data: MasterResume): void {
    this.form.patchValue({
      versionLabel: data.versionLabel || `Master v${data.currentVersionNumber}`,
      personalDetails: {
        fullName: data.personalDetails?.fullName || '',
        email: data.personalDetails?.email || '',
        phone: data.personalDetails?.phone || '',
        location: data.personalDetails?.location || '',
        linkedinUrl: data.personalDetails?.linkedinUrl || '',
        githubUrl: data.personalDetails?.githubUrl || '',
        portfolioUrl: data.personalDetails?.portfolioUrl || '',
        photoUrl: data.personalDetails?.photoUrl || '',
        includePhoto: !!data.personalDetails?.includePhoto,
      },
      professionalSummary: data.professionalSummary || '',
      awardsText: (data.awardsAndAchievements || []).join('\n'),
      otherText: (data.otherInformation || []).join('\n'),
    });

    this.skillsArray.clear();
    (data.skills || []).forEach((s) => {
      if (s.category) this.ensureCategoryRegistered(s.category);
      this.addSkill(s.skillName || '', s.category || 'OTHER', s.proficiencyLevel || 'ADVANCED');
    });

    this.experiencesArray.clear();
    (data.experiences || []).forEach((e) => this.addExperience(e, false));

    this.projectsArray.clear();
    (data.projects || []).forEach((p) => this.addProject(p, false));

    this.educationArray.clear();
    (data.education || []).forEach((ed) => this.addEducation(ed));

    this.certificationsArray.clear();
    (data.certifications || []).forEach((c) => this.addCertification(c));
  }

  toRequest(createNewVersion: boolean): UpdateMasterResumeRequest {
    const v = this.form.getRawValue();
    return {
      versionLabel: v.versionLabel || undefined,
      createNewVersion,
      personalDetails: {
        fullName: v.personalDetails.fullName || '',
        email: v.personalDetails.email || '',
        phone: v.personalDetails.phone || undefined,
        location: v.personalDetails.location || undefined,
        linkedinUrl: v.personalDetails.linkedinUrl || undefined,
        githubUrl: v.personalDetails.githubUrl || undefined,
        portfolioUrl: v.personalDetails.portfolioUrl || undefined,
        photoUrl: v.personalDetails.photoUrl || undefined,
        includePhoto: !!v.personalDetails.includePhoto,
      },
      professionalSummary: v.professionalSummary || '',
      skills: this.skillsArray.controls.map((c, idx) => ({
        category: c.get('category')?.value,
        skillName: c.get('skillName')?.value,
        proficiencyLevel: c.get('proficiencyLevel')?.value,
        displayOrder: idx,
      })),
      experiences: this.experiencesArray.controls.map((c, idx) => ({
        companyName: c.get('companyName')?.value,
        jobTitle: c.get('jobTitle')?.value,
        location: c.get('location')?.value,
        startDate: c.get('startDate')?.value,
        endDate: c.get('current')?.value ? 'Present' : c.get('endDate')?.value,
        current: !!c.get('current')?.value,
        responsibilities: splitLines(c.get('responsibilitiesText')?.value),
        achievements: splitLines(c.get('achievementsText')?.value),
        technologies: splitCommas(c.get('technologiesText')?.value),
        displayOrder: idx,
      })),
      projects: this.projectsArray.controls.map((c, idx) => ({
        projectName: c.get('projectName')?.value,
        role: c.get('role')?.value,
        projectUrl: c.get('projectUrl')?.value,
        startDate: c.get('startDate')?.value,
        endDate: c.get('current')?.value ? 'Present' : c.get('endDate')?.value,
        current: !!c.get('current')?.value,
        description: c.get('description')?.value,
        responsibilities: splitLines(c.get('responsibilitiesText')?.value),
        achievements: splitLines(c.get('achievementsText')?.value),
        technologies: splitCommas(c.get('technologiesText')?.value),
        displayOrder: idx,
      })),
      education: this.educationArray.controls.map((c, idx) => ({
        institution: c.get('institution')?.value,
        degree: c.get('degree')?.value,
        fieldOfStudy: c.get('fieldOfStudy')?.value,
        location: c.get('location')?.value,
        startDate: c.get('startDate')?.value,
        endDate: c.get('endDate')?.value,
        gpa: c.get('gpa')?.value,
        honors: c.get('honors')?.value,
        displayOrder: idx,
      })),
      certifications: this.certificationsArray.controls.map((c, idx) => ({
        name: c.get('name')?.value,
        issuingOrganization: c.get('issuingOrganization')?.value,
        issueDate: c.get('issueDate')?.value,
        expirationDate: c.get('expirationDate')?.value,
        credentialId: c.get('credentialId')?.value,
        credentialUrl: c.get('credentialUrl')?.value,
        displayOrder: idx,
      })),
      awardsAndAchievements: splitLines(v.awardsText),
      otherInformation: splitLines(v.otherText),
    };
  }

  private insertCategory(category: SkillCategory): void {
    const otherIdx = this.skillCategories.findIndex((c) => c.value === 'OTHER');
    if (otherIdx >= 0) {
      this.skillCategories.splice(otherIdx, 0, category);
    } else {
      this.skillCategories.push(category);
    }
  }

  private insertRow(array: FormArray<FormGroup>, group: FormGroup, prepend: boolean): void {
    if (prepend) {
      array.insert(0, group);
    } else {
      array.push(group);
    }
  }

  /** "Currently here" sets end date to Present and drops its required validator; unticking restores it. */
  private wireCurrentEndDateToggle(group: FormGroup): void {
    const endCtrl = group.get('endDate');
    group
      .get('current')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((checked) => {
        if (!endCtrl) return;
        if (checked) {
          endCtrl.clearValidators();
          endCtrl.setValue('Present');
        } else {
          endCtrl.setValidators([Validators.required]);
          if ((endCtrl.value || '').trim().toLowerCase() === 'present') {
            endCtrl.setValue('');
          }
          endCtrl.markAsTouched();
        }
        endCtrl.updateValueAndValidity();
      });
  }
}
