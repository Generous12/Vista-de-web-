'use client';

import React, { useMemo, useState } from 'react';
import { AnalyticsSnapshot, Finding } from '@/types/matrix';
import { formatShortDate } from '@/lib/analytics/statistics';
import { Check, FileText } from 'lucide-react';

interface EvidenceAuditViewProps {
  findings: Finding[];
  analytics: AnalyticsSnapshot;
  onToggleEvidence: (findingId: string, evidenceId: string) => void;
  onToggleRootCauseValid: (findingId: string) => void;
  onSelectFinding: (id: string) => void;
}

export function EvidenceAuditView({
  findings,
  analytics,
  onToggleEvidence,
  onToggleRootCauseValid,
  onSelectFinding,
}: EvidenceAuditViewProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'pending-ev' | 'critical'>('all');

  const items = useMemo(() => {
    return findings
      .slice()
      .sort((a, b) => {
        if (a.criticality !== b.criticality) {
          return a.criticality === 'Crítico' ? -1 : 1;
        }
        return a.dueDate.localeCompare(b.dueDate);
      })
      .filter((f) => {
        if (filterMode === 'critical') return f.criticality === 'Crítico';
        if (filterMode === 'pending-ev') {
          return f.evidenceItems.some((e) => !e.verified) || !f.rootCauseValidated;
        }
        return true;
      });
  }, [findings, filterMode]);

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E5E0] pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="font-mono text-[10px] tracking-[0.08em] text-[#84847E] uppercase">
            PREPARACIÓN DE AUDITORÍA · EVIDENCIAS TQE PE002
          </div>
          <h2 className="mt-1 font-serif text-[24px] leading-tight text-[#111111]">
            Matriz de Evidencias Sugeridas y Validación de Cierre
          </h2>
          <p className="mt-1 text-[13px] text-[#52524E]">
            Verificación documental de los entregables exigidos en{' '}
            <span className="font-mono text-[#111111]">STN TQE report Nov. 2026</span>.
            Avance global:{' '}
            <strong className="font-mono text-[#111111]">
              {analytics.verifiedEvidence}/{analytics.totalEvidence} evidencias (
              {analytics.overallEvidencePct.toFixed(0)}%)
            </strong>
            .
          </p>
        </div>

        <div className="no-print flex border border-[#111111]">
          {(
            [
              { id: 'all', label: `Todos (${findings.length})` },
              { id: 'pending-ev', label: 'Pendientes' },
              { id: 'critical', label: `Críticos (${analytics.criticalCount})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterMode(t.id)}
              className={`px-3 py-1.5 font-mono text-[11px] uppercase transition-colors ${
                filterMode === t.id
                  ? 'bg-[#111111] text-white'
                  : 'bg-white text-[#111111] hover:bg-[#F3F3EF]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Checklist Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {items.map((f) => {
          const m = analytics.byFindingId[f.id];
          const isCrit = f.criticality === 'Crítico';
          const evDone = f.evidenceItems.filter((e) => e.verified).length;

          return (
            <article
              key={f.id}
              className={`flex flex-col justify-between border p-5 ${
                isCrit ? 'border-[#C8281C]' : 'border-[#E5E5E0]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectFinding(f.id)}
                      className={`border px-1.5 py-0.5 font-mono text-[11px] font-medium ${
                        isCrit
                          ? 'border-[#C8281C] bg-[#C8281C] text-white'
                          : 'border-[#111111] bg-white text-[#111111] hover:bg-[#111111] hover:text-white'
                      }`}
                    >
                      {f.code}
                    </button>
                    <span className="text-[13px] font-medium text-[#111111]">
                      {f.areaNormalized}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[10.5px] text-[#84847E]">
                    {f.pdfPages && (
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3 w-3" />
                        PDF {f.pdfPages}
                      </span>
                    )}
                    <span>·</span>
                    <span className="text-[#111111]">
                      {formatShortDate(f.dueDate)}
                    </span>
                  </div>
                </div>

                <p className="mt-2.5 text-[12.5px] leading-relaxed text-[#52524E]">
                  {f.description}
                </p>

                {/* Root Cause Gate */}
                <div className="mt-4 flex items-center justify-between border-t border-b border-[#E5E5E0] py-2 text-[12px]">
                  <span className="font-mono text-[10.5px] uppercase text-[#52524E]">
                    Requisito Causa Raíz
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleRootCauseValid(f.id)}
                    className={`font-mono text-[10.5px] uppercase underline underline-offset-4 ${
                      f.rootCauseValidated ? 'text-[#17603B]' : 'text-[#9A6700]'
                    }`}
                  >
                    {f.rootCauseValidated ? 'Validada ✓' : 'Por validar — Marcar'}
                  </button>
                </div>

                {/* Evidence Items */}
                <ul className="mt-3 space-y-2">
                  {f.evidenceItems.map((ev) => (
                    <li key={ev.id}>
                      <button
                        type="button"
                        onClick={() => onToggleEvidence(f.id, ev.id)}
                        className="flex w-full items-start gap-2.5 text-left text-[12.5px] transition-opacity hover:opacity-80"
                      >
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border ${
                            ev.verified
                              ? 'border-[#17603B] bg-[#17603B] text-white'
                              : 'border-[#84847E] bg-white'
                          }`}
                        >
                          {ev.verified && <Check className="h-3 w-3" />}
                        </span>
                        <span
                          className={
                            ev.verified
                              ? 'text-[#17603B] line-through'
                              : 'text-[#111111]'
                          }
                        >
                          {ev.label}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Readiness Footer */}
              <div className="mt-5 border-t border-[#E5E5E0] pt-3">
                <div className="flex items-center justify-between font-mono text-[10.5px]">
                  <span className="text-[#84847E]">
                    Evidencias {evDone}/{f.evidenceItems.length} · Resp.{' '}
                    {f.planOwners.join(' / ')}
                  </span>
                  <span className="tabular-nums font-medium text-[#111111]">
                    Prep. {m.readinessPct}%
                  </span>
                </div>
                <div className="mt-1.5 h-1 w-full bg-[#F3F3EF]">
                  <div
                    className="h-1 transition-all"
                    style={{
                      width: `${m.readinessPct}%`,
                      backgroundColor:
                        m.readinessPct >= 80
                          ? '#17603B'
                          : isCrit
                          ? '#C8281C'
                          : '#111111',
                    }}
                  />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
