import {
  AnalyticsSnapshot,
  ClusterAnalysis,
  DescriptiveStats,
  Finding,
  FindingComputedMetrics,
  OwnerLoadMetrics,
  ParetoItem,
  SlaBucket,
  SystemicClusterId,
  TqeSectionCode,
} from '@/types/matrix';
import {
  CLUSTER_DEFINITIONS,
  TQE_SECTION_LABELS,
} from '@/lib/data/cmt-sig-mt-11';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function diffDays(fromIso: string, toIso: string): number {
  const from = parseIsoDate(fromIso);
  const to = parseIsoDate(toIso);
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function formatMonthYear(iso: string): string {
  if (!iso) return '—';
  const months = [
    'Ene',
    'Feb',
    'Mar',
    'Abr',
    'May',
    'Jun',
    'Jul',
    'Ago',
    'Sep',
    'Oct',
    'Nov',
    'Dic',
  ];
  const [y, m] = iso.split('-').map(Number);
  return `${months[(m || 1) - 1]} ${y}`;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeDescriptiveStats(values: number[]): DescriptiveStats {
  if (values.length === 0) {
    return {
      count: 0,
      min: 0,
      max: 0,
      mean: 0,
      median: 0,
      q1: 0,
      q3: 0,
      iqr: 0,
      stdDev: 0,
      cv: 0,
      skewness: 0,
    };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((acc, v) => acc + v, 0) / n;
  const variance =
    n > 1
      ? sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1)
      : 0;
  const stdDev = Math.sqrt(variance);
  const q1 = quantile(sorted, 0.25);
  const median = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  const cv = mean !== 0 ? (stdDev / Math.abs(mean)) * 100 : 0;

  let skewness = 0;
  if (n > 2 && stdDev > 0) {
    const m3 =
      sorted.reduce((acc, v) => acc + ((v - mean) / stdDev) ** 3, 0) *
      (n / ((n - 1) * (n - 2)));
    skewness = m3;
  }

  return {
    count: n,
    min: sorted[0],
    max: sorted[n - 1],
    mean,
    median,
    q1,
    q3,
    iqr,
    stdDev,
    cv,
    skewness,
  };
}

/** Herfindahl-Hirschman Index (0..10000): >2500 indicates high concentration */
export function computeHHI(counts: number[]): number {
  const total = counts.reduce((acc, c) => acc + c, 0);
  if (total === 0) return 0;
  return counts.reduce((acc, c) => {
    const sharePct = (c / total) * 100;
    return acc + sharePct * sharePct;
  }, 0);
}

/** Normalized Shannon Entropy (0..1): closer to 0 = high concentration, closer to 1 = uniform */
export function computeNormalizedEntropy(counts: number[]): number {
  const nonZero = counts.filter((c) => c > 0);
  if (nonZero.length <= 1) return 0;
  const total = nonZero.reduce((acc, c) => acc + c, 0);
  const entropy = -nonZero.reduce((acc, c) => {
    const p = c / total;
    return acc + p * Math.log2(p);
  }, 0);
  return entropy / Math.log2(nonZero.length);
}

function classifySla(status: Finding['status'], daysRemaining: number): SlaBucket {
  if (status === 'Cerrado') return 'Cerrado';
  if (daysRemaining < 0) return 'Vencido';
  if (daysRemaining <= 15) return 'Riesgo (≤15d)';
  if (daysRemaining <= 30) return 'Próximo (16–30d)';
  return 'En plazo (>30d)';
}

function computeFindingRisk(
  finding: Finding,
  daysRemaining: number,
  stepCompletionPct: number
): number {
  if (finding.status === 'Cerrado') return 0;
  // Criticality: 0..40
  const critScore = finding.criticality === 'Crítico' ? 40 : 15;
  // Urgency based on remaining days: 0..30
  let urgencyScore = 5;
  if (daysRemaining < 0) urgencyScore = 30;
  else if (daysRemaining <= 10) urgencyScore = 27;
  else if (daysRemaining <= 20) urgencyScore = 22;
  else if (daysRemaining <= 35) urgencyScore = 17;
  else if (daysRemaining <= 60) urgencyScore = 12;
  else urgencyScore = 6;
  // Root cause unvalidated penalty: 0..15
  const rcPenalty = finding.rootCauseValidated ? 0 : 15;
  // Incomplete steps penalty: 0..15
  const stepPenalty = ((100 - stepCompletionPct) / 100) * 15;
  return Math.min(100, Math.round(critScore + urgencyScore + rcPenalty + stepPenalty));
}

function buildPareto(
  entries: Array<{ key: string; label: string; count: number; criticalCount: number }>
): ParetoItem[] {
  const total = entries.reduce((acc, e) => acc + e.count, 0);
  const sorted = [...entries].sort((a, b) => b.count - a.count || b.criticalCount - a.criticalCount);
  let running = 0;
  return sorted.map((item) => {
    const sharePct = total > 0 ? (item.count / total) * 100 : 0;
    const prevCum = running;
    running += sharePct;
    return {
      ...item,
      sharePct,
      cumulativePct: Math.min(100, running),
      isVitalFew: prevCum < 80,
    };
  });
}

export function computeAnalyticsSnapshot(
  findings: Finding[],
  referenceDate: string
): AnalyticsSnapshot {
  const byFindingId: Record<string, FindingComputedMetrics> = {};
  const plazos: number[] = [];
  const remainings: number[] = [];

  const slaDistribution: Record<SlaBucket, number> = {
    Cerrado: 0,
    Vencido: 0,
    'Riesgo (≤15d)': 0,
    'Próximo (16–30d)': 0,
    'En plazo (>30d)': 0,
  };

  let criticalCount = 0;
  let closedCount = 0;
  let inProgressCount = 0;
  let inVerificationCount = 0;
  let pendingCount = 0;
  let rootCauseValidatedCount = 0;
  let totalSteps = 0;
  let completedSteps = 0;
  let totalEvidence = 0;
  let verifiedEvidence = 0;
  let readinessSum = 0;
  let wave1Count = 0;
  let wave2Count = 0;

  for (const f of findings) {
    if (f.criticality === 'Crítico') criticalCount++;
    if (f.status === 'Cerrado') closedCount++;
    else if (f.status === 'En proceso') inProgressCount++;
    else if (f.status === 'En verificación') inVerificationCount++;
    else pendingCount++;

    if (f.rootCauseValidated) rootCauseValidatedCount++;

    const fStepsTotal = f.correctiveSteps.length;
    const fStepsDone = f.correctiveSteps.filter((s) => s.completed).length;
    totalSteps += fStepsTotal;
    completedSteps += fStepsDone;
    const stepCompletionPct =
      fStepsTotal > 0 ? (fStepsDone / fStepsTotal) * 100 : 0;

    const fEvTotal = f.evidenceItems.length;
    const fEvDone = f.evidenceItems.filter((e) => e.verified).length;
    totalEvidence += fEvTotal;
    verifiedEvidence += fEvDone;
    const evidenceCompletionPct = fEvTotal > 0 ? (fEvDone / fEvTotal) * 100 : 0;

    // Audit Readiness Score: 20% Root Cause + 40% Corrective Steps + 30% Evidence + 10% Closure
    const statusWeight =
      f.status === 'Cerrado' ? 10 : f.status === 'En verificación' ? 6 : f.status === 'En proceso' ? 2 : 0;
    const readinessPct = Math.round(
      (f.rootCauseValidated ? 20 : 0) +
        stepCompletionPct * 0.4 +
        evidenceCompletionPct * 0.3 +
        statusWeight
    );
    readinessSum += readinessPct;

    const plazoDays = diffDays(f.issueDate, f.dueDate);
    const daysRemaining = diffDays(referenceDate, f.dueDate);
    plazos.push(plazoDays);
    remainings.push(daysRemaining);

    const wave =
      plazoDays <= 100 ? 'Ola 1 · Operativa' : 'Ola 2 · Estructural / CAPEX';
    if (plazoDays <= 100) wave1Count++;
    else wave2Count++;

    const slaBucket = classifySla(f.status, daysRemaining);
    slaDistribution[slaBucket]++;

    const riskScore = computeFindingRisk(f, daysRemaining, stepCompletionPct);

    byFindingId[f.id] = {
      findingId: f.id,
      plazoDays,
      daysRemaining,
      slaBucket,
      stepCompletionPct,
      evidenceCompletionPct,
      readinessPct,
      riskScore,
      wave,
    };
  }

  // Pareto by Area
  const areaMap = new Map<string, { count: number; criticalCount: number }>();
  for (const f of findings) {
    const prev = areaMap.get(f.areaNormalized) || { count: 0, criticalCount: 0 };
    areaMap.set(f.areaNormalized, {
      count: prev.count + 1,
      criticalCount: prev.criticalCount + (f.criticality === 'Crítico' ? 1 : 0),
    });
  }
  const paretoByArea = buildPareto(
    Array.from(areaMap.entries()).map(([key, v]) => ({
      key,
      label: key,
      count: v.count,
      criticalCount: v.criticalCount,
    }))
  );

  // Pareto by TQE Section
  const sectionMap = new Map<TqeSectionCode, { count: number; criticalCount: number }>();
  for (const f of findings) {
    const prev = sectionMap.get(f.section) || { count: 0, criticalCount: 0 };
    sectionMap.set(f.section, {
      count: prev.count + 1,
      criticalCount: prev.criticalCount + (f.criticality === 'Crítico' ? 1 : 0),
    });
  }
  const paretoBySection = buildPareto(
    Array.from(sectionMap.entries()).map(([key, v]) => ({
      key,
      label: TQE_SECTION_LABELS[key] || `Sección ${key}`,
      count: v.count,
      criticalCount: v.criticalCount,
    }))
  );

  // Owner Workload Analysis (Plan Owners & Area Owners)
  const ownerMap = new Map<
    string,
    {
      planFindings: Finding[];
      areaCount: number;
    }
  >();

  for (const f of findings) {
    for (const owner of f.planOwners) {
      const prev = ownerMap.get(owner) || { planFindings: [], areaCount: 0 };
      prev.planFindings.push(f);
      ownerMap.set(owner, prev);
    }
    for (const areaOwner of f.areaOwners) {
      const prev = ownerMap.get(areaOwner) || { planFindings: [], areaCount: 0 };
      prev.areaCount += 1;
      ownerMap.set(areaOwner, prev);
    }
  }

  const ownerLoads: OwnerLoadMetrics[] = Array.from(ownerMap.entries())
    .map(([owner, data]) => {
      const pf = data.planFindings;
      const critCount = pf.filter((f) => f.criticality === 'Crítico').length;
      const shortTermCount = pf.filter(
        (f) => (byFindingId[f.id]?.plazoDays ?? 999) <= 65
      ).length;
      const avgPlazoDays =
        pf.length > 0
          ? pf.reduce((acc, f) => acc + (byFindingId[f.id]?.plazoDays ?? 0), 0) /
            pf.length
          : 0;
      const stepsTotal = pf.reduce((acc, f) => acc + f.correctiveSteps.length, 0);
      const stepsCompleted = pf.reduce(
        (acc, f) => acc + f.correctiveSteps.filter((s) => s.completed).length,
        0
      );
      const stepCompletionPct =
        stepsTotal > 0 ? (stepsCompleted / stepsTotal) * 100 : 0;
      const avgRisk =
        pf.length > 0
          ? pf.reduce((acc, f) => acc + (byFindingId[f.id]?.riskScore ?? 0), 0) /
            pf.length
          : 0;
      // Amplify owner risk by volume load factor
      const riskScore = Math.min(
        100,
        Math.round(avgRisk * 0.65 + Math.min(35, pf.length * 6.5))
      );

      return {
        owner,
        asPlanOwnerCount: pf.length,
        asAreaOwnerCount: data.areaCount,
        criticalCount: critCount,
        shortTermCount,
        avgPlazoDays,
        stepsCompleted,
        stepsTotal,
        stepCompletionPct,
        riskScore,
        codes: pf.map((f) => f.code),
      };
    })
    .filter((o) => o.asPlanOwnerCount > 0 || o.asAreaOwnerCount > 0)
    .sort(
      (a, b) =>
        b.asPlanOwnerCount - a.asPlanOwnerCount ||
        b.criticalCount - a.criticalCount ||
        b.riskScore - a.riskScore
    );

  // Concentration indices
  const areaCounts = Array.from(areaMap.values()).map((v) => v.count);
  const ownerPlanCounts = ownerLoads
    .filter((o) => o.asPlanOwnerCount > 0)
    .map((o) => o.asPlanOwnerCount);

  // Clusters
  const clusterIds = Object.keys(CLUSTER_DEFINITIONS) as SystemicClusterId[];
  const clusters: ClusterAnalysis[] = clusterIds
    .map((id) => {
      const def = CLUSTER_DEFINITIONS[id];
      const group = findings.filter((f) => f.clusterId === id);
      const count = group.length;
      const sharePct = findings.length > 0 ? (count / findings.length) * 100 : 0;
      const crit = group.filter((f) => f.criticality === 'Crítico').length;
      const avgPlazoDays =
        count > 0
          ? group.reduce((acc, f) => acc + (byFindingId[f.id]?.plazoDays ?? 0), 0) /
            count
          : 0;
      const cStepsTotal = group.reduce(
        (acc, f) => acc + f.correctiveSteps.length,
        0
      );
      const cStepsDone = group.reduce(
        (acc, f) => acc + f.correctiveSteps.filter((s) => s.completed).length,
        0
      );
      const completionPct =
        cStepsTotal > 0 ? (cStepsDone / cStepsTotal) * 100 : 0;
      return {
        id,
        name: def.name,
        shortName: def.shortName,
        diagnosis: def.diagnosis,
        recommendation: def.recommendation,
        findingCodes: group.map((f) => f.code),
        count,
        sharePct,
        criticalCount: crit,
        avgPlazoDays,
        completionPct,
      };
    })
    .sort((a, b) => b.count - a.count);

  // Area x Plan Owner Matrix
  const areas = paretoByArea.map((p) => p.key);
  const owners = ownerLoads
    .filter((o) => o.asPlanOwnerCount > 0)
    .map((o) => o.owner);
  const cells: Record<string, { count: number; critical: boolean; codes: string[] }> =
    {};
  for (const f of findings) {
    for (const owner of f.planOwners) {
      const key = `${f.areaNormalized}__${owner}`;
      const prev = cells[key] || { count: 0, critical: false, codes: [] };
      prev.count += 1;
      if (f.criticality === 'Crítico') prev.critical = true;
      prev.codes.push(f.code);
      cells[key] = prev;
    }
  }

  const totalFindings = findings.length;

  return {
    referenceDate,
    totalFindings,
    criticalCount,
    nonCriticalCount: totalFindings - criticalCount,
    criticalPct: totalFindings > 0 ? (criticalCount / totalFindings) * 100 : 0,
    closedCount,
    inProgressCount,
    inVerificationCount,
    pendingCount,
    rootCauseValidatedCount,
    rootCausePendingPct:
      totalFindings > 0
        ? ((totalFindings - rootCauseValidatedCount) / totalFindings) * 100
        : 0,
    totalSteps,
    completedSteps,
    overallStepPct: totalSteps > 0 ? (completedSteps / totalSteps) * 100 : 0,
    totalEvidence,
    verifiedEvidence,
    overallEvidencePct:
      totalEvidence > 0 ? (verifiedEvidence / totalEvidence) * 100 : 0,
    overallReadinessPct:
      totalFindings > 0 ? Math.round(readinessSum / totalFindings) : 0,
    plazoStats: computeDescriptiveStats(plazos),
    remainingStats: computeDescriptiveStats(remainings),
    wave1Count,
    wave2Count,
    areaHHI: Math.round(computeHHI(areaCounts)),
    ownerHHI: Math.round(computeHHI(ownerPlanCounts)),
    areaEntropyNormalized: computeNormalizedEntropy(areaCounts),
    ownerEntropyNormalized: computeNormalizedEntropy(ownerPlanCounts),
    paretoByArea,
    paretoBySection,
    ownerLoads,
    clusters,
    slaDistribution,
    byFindingId,
    areaOwnerMatrix: {
      areas,
      owners,
      cells,
    },
  };
}
