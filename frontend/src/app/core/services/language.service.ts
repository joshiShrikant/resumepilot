import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of, shareReplay, tap } from 'rxjs';
import { ApiResponse, SupportedLanguage } from '../models/api.models';

const FALLBACK_LANGUAGES: SupportedLanguage[] = [
  {
    code: 'en',
    englishName: 'English',
    nativeName: 'English',
    euPriority: true,
    summaryHeading: 'Professional Summary',
    presentLabel: 'Present',
    technologiesLabel: 'Technologies',
    techStackLabel: 'Tech Stack',
    gpaLabel: 'GPA',
    degreeConnector: 'in',
    subjectPrefix: 'Application for',
    defaultSalutation: 'Dear Hiring Manager,',
    defaultSignOff: 'Sincerely,',
    sectionTitles: {
      SKILLS: 'Technical Skills',
      EXPERIENCE: 'Professional Experience',
      PROJECTS: 'Key Projects',
      EDUCATION: 'Education',
      CERTIFICATIONS: 'Certifications',
      AWARDS: 'Awards & Achievements',
      OTHER: 'Additional Information',
    },
    skillCategories: {
      PROGRAMMING_LANGUAGES: 'Languages',
      FRONTEND: 'Frontend',
      BACKEND: 'Backend',
      DATABASES: 'Databases',
      CLOUD: 'Cloud',
      DEVOPS: 'DevOps',
      TESTING: 'Testing',
      FRAMEWORKS: 'Frameworks & Tools',
      OTHER: 'Other',
    },
  },
  {
    code: 'de',
    englishName: 'German',
    nativeName: 'Deutsch',
    euPriority: true,
    summaryHeading: 'Berufliches Profil',
    presentLabel: 'heute',
    technologiesLabel: 'Technologien',
    techStackLabel: 'Tech-Stack',
    gpaLabel: 'Abschlussnote',
    degreeConnector: 'in',
    subjectPrefix: 'Bewerbung als',
    defaultSalutation: 'Sehr geehrte Damen und Herren,',
    defaultSignOff: 'Mit freundlichen Grüßen',
    sectionTitles: {
      SKILLS: 'Technische Kompetenzen',
      EXPERIENCE: 'Berufserfahrung',
      PROJECTS: 'Ausgewählte Projekte',
      EDUCATION: 'Studium & Ausbildung',
      CERTIFICATIONS: 'Zertifizierungen',
      AWARDS: 'Auszeichnungen & Erfolge',
      OTHER: 'Weitere Informationen',
    },
    skillCategories: {
      PROGRAMMING_LANGUAGES: 'Programmiersprachen',
      FRONTEND: 'Frontend',
      BACKEND: 'Backend',
      DATABASES: 'Datenbanken',
      CLOUD: 'Cloud-Plattformen',
      DEVOPS: 'DevOps',
      TESTING: 'Testautomatisierung',
      FRAMEWORKS: 'Frameworks & Werkzeuge',
      OTHER: 'Weitere Kenntnisse',
    },
  },
  {
    code: 'fr',
    englishName: 'French',
    nativeName: 'Français',
    euPriority: true,
    summaryHeading: 'Profil Professionnel',
    presentLabel: 'Présent',
    technologiesLabel: 'Technologies',
    techStackLabel: 'Stack Technique',
    gpaLabel: 'Moyenne',
    degreeConnector: 'en',
    subjectPrefix: 'Candidature au poste de',
    defaultSalutation: 'Madame, Monsieur,',
    defaultSignOff: 'Cordialement,',
    sectionTitles: {
      SKILLS: 'Compétences Techniques',
      EXPERIENCE: 'Expérience Professionnelle',
      PROJECTS: 'Projets Clés',
      EDUCATION: 'Formation',
      CERTIFICATIONS: 'Certifications',
      AWARDS: 'Distinctions & Réalisations',
      OTHER: 'Informations Complémentaires',
    },
    skillCategories: {
      PROGRAMMING_LANGUAGES: 'Langages',
      FRONTEND: 'Frontend',
      BACKEND: 'Backend',
      DATABASES: 'Bases de données',
      CLOUD: 'Cloud',
      DEVOPS: 'DevOps',
      TESTING: 'Tests',
      FRAMEWORKS: 'Frameworks & Outils',
      OTHER: 'Autres',
    },
  },
  {
    code: 'nl',
    englishName: 'Dutch',
    nativeName: 'Nederlands',
    euPriority: true,
    summaryHeading: 'Professioneel Profiel',
    presentLabel: 'heden',
    technologiesLabel: 'Technologieën',
    techStackLabel: 'Tech Stack',
    gpaLabel: 'Gemiddelde',
    degreeConnector: 'in',
    subjectPrefix: 'Sollicitatie voor de functie van',
    defaultSalutation: 'Geachte heer/mevrouw,',
    defaultSignOff: 'Met vriendelijke groet,',
    sectionTitles: {
      SKILLS: 'Technische Vaardigheden',
      EXPERIENCE: 'Werkervaring',
      PROJECTS: 'Belangrijke Projecten',
      EDUCATION: 'Opleiding',
      CERTIFICATIONS: 'Certificeringen',
      AWARDS: 'Prijzen & Prestaties',
      OTHER: 'Aanvullende Informatie',
    },
    skillCategories: {
      PROGRAMMING_LANGUAGES: 'Programmeertalen',
      FRONTEND: 'Frontend',
      BACKEND: 'Backend',
      DATABASES: 'Databases',
      CLOUD: 'Cloud',
      DEVOPS: 'DevOps',
      TESTING: 'Testen',
      FRAMEWORKS: 'Frameworks & Tools',
      OTHER: 'Overig',
    },
  },
  {
    code: 'es',
    englishName: 'Spanish',
    nativeName: 'Español',
    euPriority: true,
    summaryHeading: 'Resumen Profesional',
    presentLabel: 'Actualidad',
    technologiesLabel: 'Tecnologías',
    techStackLabel: 'Stack Tecnológico',
    gpaLabel: 'Nota media',
    degreeConnector: 'en',
    subjectPrefix: 'Candidatura al puesto de',
    defaultSalutation: 'Estimado/a responsable de selección:',
    defaultSignOff: 'Atentamente,',
    sectionTitles: {
      SKILLS: 'Competencias Técnicas',
      EXPERIENCE: 'Experiencia Profesional',
      PROJECTS: 'Proyectos Destacados',
      EDUCATION: 'Formación Académica',
      CERTIFICATIONS: 'Certificaciones',
      AWARDS: 'Premios y Logros',
      OTHER: 'Información Adicional',
    },
    skillCategories: {
      PROGRAMMING_LANGUAGES: 'Lenguajes',
      FRONTEND: 'Frontend',
      BACKEND: 'Backend',
      DATABASES: 'Bases de datos',
      CLOUD: 'Cloud',
      DEVOPS: 'DevOps',
      TESTING: 'Pruebas',
      FRAMEWORKS: 'Frameworks y Herramientas',
      OTHER: 'Otros',
    },
  },
  {
    code: 'it',
    englishName: 'Italian',
    nativeName: 'Italiano',
    euPriority: true,
    summaryHeading: 'Profilo Professionale',
    presentLabel: 'Presente',
    technologiesLabel: 'Tecnologie',
    techStackLabel: 'Stack Tecnologico',
    gpaLabel: 'Media',
    degreeConnector: 'in',
    subjectPrefix: 'Candidatura per la posizione di',
    defaultSalutation: 'Gentile Responsabile della Selezione,',
    defaultSignOff: 'Cordiali saluti,',
    sectionTitles: {
      SKILLS: 'Competenze Tecniche',
      EXPERIENCE: 'Esperienza Professionale',
      PROJECTS: 'Progetti Principali',
      EDUCATION: 'Istruzione e Formazione',
      CERTIFICATIONS: 'Certificazioni',
      AWARDS: 'Riconoscimenti e Risultati',
      OTHER: 'Altre Informazioni',
    },
    skillCategories: {
      PROGRAMMING_LANGUAGES: 'Linguaggi',
      FRONTEND: 'Frontend',
      BACKEND: 'Backend',
      DATABASES: 'Database',
      CLOUD: 'Cloud',
      DEVOPS: 'DevOps',
      TESTING: 'Testing',
      FRAMEWORKS: 'Framework e Strumenti',
      OTHER: 'Altro',
    },
  },
  {
    code: 'pt',
    englishName: 'Portuguese',
    nativeName: 'Português',
    euPriority: true,
    summaryHeading: 'Resumo Profissional',
    presentLabel: 'Presente',
    technologiesLabel: 'Tecnologias',
    techStackLabel: 'Stack Tecnológica',
    gpaLabel: 'Média',
    degreeConnector: 'em',
    subjectPrefix: 'Candidatura à vaga de',
    defaultSalutation: 'Exmo(a). Senhor(a),',
    defaultSignOff: 'Com os melhores cumprimentos,',
    sectionTitles: {
      SKILLS: 'Competências Técnicas',
      EXPERIENCE: 'Experiência Profissional',
      PROJECTS: 'Projetos Principais',
      EDUCATION: 'Formação Académica',
      CERTIFICATIONS: 'Certificações',
      AWARDS: 'Prémios e Conquistas',
      OTHER: 'Informação Adicional',
    },
    skillCategories: {
      PROGRAMMING_LANGUAGES: 'Linguagens',
      FRONTEND: 'Frontend',
      BACKEND: 'Backend',
      DATABASES: 'Bases de dados',
      CLOUD: 'Cloud',
      DEVOPS: 'DevOps',
      TESTING: 'Testes',
      FRAMEWORKS: 'Frameworks e Ferramentas',
      OTHER: 'Outros',
    },
  },
  {
    code: 'pl',
    englishName: 'Polish',
    nativeName: 'Polski',
    euPriority: true,
    summaryHeading: 'Profil Zawodowy',
    presentLabel: 'obecnie',
    technologiesLabel: 'Technologie',
    techStackLabel: 'Stack technologiczny',
    gpaLabel: 'Średnia',
    degreeConnector: 'na kierunku',
    subjectPrefix: 'Aplikacja na stanowisko',
    defaultSalutation: 'Szanowni Państwo,',
    defaultSignOff: 'Z poważaniem,',
    sectionTitles: {
      SKILLS: 'Umiejętności Techniczne',
      EXPERIENCE: 'Doświadczenie Zawodowe',
      PROJECTS: 'Wybrane Projekty',
      EDUCATION: 'Wykształcenie',
      CERTIFICATIONS: 'Certyfikaty',
      AWARDS: 'Nagrody i Osiągnięcia',
      OTHER: 'Dodatkowe Informacje',
    },
    skillCategories: {
      PROGRAMMING_LANGUAGES: 'Języki programowania',
      FRONTEND: 'Frontend',
      BACKEND: 'Backend',
      DATABASES: 'Bazy danych',
      CLOUD: 'Chmura',
      DEVOPS: 'DevOps',
      TESTING: 'Testowanie',
      FRAMEWORKS: 'Frameworki i Narzędzia',
      OTHER: 'Inne',
    },
  },
];

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly http = inject(HttpClient);
  readonly languages = signal<SupportedLanguage[]>(FALLBACK_LANGUAGES);
  private request$?: Observable<SupportedLanguage[]>;

  loadLanguages(): Observable<SupportedLanguage[]> {
    if (!this.request$) {
      this.request$ = this.http.get<ApiResponse<SupportedLanguage[]>>('/api/v1/languages').pipe(
        map((res) => (Array.isArray(res.data) && res.data.length > 0 ? res.data : FALLBACK_LANGUAGES)),
        tap((list) => this.languages.set(list)),
        catchError(() => of(FALLBACK_LANGUAGES)),
        shareReplay(1)
      );
    }
    return this.request$;
  }

  resolve(code: string | null | undefined): SupportedLanguage {
    const norm = this.normalize(code);
    return (
      this.languages().find((l) => l.code === norm) ||
      FALLBACK_LANGUAGES.find((l) => l.code === norm) ||
      FALLBACK_LANGUAGES[0]
    );
  }

  normalize(code: string | null | undefined): string {
    if (!code) return 'en';
    return code.trim().toLowerCase().split(/[-_]/)[0] || 'en';
  }

  labelFor(code: string | null | undefined): string {
    const lang = this.resolve(code);
    return lang.code === 'en' ? lang.englishName : `${lang.englishName} (${lang.nativeName})`;
  }

  shortBadge(code: string | null | undefined): string {
    return this.normalize(code).toUpperCase();
  }

  summaryHeading(code: string | null | undefined): string {
    return this.resolve(code).summaryHeading || 'Professional Summary';
  }

  presentLabel(code: string | null | undefined): string {
    return this.resolve(code).presentLabel || 'Present';
  }

  technologiesLabel(code: string | null | undefined): string {
    return this.resolve(code).technologiesLabel || 'Technologies';
  }

  techStackLabel(code: string | null | undefined): string {
    return this.resolve(code).techStackLabel || 'Tech Stack';
  }

  gpaLabel(code: string | null | undefined): string {
    return this.resolve(code).gpaLabel || 'GPA';
  }

  degreeConnector(code: string | null | undefined): string {
    return this.resolve(code).degreeConnector || 'in';
  }

  formatCategory(rawCategory: unknown, code: string | null | undefined): string {
    const lang = this.resolve(code);
    const key = String(rawCategory || 'OTHER').trim().toUpperCase();
    return lang.skillCategories[key] || String(rawCategory || 'Skills').replace(/_/g, ' ');
  }
}

