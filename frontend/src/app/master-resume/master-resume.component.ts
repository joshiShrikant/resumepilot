import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDatepicker, MatDatepickerModule } from '@angular/material/datepicker';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MasterResumeService } from '../core/services/master-resume.service';
import { ToastService } from '../core/services/toast.service';
import {
  MasterCertification,
  MasterEducation,
  MasterExperience,
  MasterProject,
  MasterResume,
  MasterResumeVersionSummary,
  UpdateMasterResumeRequest,
} from '../core/models/api.models';
import { ConfirmDialogComponent } from '../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-master-resume',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatProgressBarModule,
    MatTabsModule,
    MatTooltipModule,
    MatDatepickerModule,
  ],
  providers: [provideNativeDateAdapter()],
  templateUrl: './master-resume.component.html',
  styleUrl: './master-resume.component.scss',
})
export class MasterResumeComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly masterService = inject(MasterResumeService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly uploading = signal(false);
  readonly saving = signal(false);
  readonly deletingVersionId = signal<number | null>(null);
  readonly dragOver = signal(false);
  readonly showVersions = signal(false);
  readonly master = signal<MasterResume | null>(null);
  readonly versions = signal<MasterResumeVersionSummary[]>([]);
  readonly selectedTabIndex = signal<number>(0);

  newSkillCategory = 'BACKEND';
  newSkillName = '';
  newSkillProficiency = 'ADVANCED';
  readonly showAddCategory = signal(false);
  newCategoryName = '';

  skillCategories: { value: string; label: string }[] = [
    { value: 'PROGRAMMING_LANGUAGES', label: 'Languages' },
    { value: 'BACKEND', label: 'Backend' },
    { value: 'FRONTEND', label: 'Frontend' },
    { value: 'DATABASES', label: 'Databases' },
    { value: 'CLOUD', label: 'Cloud' },
    { value: 'DEVOPS', label: 'DevOps' },
    { value: 'TESTING', label: 'Testing' },
    { value: 'FRAMEWORKS', label: 'Frameworks' },
    { value: 'OTHER', label: 'Other' },
  ];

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

  ngOnInit(): void {
    this.loadMasterResume();
  }

  loadMasterResume(): void {
    this.loading.set(true);
    this.masterService.getCurrent().subscribe({
      next: (data) => {
        this.applyMasterToForm(data);
        this.loading.set(false);
        this.loadVersions();
        this.checkAndApplyQueryParams();
      },
      error: () => this.loading.set(false),
    });
  }

  classifySkill(name: string): string {
    const n = (name || '').toLowerCase().trim();
    if (/\b(jasmine|karma|junit|mockito|jest|cypress|playwright|selenium|testng|vitest|tdd|protractor|testing|test)\b/i.test(n)) {
      return 'TESTING';
    }
    if (/\b(docker|kubernetes|k8s|ci\/cd|jenkins|gitlab|github actions|terraform|ansible|helm|prometheus|grafana|git|linux|maven|gradle|nginx)\b/i.test(n)) {
      return 'DEVOPS';
    }
    if (/\b(aws|azure|gcp|google cloud|serverless|lambda|s3|ec2|cloudflare|cloud)\b/i.test(n)) {
      return 'CLOUD';
    }
    if (/\b(mysql|postgresql|postgres|mongodb|redis|cassandra|elasticsearch|oracle|dynamodb|sqlite|mariadb|couchdb|neo4j|sql|liquibase|flyway)\b/i.test(n)) {
      return 'DATABASES';
    }
    if (/\b(angular|react|vue|svelte|nextjs|nuxt|redux|ngrx|rxjs|html|html5|css|css3|scss|sass|bootstrap|tailwind|angular material|webpack|vite)\b/i.test(n)) {
      return 'FRONTEND';
    }
    if (/\b(spring|spring boot|django|fastapi|flask|node|nodejs|express|nestjs|microservices|rest|restful|graphql|grpc)\b/i.test(n)) {
      return 'BACKEND';
    }
    if (/\b(java|python|c\+\+|c#|golang|rust|ruby|php|swift|kotlin|scala|perl|bash|shell|typescript|javascript)\b/i.test(n)) {
      return 'PROGRAMMING_LANGUAGES';
    }
    return 'OTHER';
  }

  private checkAndApplyQueryParams(): void {
    const tabParam = this.route.snapshot.queryParamMap.get('tab');
    const rawSkills = this.route.snapshot.queryParamMap.get('addSkills');
    const rawNotes = this.route.snapshot.queryParamMap.get('addNotes');

    let shouldClearParams = false;

    if (tabParam) {
      shouldClearParams = true;
      const t = tabParam.toLowerCase().trim();
      if (t === 'skills' || t === 'skill') this.selectedTabIndex.set(1);
      else if (t === 'experience' || t === 'experiences') this.selectedTabIndex.set(2);
      else if (t === 'projects' || t === 'project') this.selectedTabIndex.set(3);
      else if (t === 'education' || t === 'certs' || t === 'awards') this.selectedTabIndex.set(4);
      else if (t === 'summary' || t === 'personal') this.selectedTabIndex.set(0);
    }

    if (rawSkills && rawSkills.trim().length > 0) {
      shouldClearParams = true;
      const skillsToAdd = rawSkills
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const existingNames = new Set(
        this.skillsArray.controls
          .map((c) => (c.get('skillName')?.value || '').trim().toLowerCase())
          .filter(Boolean)
      );

      const newDistinctSkills: string[] = [];
      for (const s of skillsToAdd) {
        if (!existingNames.has(s.toLowerCase())) {
          existingNames.add(s.toLowerCase());
          newDistinctSkills.push(s);
          this.skillsArray.push(
            this.fb.group({
              category: [this.classifySkill(s), Validators.required],
              skillName: [s, Validators.required],
              proficiencyLevel: ['ADVANCED'],
            })
          );
        }
      }

      if (newDistinctSkills.length > 0) {
        this.masterService.addSkills(newDistinctSkills).subscribe({
          next: () => {
            this.toast.success(`Added ${newDistinctSkills.length} skill(s) directly to Master Resume!`);
          },
          error: (err) => {
            console.error('Failed to auto-persist skills from query param', err);
          },
        });
        this.selectedTabIndex.set(1);
      } else {
        this.selectedTabIndex.set(1);
        this.toast.info('Specified skills are already present in Master Resume.');
      }
    }

    if (rawNotes && rawNotes.trim().length > 0) {
      shouldClearParams = true;
      const notesToAdd = rawNotes.split('||').map((n) => n.trim()).filter(Boolean);
      const currentNotes = (this.form.get('otherText')?.value || '').trim();
      const existingSet = new Set(currentNotes.split('\n').map((l: string) => l.trim().toLowerCase()));
      const toAppend = notesToAdd.filter((n) => !existingSet.has(n.toLowerCase()));
      if (toAppend.length > 0) {
        const updated = currentNotes.length > 0
          ? `${currentNotes}\n${toAppend.join('\n')}`
          : toAppend.join('\n');
        this.form.get('otherText')?.setValue(updated);
        this.masterService.addNotes(toAppend).subscribe({
          next: () => {
            this.toast.success(`Added ${toAppend.length} note(s) directly to Master Resume!`);
          },
          error: (err) => console.error('Failed to auto-persist notes from query param', err),
        });
        if (!rawSkills) {
          this.selectedTabIndex.set(4);
        }
      }
    }

    if (shouldClearParams) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true,
      });
    }
  }

  loadVersions(): void {
    this.masterService.listVersions().subscribe({
      next: (list) => this.versions.set(list),
    });
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.uploadFile(file);
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.uploadFile(file);
      input.value = '';
    }
  }

  uploadFile(file: File): void {
    this.uploading.set(true);
    this.masterService.uploadResume(file).subscribe({
      next: (extracted) => {
        this.uploading.set(false);
        this.applyMasterToForm(extracted);
        this.loadVersions();
        this.toast.success('Resume extracted! Review the fields below and click Save.');
      },
      error: () => this.uploading.set(false),
    });
  }

  addQuickSkills(): void {
    const raw = this.newSkillName.trim();
    if (!raw) return;
    raw.split(',').map((s) => s.trim()).filter(Boolean).forEach((name) => {
      this.skillsArray.push(
        this.fb.group({
          category: [this.newSkillCategory, Validators.required],
          skillName: [name, Validators.required],
          proficiencyLevel: [this.newSkillProficiency],
        })
      );
    });
    this.newSkillName = '';
  }

  addCustomCategory(): void {
    const raw = this.newCategoryName.trim();
    if (!raw) return;
    const value = raw.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
    const existing = this.skillCategories.find(
      (c) => c.value === value || c.label.toLowerCase() === raw.toLowerCase()
    );
    if (existing) {
      this.newSkillCategory = existing.value;
      this.toast.info(`Category "${existing.label}" is already available and selected`);
    } else {
      const newCat = { value, label: raw };
      const otherIdx = this.skillCategories.findIndex((c) => c.value === 'OTHER');
      if (otherIdx >= 0) {
        this.skillCategories.splice(otherIdx, 0, newCat);
      } else {
        this.skillCategories.push(newCat);
      }
      this.newSkillCategory = value;
      this.toast.success(`Category "${raw}" added successfully`);
    }
    this.newCategoryName = '';
    this.showAddCategory.set(false);
  }

  ensureCategoryRegistered(catRaw: string): void {
    if (!catRaw) return;
    const clean = catRaw.trim();
    const value = clean.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
    const exists = this.skillCategories.some(
      (c) => c.value === value || c.value === clean.toUpperCase()
    );
    if (!exists) {
      const otherIdx = this.skillCategories.findIndex((c) => c.value === 'OTHER');
      const label = clean
        .split('_')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
      const newCat = { value, label: label || clean };
      if (otherIdx >= 0) {
        this.skillCategories.splice(otherIdx, 0, newCat);
      } else {
        this.skillCategories.push(newCat);
      }
    }
  }

  onPhotoFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      if (file.size > 2 * 1024 * 1024) {
        this.toast.error('Image must be under 2MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        this.form.get('personalDetails.photoUrl')?.setValue(dataUrl);
        this.form.get('personalDetails.includePhoto')?.setValue(true);
        this.toast.success('Profile photo updated');
      };
      reader.readAsDataURL(file);
    }
  }

  removePhoto(): void {
    this.form.get('personalDetails.photoUrl')?.setValue('');
    this.form.get('personalDetails.includePhoto')?.setValue(false);
    this.toast.info('Profile photo removed');
  }

  getSkillsForCategory(categoryValue: string): FormGroup[] {
    return (this.skillsArray.controls as FormGroup[]).filter((c) => {
      const val = (c.get('category')?.value || 'OTHER').toUpperCase();
      if (categoryValue === 'OTHER') {
        const knownValues = new Set(this.skillCategories.map((sc) => sc.value));
        return val === 'OTHER' || !knownValues.has(val);
      }
      return val === categoryValue;
    });
  }

  removeSkill(ctrl: FormGroup): void {
    const index = this.skillsArray.controls.indexOf(ctrl);
    if (index >= 0) {
      const name = ctrl.get('skillName')?.value || 'Skill';
      this.skillsArray.removeAt(index);
      this.toast.info(`Removed "${name}" from Technical Skills`);
    }
  }

  private readonly monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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
    if (prepend) {
      this.experiencesArray.insert(0, group);
    } else {
      this.experiencesArray.push(group);
    }
  }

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
    if (prepend) {
      this.projectsArray.insert(0, group);
    } else {
      this.projectsArray.push(group);
    }
  }

  onMonthYearSelected(
    date: Date,
    group: FormGroup,
    field: 'startDate' | 'endDate',
    picker: MatDatepicker<Date>
  ): void {
    if (date instanceof Date && !Number.isNaN(date.getTime())) {
      const formatted = `${this.monthNames[date.getMonth()]} ${date.getFullYear()}`;
      group.get(field)?.setValue(formatted);
      group.get(field)?.markAsTouched();
      group.get(field)?.updateValueAndValidity();
    }
    picker.close();
  }

  parseMonthYear(value: string | null | undefined): Date {
    const raw = (value || '').trim();
    if (!raw || raw.toLowerCase() === 'present') {
      return new Date();
    }
    const named = raw.match(/^([A-Za-z]+)\s+(\d{4})$/);
    if (named) {
      const idx = this.monthNames.findIndex((m) => m.toLowerCase() === named[1].slice(0, 3).toLowerCase());
      if (idx >= 0) {
        return new Date(Number(named[2]), idx, 1);
      }
    }
    const iso = raw.match(/^(\d{4})-(\d{1,2})/);
    if (iso) {
      return new Date(Number(iso[1]), Math.max(0, Number(iso[2]) - 1), 1);
    }
    const slash = raw.match(/^(\d{1,2})\/(\d{4})$/);
    if (slash) {
      return new Date(Number(slash[2]), Math.max(0, Number(slash[1]) - 1), 1);
    }
    const yearOnly = raw.match(/^(\d{4})$/);
    if (yearOnly) {
      return new Date(Number(yearOnly[1]), 0, 1);
    }
    return new Date();
  }

  private wireCurrentEndDateToggle(group: FormGroup): void {
    const endCtrl = group.get('endDate');
    group.get('current')?.valueChanges.subscribe((checked) => {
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

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error('Please fill required fields in your experiences, projects, education, or certifications.');
      return;
    }
    this.saving.set(true);
    this.masterService.saveMasterResume(this.buildRequest(false)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.applyMasterToForm(saved);
        this.loadVersions();
        this.toast.success('Master resume saved cleanly!');
      },
      error: () => this.saving.set(false),
    });
  }

  createNamedSnapshot(): void {
    const label = prompt('Enter a label for this Master Resume snapshot:', `Master v${(this.master()?.currentVersionNumber || 1) + 1}`);
    if (!label) return;
    this.saving.set(true);
    this.masterService.createSnapshot(label).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.applyMasterToForm(saved);
        this.loadVersions();
        this.toast.success(`Snapshot "${label}" created`);
      },
      error: () => this.saving.set(false),
    });
  }

  activateVersion(versionId: number): void {
    this.masterService.activateVersion(versionId).subscribe({
      next: (activated) => {
        this.applyMasterToForm(activated);
        this.loadVersions();
        this.toast.success(`Activated v${activated.currentVersionNumber}`);
      },
    });
  }

  deleteVersion(version: MasterResumeVersionSummary): void {
    if (this.versions().length <= 1) {
      this.toast.error('Cannot delete the only remaining Master Resume version.');
      return;
    }
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: `Delete Version v${version.versionNumber}?`,
        message: `Permanently delete "${version.versionLabel || 'Snapshot'}"? This cannot be undone.`,
        confirmLabel: 'Delete Version',
        destructive: true,
      },
      width: '400px',
    });
    ref.afterClosed().subscribe((ok) => {
      if (!ok) return;
      this.deletingVersionId.set(version.id);
      this.masterService.deleteVersion(version.id).subscribe({
        next: (updatedActive) => {
          this.deletingVersionId.set(null);
          this.applyMasterToForm(updatedActive);
          this.loadVersions();
          this.toast.success(`Deleted Master Resume v${version.versionNumber}`);
        },
        error: () => this.deletingVersionId.set(null),
      });
    });
  }

  deleteUploadedSource(): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Remove Uploaded File?',
        message: 'This removes the stored original resume file from server disk while keeping your structured Master Resume data intact.',
        confirmLabel: 'Remove File',
        destructive: true,
      },
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.masterService.deleteUploadedFile().subscribe({
          next: () => {
            this.toast.success('Uploaded file deleted');
            this.loadMasterResume();
          },
        });
      }
    });
  }

  removeExperience(index: number): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Remove Work Experience?',
        message: `Remove "${this.experiencesArray.at(index)?.get('jobTitle')?.value || 'this role'}" from ${this.experiencesArray.at(index)?.get('companyName')?.value || 'your resume'}?`,
        confirmLabel: 'Remove',
        destructive: true,
      },
      width: '380px',
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.experiencesArray.removeAt(index);
        this.toast.success('Work experience removed');
      }
    });
  }

  removeProject(index: number): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Remove Project?',
        message: `Remove "${this.projectsArray.at(index)?.get('projectName')?.value || 'this project'}"?`,
        confirmLabel: 'Remove',
        destructive: true,
      },
      width: '380px',
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.projectsArray.removeAt(index);
        this.toast.success('Project removed');
      }
    });
  }

  private applyMasterToForm(data: MasterResume): void {
    this.master.set(data);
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
      if (s.category) {
        this.ensureCategoryRegistered(s.category);
      }
      this.skillsArray.push(
        this.fb.group({
          category: [s.category || 'OTHER', Validators.required],
          skillName: [s.skillName || '', Validators.required],
          proficiencyLevel: [s.proficiencyLevel || 'ADVANCED'],
        })
      );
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

  private buildRequest(createNewVersion: boolean): UpdateMasterResumeRequest {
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
        responsibilities: this.splitLines(c.get('responsibilitiesText')?.value),
        achievements: this.splitLines(c.get('achievementsText')?.value),
        technologies: this.splitCommas(c.get('technologiesText')?.value),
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
        responsibilities: this.splitLines(c.get('responsibilitiesText')?.value),
        achievements: this.splitLines(c.get('achievementsText')?.value),
        technologies: this.splitCommas(c.get('technologiesText')?.value),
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
      awardsAndAchievements: this.splitLines(v.awardsText),
      otherInformation: this.splitLines(v.otherText),
    };
  }

  private splitLines(text: string | null | undefined): string[] {
    return (text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  }

  private splitCommas(text: string | null | undefined): string[] {
    return (text || '').split(',').map((s) => s.trim()).filter(Boolean);
  }
}
