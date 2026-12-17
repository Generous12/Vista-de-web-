'use client';

import React, { useRef } from 'react';
import { AnalyticsSnapshot, DocumentMetadata } from '@/types/matrix';
import { formatShortDate } from '@/lib/analytics/statistics';
import {
  Download,
  Upload,
  Printer,
  RotateCcw,
  Plus,
} from 'lucide-react';

interface DocumentMastheadProps {
  metadata: DocumentMetadata;
  analytics: AnalyticsSnapshot;
  isModified: boolean;
  onExportCsv: () => void;
  onImportCsv: (file: File) => void;
  onResetOriginal: () => void;
  onNewFinding: () => void;
  onPrint: () => void;
}

export function DocumentMasthead({
  metadata,
  analytics,
  isModified,
  onExportCsv,
  onImportCsv,
  onResetOriginal,
  onNewFinding,
  onPrint,
}: DocumentMastheadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <header className="border-b border-[#111111] bg-white">
      {/* Top Controlled-Document Strip */}
      <div className="border-b border-[#E5E5E0] bg-[#F8F8F6] px-6 py-2 md:px-10">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 text-[11px] font-mono tracking-[0.04em] text-[#4E4E4A] uppercase">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span>
              DOCUMENTO CONTROLADO <strong className="text-[#111111]">{metadata.code}</strong>
            </span>
            <span className="text-[#D0D0C8]">/</span>
            <span>EMITIDO POR: <strong className="text-[#111111]">{metadata.issuedBy}</strong></span>
            <span className="text-[#D0D0C8]">/</span>
            <span>VERSIÓN {metadata.version}</span>
            <span className="text-[#D0D0C8]">/</span>
            <span>FECHA DOC. {metadata.documentDate}</span>
            <span className="text-[#D0D0C8]">/</span>
            <span>PLANTA {metadata.plantCode}</span>
          </div>

          <div className="no-print flex items-center gap-3">
            {isModified ? (
              <span className="inline-flex items-center gap-1.5 text-[#111111]">
                <span className="h-1.5 w-1.5 bg-[#111111]" />
                CAMBIOS GUARDADOS LOCALMENTE
              </span>
            ) : (
              <span className="text-[#84847E]">SINCRONIZADO CON CSV ORIGINAL</span>
            )}
          </div>
        </div>
      </div>

      {/* Main Architectural Title Block */}
      <div className="mx-auto max-w-[1440px] px-6 py-7 md:px-10">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-3xl">
            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tracking-[0.08em] text-[#84847E] uppercase">
              <span>{metadata.auditOrigin}</span>
              <span>·</span>
              <span>ESTÁNDAR {metadata.standard}</span>
              <span>·</span>
              <span>CLIENTE {metadata.client}</span>
              <span>·</span>
              <span>{metadata.reportReference}</span>
            </div>
            <h1 className="font-serif text-[28px] leading-[1.12] font-normal tracking-[-0.02em] text-[#111111] md:text-[38px]">
              Matriz Integrada de Hallazgos y Acciones Correctivas
            </h1>
            <p className="mt-2 text-[13px] text-[#52524E]">
              Auditoría del{' '}
              <span className="font-mono text-[#111111]">
                {formatShortDate(metadata.auditStartDate)}
              </span>{' '}
              conducida por{' '}
              <span className="text-[#111111] font-medium">{metadata.auditors}</span>
              {' · '}
              Fecha de corte analítico:{' '}
              <span className="font-mono text-[#111111]">
                {formatShortDate(analytics.referenceDate)}
              </span>
            </p>
          </div>

          {/* Utility Action Strip — Pure Monochrome Swiss Controls */}
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onNewFinding}
              className="inline-flex items-center gap-1.5 border border-[#111111] bg-[#111111] px-3.5 py-2 font-mono text-[11px] tracking-[0.04em] text-white uppercase transition-colors hover:bg-white hover:text-[#111111]"
            >
              <Plus className="h-3.5 w-3.5" />
              Nuevo Hallazgo
            </button>
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 border border-[#111111] bg-white px-3 py-2 font-mono text-[11px] tracking-[0.04em] text-[#111111] uppercase transition-colors hover:bg-[#F3F3EF]"
              title="Exportar matriz actualizada a CSV compatible con Excel"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 border border-[#D4D4CE] bg-white px-3 py-2 font-mono text-[11px] tracking-[0.04em] text-[#111111] uppercase transition-colors hover:border-[#111111]"
              title="Importar una nueva versión del CSV CMT SIG MT 11"
            >
              <Upload className="h-3.5 w-3.5" />
              Importar
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportCsv(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex items-center gap-1.5 border border-[#D4D4CE] bg-white px-3 py-2 font-mono text-[11px] tracking-[0.04em] text-[#111111] uppercase transition-colors hover:border-[#111111]"
              title="Imprimir reporte o guardar como PDF"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir
            </button>
            {isModified && (
              <button
                type="button"
                onClick={onResetOriginal}
                className="inline-flex items-center gap-1.5 border border-[#D4D4CE] bg-white px-3 py-2 font-mono text-[11px] tracking-[0.04em] text-[#84847E] uppercase transition-colors hover:border-[#C8281C] hover:text-[#C8281C]"
                title="Restaurar los 16 hallazgos exactos del archivo original"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restaurar
              </button>
            )}
          </div>
        </div>

        {/* Hairline Executive Ledger Strip (Not SaaS cards — a single typographic specification table) */}
        <div className="mt-7 grid grid-cols-2 border-t border-b border-[#E5E5E0] sm:grid-cols-3 lg:grid-cols-6">
          <MetricCell
            index="01"
            label="Hallazgos NC"
            value={String(analytics.totalFindings)}
            sub={`${analytics.closedCount} cerrados · ${analytics.totalFindings - analytics.closedCount} activos`}
          />
          <MetricCell
            index="02"
            label="Críticos"
            value={String(analytics.criticalCount)}
            sub={`${analytics.criticalPct.toFixed(1)}% del total (C17, D17)`}
            accent="critical"
          />
          <MetricCell
            index="03"
            label="Plazo Mediano"
            value={`${Math.round(analytics.plazoStats.median)}d`}
            sub={`Media ${analytics.plazoStats.mean.toFixed(1)}d · Rango ${analytics.plazoStats.min}–${analytics.plazoStats.max}d`}
          />
          <MetricCell
            index="04"
            label="Causa Raíz"
            value={`${analytics.rootCauseValidatedCount}/${analytics.totalFindings}`}
            sub={`${analytics.rootCausePendingPct.toFixed(0)}% pendiente de validar`}
            accent={analytics.rootCauseValidatedCount === 0 ? 'amber' : undefined}
          />
          <MetricCell
            index="05"
            label="Sub-acciones"
            value={`${analytics.overallStepPct.toFixed(0)}%`}
            sub={`${analytics.completedSteps} de ${analytics.totalSteps} verificadas`}
          />
          <MetricCell
            index="06"
            label="Preparación TQE"
            value={`${analytics.overallReadinessPct}%`}
            sub={`${analytics.verifiedEvidence}/${analytics.totalEvidence} evidencias listas`}
            isLast
          />
        </div>
      </div>
    </header>
  );
}

function MetricCell({
  index,
  label,
  value,
  sub,
  accent,
  isLast,
}: {
  index: string;
  label: string;
  value: string;
  sub: string;
  accent?: 'critical' | 'amber';
  isLast?: boolean;
}) {
  return (
    <div
      className={`py-4 pr-4 pl-0 sm:px-4 first:pl-0 ${
        !isLast ? 'lg:border-r lg:border-[#E5E5E0]' : ''
      } border-b border-[#E5E5E0] lg:border-b-0`}
    >
      <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.06em] text-[#84847E] uppercase">
        <span>{label}</span>
        <span>{index}</span>
      </div>
      <div
        className={`mt-1.5 font-serif text-[30px] leading-none tabular-nums ${
          accent === 'critical'
            ? 'text-[#C8281C]'
            : accent === 'amber'
            ? 'text-[#9A6700]'
            : 'text-[#111111]'
        }`}
      >
        {value}
      </div>
      <div className="mt-1.5 font-mono text-[10.5px] leading-snug text-[#52524E]">
        {sub}
      </div>
    </div>
  );
}
