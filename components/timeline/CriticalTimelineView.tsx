'use client';

import React, { useMemo, useState } from 'react';
import { AnalyticsSnapshot, Finding } from '@/types/matrix';
import { diffDays, formatShortDate } from '@/lib/analytics/statistics';

interface CriticalTimelineViewProps {
  findings: Finding[];
  analytics: AnalyticsSnapshot;
  referenceDate: string;
  onSelectFinding: (id: string) => void;
}

type GroupMode = 'dueDate' | 'wave' | 'owner';

const AXIS_START = '2026-11-05';
const AXIS_END = '2027-06-30';
const AXIS_DAYS = diffDays(AXIS_START, AXIS_END);

const MONTH_MARKERS = [
  { label: 'Nov 26', iso: '2026-11-05' },
  { label: 'Dic 26', iso: '2026-12-01' },
  { label: 'Ene 27', iso: '2027-01-01' },
  { label: 'Feb 27', iso: '2027-02-01' },
  { label: 'Mar 27', iso: '2027-03-01' },
  { label: 'Abr 27', iso: '2027-04-01' },
  { label: 'May 27', iso: '2027-05-01' },
  { label: 'Jun 27', iso: '2027-06-01' },
];

export function CriticalTimelineView({
  findings,
  analytics,
  referenceDate,
  onSelectFinding,
}: CriticalTimelineViewProps) {
  const [groupMode, setGroupMode] = useState<GroupMode>('dueDate');

  const refPct = Math.max(
    0,
    Math.min(100, (diffDays(AXIS_START, referenceDate) / AXIS_DAYS) * 100)
  );

  const grouped = useMemo(() => {
    const sorted = [...findings].sort(
      (a, b) =>
        a.dueDate.localeCompare(b.dueDate) ||
        (a.criticality === 'Crítico' ? -1 : 1)
    );

    if (groupMode === 'dueDate') {
      return [{ title: 'Secuencia Cronológica Completa (05/11/2026 → 16/06/2027)', items: sorted }];
    }

    if (groupMode === 'wave') {
      return [
        {
          title: 'Ola 1 · Cierre Operativo y Documental (≤ 100 días)',
          items: sorted.filter(
            (f) => (analytics.byFindingId[f.id]?.plazoDays ?? 0) <= 100
          ),
        },
        {
          title: 'Ola 2 · Proyectos Estructurales, CAPEX y Certificación (> 100 días)',
          items: sorted.filter(
            (f) => (analytics.byFindingId[f.id]?.plazoDays ?? 0) > 100
          ),
        },
      ];
    }

    // Group by primary plan owner
    const map = new Map<string, Finding[]>();
    for (const f of sorted) {
      const owner = f.planOwners[0] || 'Sin asignar';
      const list = map.get(owner) || [];
      list.push(f);
      map.set(owner, list);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1].length - a[1].length)
      .map(([owner, items]) => ({
        title: `${owner} (${items.length} ${items.length === 1 ? 'hallazgo' : 'hallazgos'})`,
        items,
      }));
  }, [findings, groupMode, analytics.byFindingId]);

  return (
    <div className="space-y-8">
      {/* Header + Group Controls */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E5E0] pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="font-mono text-[10px] tracking-[0.08em] text-[#84847E] uppercase">
            CRONOGRAMA DE EJECUCIÓN · RUTA CRÍTICA TQE
          </div>
          <h2 className="mt-1 font-serif text-[24px] leading-tight text-[#111111]">
            Horizonte de Cumplimiento y Ventanas de Cierre
          </h2>
          <p className="mt-1 text-[13px] text-[#52524E]">
            Línea roja vertical indica la fecha de corte actual (
            <span className="font-mono text-[#C8281C]">
              {formatShortDate(referenceDate)}
            </span>
            ). El relleno interior de cada barra refleja el avance real de sub-acciones.
          </p>
        </div>

        <div className="no-print flex border border-[#111111]">
          {(
            [
              { id: 'dueDate', label: 'Cronológico' },
              { id: 'wave', label: 'Por Ola' },
              { id: 'owner', label: 'Por Responsable' },
            ] as Array<{ id: GroupMode; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setGroupMode(tab.id)}
              className={`px-3 py-1.5 font-mono text-[11px] uppercase transition-colors ${
                groupMode === tab.id
                  ? 'bg-[#111111] text-white'
                  : 'bg-white text-[#111111] hover:bg-[#F3F3EF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Timeline Grid */}
      <div className="overflow-x-auto">
        <div className="min-w-[820px]">
          {/* Axis Header */}
          <div className="grid grid-cols-12 border-b border-[#111111] pb-2 font-mono text-[10px] tracking-[0.06em] text-[#84847E] uppercase">
            <div className="col-span-4 pr-4">Código · Área · Responsable</div>
            <div className="relative col-span-6 h-5">
              {MONTH_MARKERS.map((m) => {
                const leftPct = (diffDays(AXIS_START, m.iso) / AXIS_DAYS) * 100;
                return (
                  <span
                    key={m.iso}
                    style={{ left: `${leftPct}%` }}
                    className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-[#52524E]"
                  >
                    {m.label}
                  </span>
                );
              })}
            </div>
            <div className="col-span-2 pl-4 text-right">Vencimiento / SLA</div>
          </div>

          {grouped.map((group) => (
            <div key={group.title} className="mt-5">
              <div className="border-b border-[#E5E5E0] pb-1.5 font-mono text-[10.5px] font-medium tracking-[0.04em] text-[#111111] uppercase">
                {group.title}
              </div>

              <div className="divide-y divide-[#E5E5E0]">
                {group.items.map((f) => {
                  const m = analytics.byFindingId[f.id];
                  const startPct = Math.max(
                    0,
                    (diffDays(AXIS_START, f.issueDate) / AXIS_DAYS) * 100
                  );
                  const endPct = Math.min(
                    100,
                    (diffDays(AXIS_START, f.dueDate) / AXIS_DAYS) * 100
                  );
                  const widthPct = Math.max(2, endPct - startPct);
                  const isCrit = f.criticality === 'Crítico';
                  const isClosed = f.status === 'Cerrado';

                  return (
                    <div
                      key={f.id}
                      onClick={() => onSelectFinding(f.id)}
                      className="grid cursor-pointer grid-cols-12 items-center py-3 transition-colors hover:bg-[#F8F8F6]"
                    >
                      <div className="col-span-4 flex items-center gap-2.5 pr-4">
                        <span
                          className={`w-10 shrink-0 border px-1 py-0.5 text-center font-mono text-[11px] font-medium ${
                            isCrit
                              ? 'border-[#C8281C] bg-[#C8281C] text-white'
                              : 'border-[#111111] bg-white text-[#111111]'
                          }`}
                        >
                          {f.code}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-[12.5px] font-medium text-[#111111]">
                            {f.areaNormalized}
                          </div>
                          <div className="truncate font-mono text-[10.5px] text-[#84847E]">
                            {f.planOwners.join(' / ')}
                          </div>
                        </div>
                      </div>

                      {/* Gantt Bar Track */}
                      <div className="relative col-span-6 h-7">
                        {/* Subtle month gridlines */}
                        {MONTH_MARKERS.map((mk) => {
                          const leftPct =
                            (diffDays(AXIS_START, mk.iso) / AXIS_DAYS) * 100;
                          return (
                            <div
                              key={mk.iso}
                              style={{ left: `${leftPct}%` }}
                              className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#F0F0EC]"
                            />
                          );
                        })}

                        {/* Reference Date Line */}
                        <div
                          style={{ left: `${refPct}%` }}
                          className="pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-[#C8281C]"
                        />

                        {/* Duration Bar */}
                        <div
                          style={{
                            left: `${startPct}%`,
                            width: `${widthPct}%`,
                          }}
                          className={`absolute top-1.5 h-4 border ${
                            isClosed
                              ? 'border-[#17603B] bg-[#17603B]/15'
                              : isCrit
                              ? 'border-[#C8281C] bg-[#C8281C]/10'
                              : 'border-[#111111] bg-[#F8F8F6]'
                          }`}
                        >
                          {/* Inner completion progress */}
                          <div
                            style={{ width: `${m.stepCompletionPct}%` }}
                            className={`h-full transition-all ${
                              isClosed
                                ? 'bg-[#17603B]'
                                : isCrit
                                ? 'bg-[#C8281C]'
                                : 'bg-[#111111]'
                            }`}
                          />
                        </div>

                        {/* Plazo label at right end of bar */}
                        <span
                          style={{ left: `${Math.min(93, endPct + 1.2)}%` }}
                          className="absolute top-1.5 font-mono text-[9.5px] tabular-nums text-[#52524E]"
                        >
                          {m.plazoDays}d
                        </span>
                      </div>

                      <div className="col-span-2 pl-4 text-right font-mono tabular-nums">
                        <div className="text-[12px] text-[#111111]">
                          {formatShortDate(f.dueDate)}
                        </div>
                        <div
                          className={`text-[10px] ${
                            isClosed
                              ? 'text-[#17603B]'
                              : m.daysRemaining < 0
                              ? 'font-semibold text-[#C8281C]'
                              : m.daysRemaining <= 15
                              ? 'text-[#9A6700]'
                              : 'text-[#84847E]'
                          }`}
                        >
                          {isClosed
                            ? 'Cerrado'
                            : m.daysRemaining < 0
                            ? `Vencido ${Math.abs(m.daysRemaining)}d`
                            : `Faltan ${m.daysRemaining}d`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
