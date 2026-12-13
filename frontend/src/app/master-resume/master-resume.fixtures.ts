import { MasterResume } from '../core/models/api.models';

export const sampleMaster: MasterResume = {
  id: 1,
  activeVersionId: 10,
  currentVersionNumber: 1,
  versionLabel: 'Master v1',
  originalFileName: 'cv.pdf',
  personalDetails: {
    fullName: 'Priya Nair',
    email: 'priya@example.com',
    phone: '+1-555-0100',
    location: 'Seattle, WA',
  },
  professionalSummary: 'Java & Angular Engineer',
  skills: [{ id: 1, category: 'BACKEND', skillName: 'Java', proficiencyLevel: 'EXPERT', displayOrder: 0 }],
  experiences: [
    {
      id: 1,
      companyName: 'CloudScale',
      jobTitle: 'Senior Engineer',
      location: 'Seattle',
      startDate: '2022',
      endDate: 'Present',
      current: true,
      responsibilities: ['Built Spring Boot APIs'],
      achievements: [],
      technologies: ['Java', 'Spring Boot'],
    },
  ],
  projects: [],
  education: [],
  certifications: [],
  awardsAndAchievements: [],
  otherInformation: [],
  sourceType: 'UPLOAD',
};
