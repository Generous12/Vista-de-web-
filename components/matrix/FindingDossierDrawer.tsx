'use client';

import React, { useState } from 'react';
import {
  Finding,
  FindingComputedMetrics,
  FindingStatus,
} from '@/types/matrix';
import {
  CLUSTER_DEFINITIONS,
  TQE_SECTION_LABELS,
} from '@/lib/data/cmt-sig-mt-11';
import { formatShortDate } from '@/lib/analytics/statistics';
import {
  X,
  Check,
  Plus,
  Trash2,
  ArrowUpRight,
  FileText,
} from 'lucide-react';

interface FindingDossierDrawerProps {
  finding: Finding | null;
  metrics: FindingComputedMetrics | null;
  allFindings: Finding[];
  onClose: () => void;
  onUpdate: (updated: Finding) => void;
  onSelectByCode: (code: string) => void;
}

const STATUS_OPTIONS: FindingStatus[] = [
  'Pendiente',
  'En proceso',
  'En verificación',
  'Cerrado',
];

export function FindingDossierDrawer({
  finding,
  metrics,
  allFindings,
  onClose,
  onUpdate,
  onSelectByCode,
}: FindingDossierDrawerProps) {
  const [newStepText, setNewStepText] = useState('');
  const [newEvidenceText, setNewEvidenceText] = useState('');

  if (!finding || !metrics) return null;

  const cluster = CLUSTER_DEFINITIONS[finding.clusterId];
  const isCritical = finding.criticality === 'Crítico';

  const handleToggleStep = (stepId: string) => {
    const nextSteps = finding.correctiveSteps.map((s) =>
      s.id === stepId ? { ...s, completed: !s.completed } : s
    );
    onUpdate({ ...finding, correctiveSteps: nextSteps });
  };

  const handleAddStep = () => {
    const trimmed = newStepText.trim();
    if (!trimmed) return;
    const nextSteps = [
      ...finding.correctiveSteps,
      {
        id: `${finding.code}-step-${Date.now()}`,
        order: finding.correctiveSteps.length + 1,
        text: trimmed,
        completed: false,
      },
    ];
    onUpdate({ ...finding, correctiveSteps: nextSteps });
    setNewStepText('');
  };

  const handleDeleteStep = (stepId: string) => {
    const nextSteps = finding.correctiveSteps
      .filter((s) => s.id !== stepId)
      .map((s, idx) => ({ ...s, order: idx + 1 }));
    onUpdate({ ...finding, correctiveSteps: nextSteps });
  };

  const handleToggleEvidence = (evId: string) => {
    const nextEv = finding.evidenceItems.map((e) =>
      e.id === evId ? { ...e, verified: !e.verified } : e
    );
    onUpdate({ ...finding, evidenceItems: nextEv });
  };

  const handleAddEvidence = () => {
    const trimmed = newEvidenceText.trim();
    if (!trimmed) return;
    const nextEv = [
      ...finding.evidenceItems,
      {
        id: `${finding.code}-ev-${Date.now()}`,
        label: trimmed,
        verified: false,
      },
    ];
    onUpdate({ ...finding, evidenceItems: nextEv });
    setNewEvidenceText('');
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/25">
      <div
        className="flex h-full w-full max-w-[660px] flex-col border-l border-[#111111] bg-white"
        role="dialog"
        aria-label={`Ficha técnica de hallazgo ${finding.code}`}
      >
        {/* Top Bar */}
        <div className="flex items-start justify-between border-b border-[#111111] px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tracking-[0.06em] uppercase">
              <span className="border border-[#111111] bg-[#111111] px-1.5 py-0.5 text-white">
                {finding.code}
              </span>
              <span className="text-[#84847E]">N.º {String(finding.number).padStart(2, '0')}</span>
              <span className="text-[#D0D0C8]">/</span>
              <span
                className={
                  isCritical
                    ? 'font-semibold text-[#C8281C]'
                    : 'text-[#4E4E4A]'
                }
              >
                {finding.criticality}
              </span>
              <span className="text-[#D0D0C8]">/</span>
              <span className="text-[#4E4E4A]">{finding.type}</span>
              {finding.pdfPages && (
                <>
                  <span className="text-[#D0D0C8]">/</span>
                  <span className="inline-flex items-center gap-1 text-[#4E4E4A]">
                    <FileText className="h-3 w-3" />
                    PDF {finding.pdfPages}
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-2 font-serif text-[22px] leading-snug text-[#111111]">
              {finding.areaNormalized}
            </h2>
            <p className="mt-0.5 font-mono text-[11px] text-[#84847E]">
              {TQE_SECTION_LABELS[finding.section]} · {cluster.shortName}
            </p>
            {finding.updatedByEmail && (
              <p className="mt-1 font-mono text-[10.5px] text-[#17603B]">
                Última edición por {finding.updatedByName || finding.updatedByEmail} ({finding.updatedByEmail})
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#E5E5E0] p-1.5 text-[#111111] transition-colors hover:border-[#111111]"
            aria-label="Cerrar ficha"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
          {/* Quantitative Strip */}
          <div className="grid grid-cols-4 border border-[#E5E5E0]">
            <div className="border-r border-[#E5E5E0] p-3">
              <div className="font-mono text-[10px] uppercase text-[#84847E]">Plazo</div>
              <div className="mt-1 font-mono text-[18px] tabular-nums text-[#111111]">
                {metrics.plazoDays}d
              </div>
            </div>
            <div className="border-r border-[#E5E5E0] p-3">
              <div className="font-mono text-[10px] uppercase text-[#84847E]">Restante</div>
              <div
                className={`mt-1 font-mono text-[18px] tabular-nums ${
                  metrics.daysRemaining < 0
                    ? 'text-[#C8281C]'
                    : metrics.daysRemaining <= 15
                    ? 'text-[#9A6700]'
                    : 'text-[#111111]'
                }`}
              >
                {finding.status === 'Cerrado'
                  ? 'OK'
                  : metrics.daysRemaining < 0
                  ? `${metrics.daysRemaining}d`
                  : `+${metrics.daysRemaining}d`}
              </div>
            </div>
            <div className="border-r border-[#E5E5E0] p-3">
              <div className="font-mono text-[10px] uppercase text-[#84847E]">Riesgo</div>
              <div
                className={`mt-1 font-mono text-[18px] tabular-nums ${
                  metrics.riskScore >= 70 ? 'text-[#C8281C]' : 'text-[#111111]'
                }`}
              >
                {metrics.riskScore}
                <span className="text-[11px] text-[#84847E]">/100</span>
              </div>
            </div>
            <div className="p-3">
              <div className="font-mono text-[10px] uppercase text-[#84847E]">Cierre TQE</div>
              <div className="mt-1 font-mono text-[18px] tabular-nums text-[#111111]">
                {metrics.readinessPct}%
              </div>
            </div>
          </div>

          {/* Descripción del Hallazgo */}
          <section>
            <SectionLabel title="01 · Descripción del Hallazgo" />
            <p className="mt-2 border-l-2 border-[#111111] pl-4 text-[14px] leading-relaxed text-[#111111]">
              {finding.description}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 border-t border-[#E5E5E0] pt-3 text-[12px]">
              <div>
                <span className="font-mono text-[10px] uppercase text-[#84847E]">
                  Responsable de Área
                </span>
                <div className="mt-0.5 text-[#111111]">
                  {finding.areaOwners.join(' / ')}
                </div>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase text-[#84847E]">
                  Responsable del Plan
                </span>
                <div className="mt-0.5 text-[#111111]">
                  {finding.planOwners.join(' / ')}
                </div>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase text-[#84847E]">
                  Emisión Hallazgo
                </span>
                <div className="mt-0.5 font-mono text-[#111111]">
                  {formatShortDate(finding.issueDate)}
                </div>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase text-[#84847E]">
                  Ola de Ejecución
                </span>
                <div className="mt-0.5 font-mono text-[#111111]">{metrics.wave}</div>
              </div>
            </div>
          </section>

          {/* Estado y Fechas Editables */}
          <section className="border-t border-[#E5E5E0] pt-5">
            <SectionLabel title="02 · Control de Estado y Fechas" />
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#84847E]">
                  Estado
                </label>
                <select
                  value={finding.status}
                  onChange={(e) =>
                    onUpdate({
                      ...finding,
                      status: e.target.value as FindingStatus,
                    })
                  }
                  className="mt-1 w-full border border-[#111111] bg-white px-2.5 py-2 font-mono text-[12px] text-[#111111] focus:outline-none"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#84847E]">
                  Fecha de Cumplimiento
                </label>
                <input
                  type="date"
                  value={finding.dueDate}
                  onChange={(e) =>
                    onUpdate({ ...finding, dueDate: e.target.value })
                  }
                  className="mt-1 w-full border border-[#D4D4CE] bg-white px-2.5 py-2 font-mono text-[12px] text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#84847E]">
                  Fecha de Seguimiento
                </label>
                <input
                  type="date"
                  value={finding.followUpDate}
                  onChange={(e) =>
                    onUpdate({ ...finding, followUpDate: e.target.value })
                  }
                  className="mt-1 w-full border border-[#D4D4CE] bg-white px-2.5 py-2 font-mono text-[12px] text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Causa de la NC */}
          <section className="border-t border-[#E5E5E0] pt-5">
            <div className="flex items-center justify-between">
              <SectionLabel title="03 · Análisis de Causa Raíz (Causa de la NC)" />
              <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[11px]">
                <input
                  type="checkbox"
                  checked={finding.rootCauseValidated}
                  onChange={(e) =>
                    onUpdate({
                      ...finding,
                      rootCauseValidated: e.target.checked,
                    })
                  }
                  className="h-3.5 w-3.5 accent-[#111111]"
                />
                <span
                  className={
                    finding.rootCauseValidated
                      ? 'text-[#17603B]'
                      : 'text-[#9A6700]'
                  }
                >
                  {finding.rootCauseValidated ? 'CAUSA VALIDADA' : 'POR VALIDAR'}
                </span>
              </label>
            </div>
            <textarea
              rows={2}
              value={finding.rootCause}
              onChange={(e) => {
                const val = e.target.value;
                const autoValid =
                  val.trim().length > 0 &&
                  val.trim().toLowerCase() !== 'por validar';
                onUpdate({
                  ...finding,
                  rootCause: val,
                  rootCauseValidated: autoValid
                    ? true
                    : finding.rootCauseValidated && val.trim().length > 0,
                });
              }}
              placeholder="Documentar análisis causa raíz (5 Porqués / Ishikawa)..."
              className="mt-2 w-full border border-[#D4D4CE] bg-[#F8F8F6] px-3 py-2 text-[13px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
            />
          </section>

          {/* Acción Inmediata */}
          <section className="border-t border-[#E5E5E0] pt-5">
            <SectionLabel title="04 · Acción Inmediata (Contención)" />
            <textarea
              rows={2}
              value={finding.immediateAction}
              onChange={(e) =>
                onUpdate({ ...finding, immediateAction: e.target.value })
              }
              className="mt-2 w-full border border-[#D4D4CE] bg-white px-3 py-2 text-[13px] text-[#111111] focus:border-[#111111] focus:outline-none"
            />
          </section>

          {/* Plan de Acción Correctiva (Checklist interactivo) */}
          <section className="border-t border-[#E5E5E0] pt-5">
            <div className="flex items-center justify-between">
              <SectionLabel title="05 · Acción Correctiva (Eliminar Causa)" />
              <span className="font-mono text-[11px] tabular-nums text-[#52524E]">
                {finding.correctiveSteps.filter((s) => s.completed).length}/
                {finding.correctiveSteps.length} ({Math.round(metrics.stepCompletionPct)}%)
              </span>
            </div>

            <div className="mt-3 divide-y divide-[#E5E5E0] border-t border-b border-[#E5E5E0]">
              {finding.correctiveSteps.map((step) => (
                <div
                  key={step.id}
                  className="group flex items-start gap-3 py-3 text-[13px]"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleStep(step.id)}
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border transition-colors ${
                      step.completed
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : 'border-[#84847E] bg-white hover:border-[#111111]'
                    }`}
                    aria-label={`Marcar paso ${step.order}`}
                  >
                    {step.completed && <Check className="h-3 w-3" />}
                  </button>
                  <div className="flex-1 leading-relaxed">
                    <span className="mr-1.5 font-mono text-[11px] text-[#84847E]">
                      0{step.order}.
                    </span>
                    <span
                      className={
                        step.completed
                          ? 'text-[#84847E] line-through'
                          : 'text-[#111111]'
                      }
                    >
                      {step.text}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteStep(step.id)}
                    className="opacity-0 text-[#84847E] transition-opacity hover:text-[#C8281C] group-hover:opacity-100"
                    title="Eliminar acción"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={newStepText}
                onChange={(e) => setNewStepText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddStep();
                }}
                placeholder="Añadir sub-acción correctiva..."
                className="flex-1 border border-[#D4D4CE] px-3 py-1.5 text-[12px] text-[#111111] focus:border-[#111111] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddStep}
                className="inline-flex items-center gap-1 border border-[#111111] px-3 py-1.5 font-mono text-[11px] uppercase hover:bg-[#111111] hover:text-white"
              >
                <Plus className="h-3 w-3" /> Añadir
              </button>
            </div>
          </section>

          {/* Evidencia Sugerida */}
          <section className="border-t border-[#E5E5E0] pt-5">
            <div className="flex items-center justify-between">
              <SectionLabel title="06 · Evidencias de Cierre TQE" />
              <span className="font-mono text-[11px] tabular-nums text-[#52524E]">
                {finding.evidenceItems.filter((e) => e.verified).length}/
                {finding.evidenceItems.length} verificadas
              </span>
            </div>

            <div className="mt-3 space-y-2">
              {finding.evidenceItems.map((ev) => (
                <label
                  key={ev.id}
                  className="flex cursor-pointer items-start gap-2.5 border border-[#E5E5E0] px-3 py-2 text-[12.5px] transition-colors hover:border-[#111111]"
                >
                  <input
                    type="checkbox"
                    checked={ev.verified}
                    onChange={() => handleToggleEvidence(ev.id)}
                    className="mt-0.5 h-3.5 w-3.5 accent-[#17603B]"
                  />
                  <span
                    className={
                      ev.verified ? 'text-[#17603B] line-through' : 'text-[#111111]'
                    }
                  >
                    {ev.label}
                  </span>
                </label>
              ))}
            </div>

            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={newEvidenceText}
                onChange={(e) => setNewEvidenceText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddEvidence();
                }}
                placeholder="Añadir evidencia verificable..."
                className="flex-1 border border-[#D4D4CE] px-3 py-1.5 text-[12px] text-[#111111] focus:border-[#111111] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddEvidence}
                className="inline-flex items-center gap-1 border border-[#111111] px-3 py-1.5 font-mono text-[11px] uppercase hover:bg-[#111111] hover:text-white"
              >
                <Plus className="h-3 w-3" /> Añadir
              </button>
            </div>

            <p className="mt-3 bg-[#F8F8F6] p-3 font-mono text-[11px] leading-relaxed text-[#52524E]">
              <strong className="text-[#111111]">Observación original:</strong>{' '}
              {finding.observationRaw}
            </p>
          </section>

          {/* Notas operativas y correlaciones */}
          <section className="border-t border-[#E5E5E0] pt-5">
            <SectionLabel title="07 · Notas de Seguimiento y Correlaciones" />
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#84847E]">
                  Nota de Avance (Col. 16 CSV)
                </label>
                <input
                  type="text"
                  value={finding.trackingNote}
                  onChange={(e) =>
                    onUpdate({ ...finding, trackingNote: e.target.value })
                  }
                  placeholder="Ej. LUP, borrador POE, fecha corte..."
                  className="mt-1 w-full border border-[#D4D4CE] px-2.5 py-2 text-[12px] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#84847E]">
                  Nota Adicional / BI (Col. 23 CSV)
                </label>
                <input
                  type="text"
                  value={finding.extraNote}
                  onChange={(e) =>
                    onUpdate({ ...finding, extraNote: e.target.value })
                  }
                  placeholder="Ej. tendencia de defectos en BI..."
                  className="mt-1 w-full border border-[#D4D4CE] px-2.5 py-2 text-[12px] focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>

            {finding.relatedCodes.length > 0 && (
              <div className="mt-4">
                <div className="font-mono text-[10px] uppercase text-[#84847E]">
                  Hallazgos Correlacionados en el Clúster ({cluster.shortName})
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {finding.relatedCodes.map((rc) => {
                    const rel = allFindings.find((f) => f.code === rc);
                    return (
                      <button
                        key={rc}
                        type="button"
                        onClick={() => onSelectByCode(rc)}
                        className="inline-flex items-center gap-1.5 border border-[#111111] px-2.5 py-1 font-mono text-[11px] text-[#111111] transition-colors hover:bg-[#111111] hover:text-white"
                      >
                        <span>{rc}</span>
                        {rel && (
                          <span className="opacity-70">· {rel.areaNormalized}</span>
                        )}
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function SectionLabel({ title }: { title: string }) {
  return (
    <h3 className="font-mono text-[11px] font-medium tracking-[0.06em] text-[#111111] uppercase">
      {title}
    </h3>
  );
}
