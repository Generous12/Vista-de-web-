export type FindingType = 'NC' | 'OBS';

export type Criticality = 'Crítico' | 'No crítico';

export type FindingStatus =
  | 'Pendiente'
  | 'En proceso'
  | 'En verificación'
  | 'Cerrado';

export type TqeSectionCode = 'C' | 'D' | 'E' | 'F' | 'G' | 'I';

export type SystemicClusterId =
  | 'almacen-segregacion'
  | 'humedad-moho'
  | 'defect-rate'
  | 'estandarizacion-tecnica'
  | 'sgc-certificacion';

export type SlaBucket =
  | 'Cerrado'
  | 'Vencido'
  | 'Riesgo (≤15d)'
  | 'Próximo (16–30d)'
  | 'En plazo (>30d)';

export interface DocumentMetadata {
  title: string;
  issuedBy: string;
  code: string;
  version: string;
  documentDate: string; // DD/MM/YYYY
  page: string;
  auditOrigin: string;
  client: string;
  auditors: string;
  standard: string;
  plantCode: string;
  reportReference: string;
  auditStartDate: string; // YYYY-MM-DD
  auditCloseDate: string; // YYYY-MM-DD
}

export interface CorrectiveStep {
  id: string;
  order: number;
  text: string;
  completed: boolean;
  verifiedByEmail?: string;
  verifiedAt?: string;
}

export interface EvidenceItem {
  id: string;
  label: string;
  verified: boolean;
  verifiedByEmail?: string;
  verifiedAt?: string;
}

export interface TabletUserSession {
  email: string;
  name: string;
  authSource: 'microsoft365' | 'tablet-local';
}

export interface Finding {
  id: string;
  number: number; // N.º (1..16)
  code: string; // C1, D17, etc.
  section: TqeSectionCode;
  origin: string;
  client: string;
  auditors: string;
  standard: string;
  startDate: string; // YYYY-MM-DD
  closeDate: string; // YYYY-MM-DD
  issueDate: string; // YYYY-MM-DD
  type: FindingType;
  criticality: Criticality;
  description: string;
  areaRaw: string;
  areaNormalized: string;
  areaOwners: string[];
  rootCause: string;
  rootCauseValidated: boolean;
  immediateAction: string;
  correctiveSteps: CorrectiveStep[];
  trackingNote: string; // Columna 16 del CSV original
  extraNote: string; // Columna 23 del CSV original
  planOwners: string[];
  dueDate: string; // YYYY-MM-DD
  followUpDate: string; // YYYY-MM-DD or ''
  status: FindingStatus;
  observationRaw: string;
  pdfPages: string;
  suggestedEvidenceRaw: string;
  evidenceItems: EvidenceItem[];
  clusterId: SystemicClusterId;
  relatedCodes: string[];
  updatedByEmail?: string;
  updatedByName?: string;
  updatedAt?: string;
}

export interface DescriptiveStats {
  count: number;
  min: number;
  max: number;
  mean: number;
  median: number;
  q1: number;
  q3: number;
  iqr: number;
  stdDev: number;
  cv: number; // Coefficient of variation (%)
  skewness: number;
}

export interface ParetoItem {
  key: string;
  label: string;
  count: number;
  criticalCount: number;
  sharePct: number;
  cumulativePct: number;
  isVitalFew: boolean;
}

export interface OwnerLoadMetrics {
  owner: string;
  asPlanOwnerCount: number;
  asAreaOwnerCount: number;
  criticalCount: number;
  shortTermCount: number; // ≤ 65 days plazo
  avgPlazoDays: number;
  stepsCompleted: number;
  stepsTotal: number;
  stepCompletionPct: number;
  riskScore: number; // 0..100
  codes: string[];
}

export interface ClusterAnalysis {
  id: SystemicClusterId;
  name: string;
  shortName: string;
  diagnosis: string;
  recommendation: string;
  findingCodes: string[];
  count: number;
  sharePct: number;
  criticalCount: number;
  avgPlazoDays: number;
  completionPct: number;
}

export interface FindingComputedMetrics {
  findingId: string;
  plazoDays: number; // issueDate -> dueDate
  daysRemaining: number; // referenceDate -> dueDate
  slaBucket: SlaBucket;
  stepCompletionPct: number;
  evidenceCompletionPct: number;
  readinessPct: number;
  riskScore: number; // 0..100
  wave: 'Ola 1 · Operativa' | 'Ola 2 · Estructural / CAPEX';
}

export interface AnalyticsSnapshot {
  referenceDate: string;
  totalFindings: number;
  criticalCount: number;
  nonCriticalCount: number;
  criticalPct: number;
  closedCount: number;
  inProgressCount: number;
  inVerificationCount: number;
  pendingCount: number;
  rootCauseValidatedCount: number;
  rootCausePendingPct: number;
  totalSteps: number;
  completedSteps: number;
  overallStepPct: number;
  totalEvidence: number;
  verifiedEvidence: number;
  overallEvidencePct: number;
  overallReadinessPct: number;
  plazoStats: DescriptiveStats;
  remainingStats: DescriptiveStats;
  wave1Count: number;
  wave2Count: number;
  areaHHI: number; // 0..10000
  ownerHHI: number; // 0..10000
  areaEntropyNormalized: number; // 0..1
  ownerEntropyNormalized: number; // 0..1
  paretoByArea: ParetoItem[];
  paretoBySection: ParetoItem[];
  ownerLoads: OwnerLoadMetrics[];
  clusters: ClusterAnalysis[];
  slaDistribution: Record<SlaBucket, number>;
  byFindingId: Record<string, FindingComputedMetrics>;
  areaOwnerMatrix: {
    areas: string[];
    owners: string[];
    cells: Record<string, { count: number; critical: boolean; codes: string[] }>;
  };
}
