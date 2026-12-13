export interface SkillCategory {
  value: string;
  label: string;
}

export const DEFAULT_SKILL_CATEGORIES: readonly SkillCategory[] = [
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

/** Checked in order; the first matching category wins. */
const CLASSIFIERS: readonly [string, RegExp][] = [
  ['TESTING', /\b(jasmine|karma|junit|mockito|jest|cypress|playwright|selenium|testng|vitest|tdd|protractor|testing|test)\b/i],
  ['DEVOPS', /\b(docker|kubernetes|k8s|ci\/cd|jenkins|gitlab|github actions|terraform|ansible|helm|prometheus|grafana|git|linux|maven|gradle|nginx)\b/i],
  ['CLOUD', /\b(aws|azure|gcp|google cloud|serverless|lambda|s3|ec2|cloudflare|cloud)\b/i],
  ['DATABASES', /\b(mysql|postgresql|postgres|mongodb|redis|cassandra|elasticsearch|oracle|dynamodb|sqlite|mariadb|couchdb|neo4j|sql|liquibase|flyway)\b/i],
  ['FRONTEND', /\b(angular|react|vue|svelte|nextjs|nuxt|redux|ngrx|rxjs|html|html5|css|css3|scss|sass|bootstrap|tailwind|angular material|webpack|vite)\b/i],
  ['BACKEND', /\b(spring|spring boot|django|fastapi|flask|node|nodejs|express|nestjs|microservices|rest|restful|graphql|grpc)\b/i],
  ['PROGRAMMING_LANGUAGES', /\b(java|python|c\+\+|c#|golang|rust|ruby|php|swift|kotlin|scala|perl|bash|shell|typescript|javascript)\b/i],
];

/** Best-effort category for a free-text skill name. */
export function classifySkill(name: string): string {
  const n = (name || '').toLowerCase().trim();
  return CLASSIFIERS.find(([, re]) => re.test(n))?.[0] ?? 'OTHER';
}

/** Turns free text like "AI & ML" into a category value like "AI_ML". */
export function toCategoryValue(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_');
}
