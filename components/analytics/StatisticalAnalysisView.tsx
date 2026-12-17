'use client';

import React, { useMemo, useState } from 'react';
import {
  AnalyticsSnapshot,
  Finding,
  ParetoItem,
  SlaBucket,
} from '@/types/matrix';
import {
  diffDays,
  formatShortDate,
  parseIsoDate,
} from '@/lib/analytics/statistics';

interface StatisticalAnalysisViewProps {
  findings: Finding[];
  analytics: AnalyticsSnapshot;
  referenceDate: string;
  onChangeReferenceDate: (iso: string) => void;
  onSelectFinding: (id: string) => void;
  onSelectByCode: (code: string) => void;
}

const SLIDER_START_ISO = '2026-11-05';
const SLIDER_END_ISO = '2027-07-01';
const TOTAL_SLIDER_DAYS = diffDays(SLIDER_START_ISO, SLIDER_END_ISO);

function addDaysIso(baseIso: string, days: number): string {
  const dt = parseIsoDate(baseIso);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function StatisticalAnalysisView({
  findings,
  analytics,
  referenceDate,
  onChangeReferenceDate,
  onSelectFinding,
  onSelectByCode,
}: StatisticalAnalysisViewProps) {
  const [paretoMode, setParetoMode] = useState<'area' | 'section'>('area');
  const [hoveredParetoKey, setHoveredParetoKey] = useState<string | null>(null);
  const [hoveredFindingId, setHoveredFindingId] = useState<string | null>(null);

  const sliderValue = Math.max(
    0,
    Math.min(TOTAL_SLIDER_DAYS, diffDays(SLIDER_START_ISO, referenceDate))
  );

  const activePareto: ParetoItem[] =
    paretoMode === 'area' ? analytics.paretoByArea : analytics.paretoBySection;

  // Build cumulative expiration curve data (sorted unique due dates)
  const cumulativeCurve = useMemo(() => {
    const sorted = [...findings].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const points: Array<{ date: string; dayOffset: number; cumulative: number; pct: number; codes: string[] }> = [
      { date: SLIDER_START_ISO, dayOffset: 0, cumulative: 0, pct: 0, codes: [] },
    ];
    let acc = 0;
    const byDate = new Map<string, string[]>();
    for (const f of sorted) {
      const list = byDate.get(f.dueDate) || [];
      list.push(f.code);
      byDate.set(f.dueDate, list);
    }
    for (const [date, codes] of byDate.entries()) {
      acc += codes.length;
      points.push({
        date,
        dayOffset: diffDays(SLIDER_START_ISO, date),
        cumulative: acc,
        pct: findings.length > 0 ? (acc / findings.length) * 100 : 0,
        codes,
      });
    }
    return points;
  }, [findings]);

  const slaOrder: SlaBucket[] = [
    'Vencido',
    'Riesgo (≤15d)',
    'Próximo (16–30d)',
    'En plazo (>30d)',
    'Cerrado',
  ];

  const { plazoStats } = analytics;
  const maxAxisDays = Math.max(240, Math.ceil((plazoStats.max + 15) / 20) * 20);

  return (
    <div className="space-y-12">
      {/* SECTION 01: Simulador de Corte Temporal y Curva Acumulada de Vencimientos */}
      <section className="border-b border-[#E5E5E0] pb-10">
        <SectionHeader
          num="01"
          title="Simulador de Riesgo SLA y Curva Acumulada de Vencimientos"
          subtitle="Deslice la fecha de corte para evaluar la exposición operativa ante incumplimientos y observar la concentración bimodal de plazos."
        />

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Interactive Scrubber & SLA Breakdown */}
          <div className="space-y-5 lg:col-span-5">
            <div className="border border-[#111111] p-5">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[10px] tracking-[0.06em] text-[#84847E] uppercase">
                  Fecha de Corte Evaluada
                </span>
                <span className="font-mono text-[20px] font-medium tabular-nums text-[#111111]">
                  {formatShortDate(referenceDate)}
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={TOTAL_SLIDER_DAYS}
                value={sliderValue}
                onChange={(e) =>
                  onChangeReferenceDate(
                    addDaysIso(SLIDER_START_ISO, Number(e.target.value))
                  )
                }
                className="swiss-slider mt-4 w-full"
                aria-label="Fecha de corte de evaluación SLA"
              />

              <div className="mt-1 flex justify-between font-mono text-[10px] text-[#84847E]">
                <span>05/11/2026</span>
                <span>01/03/2027</span>
                <span>01/07/2027</span>
              </div>

              {/* Preset Cutoffs */}
              <div className="mt-4 flex flex-wrap gap-1.5">
                {[
                  { label: 'Hoy (16/12/26)', iso: '2026-12-16' },
                  { label: 'Cierre Dic (31/12/26)', iso: '2026-12-31' },
                  { label: 'Post-Críticos (17/01/27)', iso: '2027-01-17' },
                  { label: 'Fin Ola 1 (05/02/27)', iso: '2027-02-05' },
                ].map((p) => (
                  <button
                    key={p.iso}
                    type="button"
                    onClick={() => onChangeReferenceDate(p.iso)}
                    className={`border px-2 py-1 font-mono text-[10px] transition-colors ${
                      referenceDate === p.iso
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : 'border-[#E5E5E0] text-[#52524E] hover:border-[#111111]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* SLA Distribution Hairline Table */}
            <div className="divide-y divide-[#E5E5E0] border-t border-b border-[#E5E5E0]">
              {slaOrder.map((bucket) => {
                const count = analytics.slaDistribution[bucket] || 0;
                const pct =
                  analytics.totalFindings > 0
                    ? (count / analytics.totalFindings) * 100
                    : 0;
                const barColor =
                  bucket === 'Vencido'
                    ? '#C8281C'
                    : bucket === 'Riesgo (≤15d)'
                    ? '#9A6700'
                    : bucket === 'Cerrado'
                    ? '#17603B'
                    : '#111111';

                return (
                  <div
                    key={bucket}
                    className="flex items-center justify-between gap-4 py-2.5 text-[12.5px]"
                  >
                    <span className="w-36 font-mono text-[11px] text-[#111111]">
                      {bucket}
                    </span>
                    <div className="h-1.5 flex-1 bg-[#F3F3EF]">
                      <div
                        className="h-1.5 transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                      />
                    </div>
                    <span className="w-20 text-right font-mono text-[11.5px] tabular-nums text-[#111111]">
                      {count}{' '}
                      <span className="text-[#84847E]">({pct.toFixed(0)}%)</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Cumulative Expiration Step-Curve SVG */}
          <div className="lg:col-span-7">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[10px] tracking-[0.06em] text-[#84847E] uppercase">
                Curva Acumulada de Vencimientos (% de la Matriz)
              </span>
              <span className="font-mono text-[11px] text-[#111111]">
                Ola 1 (≤100d): <strong>{analytics.wave1Count}</strong> ({((analytics.wave1Count / Math.max(1, analytics.totalFindings)) * 100).toFixed(1)}%) · Ola 2: <strong>{analytics.wave2Count}</strong>
              </span>
            </div>

            <div className="mt-3 border border-[#E5E5E0] bg-white p-4">
              <svg
                viewBox="0 0 640 245"
                className="h-auto w-full"
                role="img"
                aria-label="Curva acumulada de vencimientos de hallazgos"
              >
                {/* Horizontal gridlines */}
                {[0, 25, 50, 75, 100].map((pct) => {
                  const y = 200 - (pct / 100) * 170;
                  return (
                    <g key={pct}>
                      <line
                        x1={46}
                        y1={y}
                        x2={618}
                        y2={y}
                        stroke={pct === 0 ? '#111111' : '#ECECE8'}
                        strokeWidth={1}
                      />
                      <text
                        x={38}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-[#84847E] font-mono text-[9.5px]"
                      >
                        {pct}%
                      </text>
                    </g>
                  );
                })}

                {/* Wave 1 vs Wave 2 subtle demarcation at day 100 */}
                {(() => {
                  const xWave = 46 + (100 / TOTAL_SLIDER_DAYS) * 572;
                  return (
                    <g>
                      <line
                        x1={xWave}
                        y1={24}
                        x2={xWave}
                        y2={200}
                        stroke="#D4D4CE"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={xWave - 6}
                        y={22}
                        textAnchor="end"
                        className="fill-[#84847E] font-mono text-[9px]"
                      >
                        OLA 1 OPERATIVA (81,3%)
                      </text>
                      <text
                        x={xWave + 6}
                        y={22}
                        textAnchor="start"
                        className="fill-[#84847E] font-mono text-[9px]"
                      >
                        OLA 2 CAPEX/ISO (18,8%)
                      </text>
                    </g>
                  );
                })()}

                {/* Step curve path */}
                {(() => {
                  let d = '';
                  cumulativeCurve.forEach((pt, i) => {
                    const x = 46 + (pt.dayOffset / TOTAL_SLIDER_DAYS) * 572;
                    const y = 200 - (pt.pct / 100) * 170;
                    if (i === 0) {
                      d += `M ${x} ${y}`;
                    } else {
                      const prevY =
                        200 - (cumulativeCurve[i - 1].pct / 100) * 170;
                      d += ` L ${x} ${prevY} L ${x} ${y}`;
                    }
                  });
                  const lastPt = cumulativeCurve[cumulativeCurve.length - 1];
                  if (lastPt) {
                    const lastY = 200 - (lastPt.pct / 100) * 170;
                    d += ` L 618 ${lastY}`;
                  }
                  return (
                    <path
                      d={d}
                      fill="none"
                      stroke="#111111"
                      strokeWidth={1.75}
                    />
                  );
                })()}

                {/* Milestone points */}
                {cumulativeCurve.slice(1).map((pt) => {
                  const x = 46 + (pt.dayOffset / TOTAL_SLIDER_DAYS) * 572;
                  const y = 200 - (pt.pct / 100) * 170;
                  const hasCritical =
                    pt.codes.includes('C17') || pt.codes.includes('D17');
                  return (
                    <g key={pt.date}>
                      <circle
                        cx={x}
                        cy={y}
                        r={hasCritical ? 4.5 : 3}
                        fill={hasCritical ? '#C8281C' : '#111111'}
                      />
                      <text
                        x={x}
                        y={y - 8}
                        textAnchor="middle"
                        className={`font-mono text-[8.5px] ${
                          hasCritical ? 'fill-[#C8281C] font-semibold' : 'fill-[#52524E]'
                        }`}
                      >
                        {pt.codes.join(',')}
                      </text>
                    </g>
                  );
                })}

                {/* Movable Reference Date Vertical Cursor */}
                {(() => {
                  const xCur = 46 + (sliderValue / TOTAL_SLIDER_DAYS) * 572;
                  return (
                    <g>
                      <line
                        x1={xCur}
                        y1={28}
                        x2={xCur}
                        y2={204}
                        stroke="#C8281C"
                        strokeWidth={1.25}
                        strokeDasharray="2 2"
                      />
                      <rect
                        x={Math.min(542, Math.max(46, xCur - 36))}
                        y={208}
                        width={72}
                        height={18}
                        fill="#C8281C"
                      />
                      <text
                        x={Math.min(578, Math.max(82, xCur))}
                        y={220}
                        textAnchor="middle"
                        className="fill-white font-mono text-[9px]"
                      >
                        {formatShortDate(referenceDate)}
                      </text>
                    </g>
                  );
                })()}

                {/* Month ticks */}
                {[
                  { label: 'Nov 26', iso: '2026-11-05' },
                  { label: 'Dic 26', iso: '2026-12-01' },
                  { label: 'Ene 27', iso: '2027-01-01' },
                  { label: 'Feb 27', iso: '2027-02-01' },
                  { label: 'Abr 27', iso: '2027-04-01' },
                  { label: 'Jun 27', iso: '2027-06-01' },
                ].map((m) => {
                  const x =
                    46 +
                    (diffDays(SLIDER_START_ISO, m.iso) / TOTAL_SLIDER_DAYS) *
                      572;
                  return (
                    <text
                      key={m.iso}
                      x={x}
                      y={238}
                      textAnchor="middle"
                      className="fill-[#84847E] font-mono text-[9.5px]"
                    >
                      {m.label}
                    </text>
                  );
                })}
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 02: Estadística Descriptiva de Plazos + Box-Plot / Strip-Plot */}
      <section className="border-b border-[#E5E5E0] pb-10">
        <SectionHeader
          num="02"
          title="Distribución Estadística de Plazos e Índices de Concentración"
          subtitle="Análisis cuantitativo de dispersión temporal (Tukey Box-Plot + observaciones individuales) y métricas de concentración organizacional (HHI y Entropía de Shannon)."
        />

        {/* Descriptive Statistics Ledger */}
        <div className="mt-6 grid grid-cols-2 border border-[#E5E5E0] sm:grid-cols-4 lg:grid-cols-8">
          <StatBox label="Media (x̄)" value={`${plazoStats.mean.toFixed(1)}d`} />
          <StatBox label="Mediana (Q2)" value={`${plazoStats.median.toFixed(1)}d`} />
          <StatBox label="Desv. Est. (s)" value={`${plazoStats.stdDev.toFixed(1)}d`} />
          <StatBox label="IQR (Q3−Q1)" value={`${plazoStats.iqr.toFixed(1)}d`} />
          <StatBox label="Coef. Var (CV)" value={`${plazoStats.cv.toFixed(1)}%`} />
          <StatBox label="Asimetría (g₁)" value={`+${plazoStats.skewness.toFixed(2)}`} />
          <StatBox
            label="HHI Áreas"
            value={String(analytics.areaHHI)}
            sub={`H' = ${analytics.areaEntropyNormalized.toFixed(2)}`}
          />
          <StatBox
            label="HHI Responsables"
            value={String(analytics.ownerHHI)}
            sub={`H' = ${analytics.ownerEntropyNormalized.toFixed(2)}`}
            isLast
          />
        </div>

        {/* Box-Plot + Interactive Strip-Plot SVG */}
        <div className="mt-6 border border-[#E5E5E0] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] tracking-[0.06em] text-[#84847E] uppercase">
              Tukey Box-Plot + Dispersión Individual de Plazos (días desde emisión 05/11/2026) — Clic en cualquier punto para abrir ficha
            </span>
            <div className="flex items-center gap-4 font-mono text-[10px] text-[#52524E]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#C8281C]" /> Crítico
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#111111]" /> No crítico
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rotate-45 border border-[#111111] bg-white" /> Media x̄
              </span>
            </div>
          </div>

          <svg
            viewBox="0 0 880 190"
            className="mt-4 h-auto w-full"
            role="img"
            aria-label="Diagrama de caja y dispersión de plazos en días"
          >
            {/* Axis baseline and ticks */}
            {(() => {
              const xOf = (d: number) => 40 + (d / maxAxisDays) * 810;
              const ticks = [0, 30, 60, 90, 120, 150, 180, 210, 240];

              // Group findings with identical plazo to vertically jitter labels cleanly
              const grouped = new Map<number, Finding[]>();
              findings.forEach((f) => {
                const p = analytics.byFindingId[f.id]?.plazoDays ?? 0;
                const list = grouped.get(p) || [];
                list.push(f);
                grouped.set(p, list);
              });

              const q1X = xOf(plazoStats.q1);
              const medX = xOf(plazoStats.median);
              const q3X = xOf(plazoStats.q3);
              const minX = xOf(plazoStats.min);
              const maxX = xOf(plazoStats.max);
              const meanX = xOf(plazoStats.mean);

              return (
                <>
                  {/* Vertical Gridlines */}
                  {ticks.map((t) => {
                    const x = xOf(t);
                    return (
                      <g key={t}>
                        <line
                          x1={x}
                          y1={16}
                          x2={x}
                          y2={156}
                          stroke="#F0F0EC"
                          strokeWidth={1}
                        />
                        <text
                          x={x}
                          y={174}
                          textAnchor="middle"
                          className="fill-[#84847E] font-mono text-[10px]"
                        >
                          {t}d
                        </text>
                      </g>
                    );
                  })}

                  {/* Box-Plot Whiskers & Box */}
                  <line
                    x1={minX}
                    y1={46}
                    x2={q1X}
                    y2={46}
                    stroke="#111111"
                    strokeWidth={1.25}
                  />
                  <line
                    x1={q3X}
                    y1={46}
                    x2={maxX}
                    y2={46}
                    stroke="#111111"
                    strokeWidth={1.25}
                    strokeDasharray="3 3"
                  />
                  <line x1={minX} y1={36} x2={minX} y2={56} stroke="#111111" strokeWidth={1.25} />
                  <line x1={maxX} y1={36} x2={maxX} y2={56} stroke="#111111" strokeWidth={1.25} />
                  {/* IQR Box */}
                  <rect
                    x={q1X}
                    y={32}
                    width={Math.max(2, q3X - q1X)}
                    height={28}
                    fill="#F8F8F6"
                    stroke="#111111"
                    strokeWidth={1.5}
                  />
                  {/* Median line */}
                  <line
                    x1={medX}
                    y1={32}
                    x2={medX}
                    y2={60}
                    stroke="#111111"
                    strokeWidth={2.5}
                  />
                  {/* Mean diamond */}
                  <polygon
                    points={`${meanX},40 ${meanX + 6},46 ${meanX},52 ${meanX - 6},46`}
                    fill="#FFFFFF"
                    stroke="#111111"
                    strokeWidth={1.5}
                  />

                  {/* Labels for quartiles */}
                  <text x={minX} y={22} textAnchor="middle" className="fill-[#84847E] font-mono text-[9px]">
                    Mín {plazoStats.min}d
                  </text>
                  <text x={medX} y={22} textAnchor="middle" className="fill-[#111111] font-mono text-[9.5px] font-medium">
                    Med {plazoStats.median.toFixed(0)}d
                  </text>
                  <text x={meanX + 18} y={73} textAnchor="middle" className="fill-[#52524E] font-mono text-[9px]">
                    x̄ {plazoStats.mean.toFixed(1)}d
                  </text>
                  <text x={maxX} y={22} textAnchor="middle" className="fill-[#84847E] font-mono text-[9px]">
                    Máx {plazoStats.max}d
                  </text>

                  {/* Strip-plot Axis */}
                  <line x1={40} y1={156} x2={850} y2={156} stroke="#111111" strokeWidth={1} />

                  {/* Individual Finding Points stacked cleanly per deadline */}
                  {Array.from(grouped.entries()).map(([plazo, items]) => {
                    const x = xOf(plazo);
                    return items.map((f, idx) => {
                      const y = 138 - idx * 20;
                      const isCrit = f.criticality === 'Crítico';
                      const isHov = hoveredFindingId === f.id;
                      return (
                        <g
                          key={f.id}
                          onClick={() => onSelectFinding(f.id)}
                          onMouseEnter={() => setHoveredFindingId(f.id)}
                          onMouseLeave={() => setHoveredFindingId(null)}
                          className="cursor-pointer"
                        >
                          <circle
                            cx={x}
                            cy={y}
                            r={isHov ? 6 : isCrit ? 5 : 4}
                            fill={isCrit ? '#C8281C' : '#111111'}
                          />
                          <text
                            x={x + 8}
                            y={y + 3.5}
                            className={`font-mono text-[9.5px] ${
                              isCrit
                                ? 'fill-[#C8281C] font-semibold'
                                : 'fill-[#111111]'
                            }`}
                          >
                            {f.code}
                          </text>
                        </g>
                      );
                    });
                  })}
                </>
              );
            })()}
          </svg>

          <p className="mt-3 border-t border-[#E5E5E0] pt-3 text-[12.5px] leading-relaxed text-[#52524E]">
            <strong className="text-[#111111]">Lectura estadística:</strong> La asimetría positiva fuerte (
            <span className="font-mono text-[#111111]">g₁ = +{plazoStats.skewness.toFixed(2)}</span>,{' '}
            <span className="font-mono text-[#111111]">CV = {plazoStats.cv.toFixed(1)}%</span>) confirma una{' '}
            <strong className="text-[#111111]">estructura bimodal</strong>: el 81,3% de los hallazgos ({analytics.wave1Count} NC, incluidos ambos críticos{' '}
            <span className="font-mono text-[#C8281C]">D17</span> y{' '}
            <span className="font-mono text-[#C8281C]">C17</span>) se comprime entre 46 y 91 días (Ola Operativa), mientras solo 3 proyectos de inversión/certificación (
            <span className="font-mono text-[#111111]">D2, C3, C18</span>) empujan la media a{' '}
            <span className="font-mono text-[#111111]">{plazoStats.mean.toFixed(1)} días</span> frente a una mediana de{' '}
            <span className="font-mono text-[#111111]">{plazoStats.median.toFixed(1)} días</span>.
          </p>
        </div>
      </section>

      {/* SECTION 03: Diagrama de Pareto 80/20 */}
      <section className="border-b border-[#E5E5E0] pb-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <SectionHeader
            num="03"
            title="Análisis de Pareto (Regla 80/20)"
            subtitle="Identificación de los pocos vitales que explican el 80% de las No Conformidades de la auditoría TQE."
          />
          <div className="flex border border-[#111111]">
            <button
              type="button"
              onClick={() => setParetoMode('area')}
              className={`px-3 py-1.5 font-mono text-[11px] uppercase transition-colors ${
                paretoMode === 'area'
                  ? 'bg-[#111111] text-white'
                  : 'bg-white text-[#111111] hover:bg-[#F3F3EF]'
              }`}
            >
              Por Área
            </button>
            <button
              type="button"
              onClick={() => setParetoMode('section')}
              className={`px-3 py-1.5 font-mono text-[11px] uppercase transition-colors ${
                paretoMode === 'section'
                  ? 'bg-[#111111] text-white'
                  : 'bg-white text-[#111111] hover:bg-[#F3F3EF]'
              }`}
            >
              Por Sección TQE
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* SVG Pareto Chart */}
          <div className="border border-[#E5E5E0] bg-white p-4 lg:col-span-7">
            <svg
              viewBox="0 0 640 270"
              className="h-auto w-full"
              role="img"
              aria-label="Diagrama de Pareto de hallazgos"
            >
              {(() => {
                const maxCount = Math.max(1, ...activePareto.map((p) => p.count));
                const chartLeft = 42;
                const chartRight = 594;
                const chartTop = 26;
                const chartBottom = 205;
                const chartW = chartRight - chartLeft;
                const chartH = chartBottom - chartTop;
                const slotW = chartW / Math.max(1, activePareto.length);
                const barW = Math.min(44, slotW * 0.56);

                // 80% reference line
                const y80 = chartBottom - 0.8 * chartH;

                const linePoints = activePareto.map((item, idx) => {
                  const cx = chartLeft + slotW * idx + slotW / 2;
                  const cy = chartBottom - (item.cumulativePct / 100) * chartH;
                  return { cx, cy, item };
                });

                return (
                  <>
                    {/* Horizontal reference lines */}
                    {[0, 25, 50, 75, 100].map((pct) => {
                      const y = chartBottom - (pct / 100) * chartH;
                      return (
                        <g key={pct}>
                          <line
                            x1={chartLeft}
                            y1={y}
                            x2={chartRight}
                            y2={y}
                            stroke={pct === 0 ? '#111111' : '#F0F0EC'}
                          />
                          <text
                            x={chartRight + 8}
                            y={y + 3}
                            className="fill-[#84847E] font-mono text-[9px]"
                          >
                            {pct}%
                          </text>
                        </g>
                      );
                    })}

                    {/* Left axis count ticks */}
                    {Array.from({ length: maxCount + 1 }, (_, i) => i).map((val) => {
                      const y = chartBottom - (val / maxCount) * chartH;
                      return (
                        <text
                          key={val}
                          x={chartLeft - 8}
                          y={y + 3}
                          textAnchor="end"
                          className="fill-[#84847E] font-mono text-[9px]"
                        >
                          {val}
                        </text>
                      );
                    })}

                    {/* 80% Pareto threshold */}
                    <line
                      x1={chartLeft}
                      y1={y80}
                      x2={chartRight}
                      y2={y80}
                      stroke="#C8281C"
                      strokeWidth={1}
                      strokeDasharray="4 3"
                    />
                    <text
                      x={chartLeft + 4}
                      y={y80 - 5}
                      className="fill-[#C8281C] font-mono text-[8.5px]"
                    >
                      UMBRAL PARETO 80%
                    </text>

                    {/* Bars */}
                    {activePareto.map((item, idx) => {
                      const cx = chartLeft + slotW * idx + slotW / 2;
                      const h = (item.count / maxCount) * chartH;
                      const y = chartBottom - h;
                      const isHov = hoveredParetoKey === item.key;

                      const critH =
                        item.criticalCount > 0
                          ? (item.criticalCount / maxCount) * chartH
                          : 0;

                      const shortLabel =
                        paretoMode === 'section'
                          ? `Sec. ${item.key}`
                          : item.label.length > 12
                          ? item.label.slice(0, 11) + '…'
                          : item.label;

                      return (
                        <g
                          key={item.key}
                          onMouseEnter={() => setHoveredParetoKey(item.key)}
                          onMouseLeave={() => setHoveredParetoKey(null)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={cx - barW / 2}
                            y={y}
                            width={barW}
                            height={h}
                            fill={
                              isHov
                                ? '#111111'
                                : item.isVitalFew
                                ? '#2A2A28'
                                : '#C9C9C2'
                            }
                          />
                          {critH > 0 && (
                            <rect
                              x={cx - barW / 2}
                              y={y}
                              width={barW}
                              height={critH}
                              fill="#C8281C"
                            />
                          )}
                          <text
                            x={cx}
                            y={y - 5}
                            textAnchor="middle"
                            className="fill-[#111111] font-mono text-[9.5px] font-medium"
                          >
                            {item.count}
                          </text>
                          <text
                            x={cx}
                            y={chartBottom + 16}
                            textAnchor="middle"
                            className="fill-[#4E4E4A] font-mono text-[8.5px]"
                          >
                            {shortLabel}
                          </text>
                        </g>
                      );
                    })}

                    {/* Cumulative Curve */}
                    <polyline
                      fill="none"
                      stroke="#111111"
                      strokeWidth={1.5}
                      points={linePoints.map((p) => `${p.cx},${p.cy}`).join(' ')}
                    />
                    {linePoints.map((p) => (
                      <g key={`pt-${p.item.key}`}>
                        <circle
                          cx={p.cx}
                          cy={p.cy}
                          r={3}
                          fill="#FFFFFF"
                          stroke="#111111"
                          strokeWidth={1.5}
                        />
                        <text
                          x={p.cx}
                          y={p.cy - 7}
                          textAnchor="middle"
                          className="fill-[#111111] font-mono text-[8px]"
                        >
                          {p.item.cumulativePct.toFixed(0)}%
                        </text>
                      </g>
                    ))}
                  </>
                );
              })()}
            </svg>
          </div>

          {/* Pareto Tabular Breakdown */}
          <div className="lg:col-span-5">
            <table className="w-full border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#111111] font-mono text-[10px] uppercase text-[#84847E]">
                  <th className="py-2 pr-2">Categoría</th>
                  <th className="py-2 pr-2 text-right">NC</th>
                  <th className="py-2 pr-2 text-right">%</th>
                  <th className="py-2 text-right">Acum.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E0]">
                {activePareto.map((item) => (
                  <tr
                    key={item.key}
                    onMouseEnter={() => setHoveredParetoKey(item.key)}
                    onMouseLeave={() => setHoveredParetoKey(null)}
                    className={`transition-colors ${
                      hoveredParetoKey === item.key ? 'bg-[#F3F3EF]' : ''
                    }`}
                  >
                    <td className="py-2 pr-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 shrink-0 ${
                            item.criticalCount > 0
                              ? 'bg-[#C8281C]'
                              : item.isVitalFew
                              ? 'bg-[#111111]'
                              : 'bg-[#D4D4CE]'
                          }`}
                        />
                        <span className="text-[#111111]">{item.label}</span>
                      </div>
                    </td>
                    <td className="py-2 pr-2 text-right font-mono tabular-nums text-[#111111]">
                      {item.count}
                    </td>
                    <td className="py-2 pr-2 text-right font-mono tabular-nums text-[#52524E]">
                      {item.sharePct.toFixed(1)}%
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums font-medium text-[#111111]">
                      {item.cumulativePct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* SECTION 04: Matriz de Concentración de Carga (Área × Responsable) y Cuellos de Botella */}
      <section className="border-b border-[#E5E5E0] pb-10">
        <SectionHeader
          num="04"
          title="Concentración Operativa y Cuellos de Botella por Responsable"
          subtitle="Cruce matricial Área × Responsable del Plan de Acción e índice compuesto de riesgo operativo (volumen, criticidad, urgencia y avance)."
        />

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Owner Risk & Workload Table */}
          <div className="lg:col-span-6">
            <div className="font-mono text-[10px] tracking-[0.06em] text-[#84847E] uppercase">
              Ranking de Carga (Responsables del Plan de Acción)
            </div>
            <table className="mt-3 w-full border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#111111] font-mono text-[10px] uppercase text-[#84847E]">
                  <th className="py-2 pr-3">Responsable</th>
                  <th className="py-2 pr-2 text-right">Planes</th>
                  <th className="py-2 pr-2 text-right">Crít.</th>
                  <th className="py-2 pr-3 text-right">Plazo x̄</th>
                  <th className="py-2 text-right">Índice Riesgo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E0]">
                {analytics.ownerLoads
                  .filter((o) => o.asPlanOwnerCount > 0)
                  .map((o) => (
                    <tr key={o.owner}>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-[#111111]">{o.owner}</div>
                        <div className="mt-0.5 flex flex-wrap gap-1">
                          {o.codes.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => onSelectByCode(c)}
                              className="border border-[#E5E5E0] px-1 py-0.2 font-mono text-[9.5px] text-[#52524E] hover:border-[#111111] hover:text-[#111111]"
                            >
                              {c}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 pr-2 text-right font-mono tabular-nums text-[#111111]">
                        {o.asPlanOwnerCount}
                      </td>
                      <td
                        className={`py-2.5 pr-2 text-right font-mono tabular-nums ${
                          o.criticalCount > 0
                            ? 'font-semibold text-[#C8281C]'
                            : 'text-[#84847E]'
                        }`}
                      >
                        {o.criticalCount}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#52524E]">
                        {Math.round(o.avgPlazoDays)}d
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <div className="h-1.5 w-16 bg-[#F3F3EF]">
                            <div
                              className="h-1.5"
                              style={{
                                width: `${o.riskScore}%`,
                                backgroundColor:
                                  o.riskScore >= 70 ? '#C8281C' : '#111111',
                              }}
                            />
                          </div>
                          <span
                            className={`w-7 font-mono text-[11px] tabular-nums ${
                              o.riskScore >= 70
                                ? 'font-semibold text-[#C8281C]'
                                : 'text-[#111111]'
                            }`}
                          >
                            {o.riskScore}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {/* Area x Owner Cross-Matrix */}
          <div className="overflow-x-auto lg:col-span-6">
            <div className="font-mono text-[10px] tracking-[0.06em] text-[#84847E] uppercase">
              Matriz de Intersección (Área × Responsable del Plan)
            </div>
            <table className="mt-3 w-full border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-[#111111]">
                  <th className="py-2 pr-2 text-left font-mono text-[9.5px] uppercase text-[#84847E]">
                    Área
                  </th>
                  {analytics.areaOwnerMatrix.owners.map((owner) => (
                    <th
                      key={owner}
                      className="px-1.5 py-2 text-center font-mono text-[9.5px] font-normal text-[#4E4E4A]"
                      title={owner}
                    >
                      {owner.split(' ')[0]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E0]">
                {analytics.areaOwnerMatrix.areas.map((area) => (
                  <tr key={area}>
                    <td className="py-2 pr-2 font-medium text-[#111111] whitespace-nowrap">
                      {area}
                    </td>
                    {analytics.areaOwnerMatrix.owners.map((owner) => {
                      const cell =
                        analytics.areaOwnerMatrix.cells[`${area}__${owner}`];
                      if (!cell) {
                        return (
                          <td
                            key={owner}
                            className="px-1.5 py-2 text-center font-mono text-[#E5E5E0]"
                          >
                            ·
                          </td>
                        );
                      }
                      return (
                        <td
                          key={owner}
                          className="px-1.5 py-2 text-center"
                          title={`${area} · ${owner}: ${cell.codes.join(', ')}`}
                        >
                          <span
                            className={`inline-flex h-6 min-w-6 items-center justify-center px-1 font-mono text-[10.5px] font-medium ${
                              cell.critical
                                ? 'bg-[#C8281C] text-white'
                                : cell.count >= 2
                                ? 'bg-[#111111] text-white'
                                : 'border border-[#111111] bg-white text-[#111111]'
                            }`}
                          >
                            {cell.count}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-[11.5px] text-[#52524E]">
              <strong className="text-[#111111]">Hallazgo de gestión:</strong>{' '}
              <span className="font-medium text-[#111111]">José de la Cruz</span> participa en{' '}
              <span className="font-mono text-[#111111]">6 planes (37,5%)</span> y{' '}
              <span className="font-medium text-[#111111]">Hugo Blanco</span> en{' '}
              <span className="font-mono text-[#111111]">5 planes (31,3%)</span>. Juntos concentran ambos hallazgos críticos y el 68,8% de los compromisos de la matriz.
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 05: Clústeres Sistémicos y Recomendaciones Ejecutivas */}
      <section>
        <SectionHeader
          num="05"
          title="Clústeres Sistémicos, Correlaciones y Diagnóstico Ejecutivo"
          subtitle="Agrupación analítica de las 16 No Conformidades por patrón estructural para ejecutar cierres coordinados en bloque."
        />

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          {analytics.clusters.map((cl, idx) => (
            <article
              key={cl.id}
              className={`border p-5 ${
                cl.criticalCount > 0 ? 'border-[#111111]' : 'border-[#E5E5E0]'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-mono text-[10px] tracking-[0.06em] text-[#84847E] uppercase">
                    CLÚSTER 0{idx + 1} · {cl.count} HALLAZGOS ({cl.sharePct.toFixed(1)}%)
                    {cl.criticalCount > 0 && (
                      <span className="ml-2 font-semibold text-[#C8281C]">
                        · {cl.criticalCount} CRÍTICO
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 font-serif text-[20px] leading-snug text-[#111111]">
                    {cl.name}
                  </h3>
                </div>
                <div className="text-right font-mono">
                  <div className="text-[11px] text-[#84847E]">Plazo x̄</div>
                  <div className="text-[16px] tabular-nums text-[#111111]">
                    {Math.round(cl.avgPlazoDays)}d
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {cl.findingCodes.map((code) => {
                  const f = findings.find((x) => x.code === code);
                  const isCrit = f?.criticality === 'Crítico';
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onSelectByCode(code)}
                      className={`border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                        isCrit
                          ? 'border-[#C8281C] bg-[#C8281C] text-white hover:bg-white hover:text-[#C8281C]'
                          : 'border-[#111111] bg-white text-[#111111] hover:bg-[#111111] hover:text-white'
                      }`}
                    >
                      {code}
                    </button>
                  );
                })}
              </div>

              <p className="mt-4 text-[13px] leading-relaxed text-[#4E4E4A]">
                <strong className="text-[#111111]">Diagnóstico:</strong> {cl.diagnosis}
              </p>
              <p className="mt-2.5 border-l-2 border-[#111111] pl-3 text-[12.5px] leading-relaxed text-[#111111]">
                <span className="font-mono text-[10px] uppercase text-[#84847E]">
                  Acción recomendada ·{' '}
                </span>
                {cl.recommendation}
              </p>

              <div className="mt-4 flex items-center justify-between border-t border-[#E5E5E0] pt-3 font-mono text-[10.5px] text-[#52524E]">
                <span>Avance de sub-acciones del clúster</span>
                <span className="tabular-nums text-[#111111]">
                  {cl.completionPct.toFixed(0)}%
                </span>
              </div>
              <div className="mt-1 h-1 w-full bg-[#F3F3EF]">
                <div
                  className="h-1 bg-[#111111]"
                  style={{ width: `${cl.completionPct}%` }}
                />
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function SectionHeader({
  num,
  title,
  subtitle,
}: {
  num: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div>
      <div className="font-mono text-[10px] tracking-[0.08em] text-[#84847E] uppercase">
        ANÁLISIS {num}
      </div>
      <h2 className="mt-1 font-serif text-[24px] leading-tight text-[#111111]">
        {title}
      </h2>
      <p className="mt-1 text-[13px] text-[#52524E]">{subtitle}</p>
    </div>
  );
}

function StatBox({
  label,
  value,
  sub,
  isLast,
}: {
  label: string;
  value: string;
  sub?: string;
  isLast?: boolean;
}) {
  return (
    <div
      className={`p-3.5 ${
        !isLast ? 'border-r border-[#E5E5E0]' : ''
      } border-b border-[#E5E5E0] lg:border-b-0`}
    >
      <div className="font-mono text-[9.5px] tracking-[0.04em] text-[#84847E] uppercase">
        {label}
      </div>
      <div className="mt-1 font-mono text-[18px] font-medium tabular-nums text-[#111111]">
        {value}
      </div>
      {sub && (
        <div className="mt-0.5 font-mono text-[10px] text-[#52524E]">{sub}</div>
      )}
    </div>
  );
}
