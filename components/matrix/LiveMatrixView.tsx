'use client';

import React, { useMemo, useState } from 'react';
import {
  AnalyticsSnapshot,
  Criticality,
  Finding,
  FindingStatus,
  SystemicClusterId,
  TabletUserSession,
  TqeSectionCode,
} from '@/types/matrix';
import { CLUSTER_DEFINITIONS } from '@/lib/data/cmt-sig-mt-11';
import { formatShortDate } from '@/lib/analytics/statistics';
import {
  Search,
  ChevronDown,
  ChevronRight,
  ArrowUpDown,
  SlidersHorizontal,
} from 'lucide-react';

interface LiveMatrixViewProps {
  findings: Finding[];
  analytics: AnalyticsSnapshot;
  selectedId: string | null;
  currentUser: TabletUserSession | null;
  onSelectFinding: (id: string) => void;
  onQuickStatusChange: (id: string, status: FindingStatus) => void;
  onToggleStep: (findingId: string, stepId: string) => void;
}

type SortKey = 'number' | 'dueDate' | 'plazo' | 'risk' | 'criticality';

export function LiveMatrixView({
  findings,
  analytics,
  selectedId,
  currentUser,
  onSelectFinding,
  onQuickStatusChange,
  onToggleStep,
}: LiveMatrixViewProps) {
  const [query, setQuery] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [sectionFilter, setSectionFilter] = useState<TqeSectionCode | 'ALL'>('ALL');
  const [criticalityFilter, setCriticalityFilter] = useState<Criticality | 'ALL'>('ALL');
  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [ownerFilter, setOwnerFilter] = useState<string>('ALL');
  const [clusterFilter, setClusterFilter] = useState<SystemicClusterId | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<FindingStatus | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('number');
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [expandAll, setExpandAll] = useState(false);

  const uniqueAreas = useMemo(
    () => Array.from(new Set(findings.map((f) => f.areaNormalized))).sort(),
    [findings]
  );

  const uniqueOwners = useMemo(
    () =>
      Array.from(new Set(findings.flatMap((f) => f.planOwners))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [findings]
  );

  const matchesCurrentUser = (f: Finding) => {
    if (!currentUser) return false;
    const needleName = currentUser.name.toLowerCase();
    const localPart = currentUser.email.split('@')[0].toLowerCase();
    const owners = [...f.planOwners, ...f.areaOwners]
      .join(' ')
      .toLowerCase();
    return (
      (needleName.length > 2 && owners.includes(needleName)) ||
      owners
        .split(/\s+/)
        .some((token) => token.length > 3 && localPart.includes(token))
    );
  };

  const myFindingsCount = useMemo(
    () => (currentUser ? findings.filter(matchesCurrentUser).length : 0),
    [findings, currentUser]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return findings
      .filter((f) => {
        if (onlyMine && currentUser && !matchesCurrentUser(f)) return false;
        if (sectionFilter !== 'ALL' && f.section !== sectionFilter) return false;
        if (criticalityFilter !== 'ALL' && f.criticality !== criticalityFilter)
          return false;
        if (areaFilter !== 'ALL' && f.areaNormalized !== areaFilter) return false;
        if (ownerFilter !== 'ALL' && !f.planOwners.includes(ownerFilter))
          return false;
        if (clusterFilter !== 'ALL' && f.clusterId !== clusterFilter) return false;
        if (statusFilter !== 'ALL' && f.status !== statusFilter) return false;
        if (!q) return true;
        const haystack = [
          String(f.number),
          f.code,
          f.description,
          f.areaNormalized,
          f.areaOwners.join(' '),
          f.planOwners.join(' '),
          f.immediateAction,
          f.correctiveSteps.map((s) => s.text).join(' '),
          f.observationRaw,
          f.trackingNote,
          f.extraNote,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        const ma = analytics.byFindingId[a.id];
        const mb = analytics.byFindingId[b.id];
        let cmp = 0;
        if (sortBy === 'number') cmp = a.number - b.number;
        else if (sortBy === 'dueDate') cmp = a.dueDate.localeCompare(b.dueDate);
        else if (sortBy === 'plazo')
          cmp = (ma?.plazoDays ?? 0) - (mb?.plazoDays ?? 0);
        else if (sortBy === 'risk')
          cmp = (mb?.riskScore ?? 0) - (ma?.riskScore ?? 0);
        else if (sortBy === 'criticality') {
          const ca = a.criticality === 'Crítico' ? 0 : 1;
          const cb = b.criticality === 'Crítico' ? 0 : 1;
          cmp = ca - cb || a.dueDate.localeCompare(b.dueDate);
        }
        return sortAsc ? cmp : -cmp;
      });
  }, [
    findings,
    query,
    sectionFilter,
    criticalityFilter,
    areaFilter,
    ownerFilter,
    clusterFilter,
    statusFilter,
    onlyMine,
    currentUser,
    sortBy,
    sortAsc,
    analytics.byFindingId,
  ]);

  const hasActiveFilters =
    query !== '' ||
    onlyMine ||
    sectionFilter !== 'ALL' ||
    criticalityFilter !== 'ALL' ||
    areaFilter !== 'ALL' ||
    ownerFilter !== 'ALL' ||
    clusterFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  const clearFilters = () => {
    setQuery('');
    setOnlyMine(false);
    setSectionFilter('ALL');
    setCriticalityFilter('ALL');
    setAreaFilter('ALL');
    setOwnerFilter('ALL');
    setClusterFilter('ALL');
    setStatusFilter('ALL');
  };

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortBy(key);
      setSortAsc(key !== 'risk');
    }
  };

  const toggleExpandRow = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleExpandAll = () => {
    const next = !expandAll;
    setExpandAll(next);
    const map: Record<string, boolean> = {};
    for (const f of findings) map[f.id] = next;
    setExpandedIds(map);
  };

  return (
    <div className="space-y-6">
      {/* Minimalist Faceted Filter Bar */}
      <div className="no-print border-b border-[#E5E5E0] pb-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#84847E]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por código (D17, C8), texto, responsable, POE, evidencia..."
              className="w-full border border-[#D4D4CE] bg-white py-2 pr-3 pl-9 text-[12.5px] text-[#111111] placeholder:text-[#84847E] focus:border-[#111111] focus:outline-none"
            />
          </div>

          {/* Quick Criticality, Mis Hallazgos (Tablet) & Section Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {currentUser && (
              <button
                type="button"
                onClick={() => setOnlyMine(!onlyMine)}
                className={`min-h-[38px] border px-3 py-1.5 font-mono text-[11px] uppercase transition-colors ${
                  onlyMine
                    ? 'border-[#111111] bg-[#111111] text-white'
                    : 'border-[#111111] bg-white text-[#111111] hover:bg-[#F3F3EF]'
                }`}
              >
                Mis Hallazgos ({myFindingsCount})
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setCriticalityFilter(
                  criticalityFilter === 'Crítico' ? 'ALL' : 'Crítico'
                )
              }
              className={`min-h-[38px] border px-3 py-1.5 font-mono text-[11px] uppercase transition-colors ${
                criticalityFilter === 'Crítico'
                  ? 'border-[#C8281C] bg-[#C8281C] text-white'
                  : 'border-[#D4D4CE] text-[#C8281C] hover:border-[#C8281C]'
              }`}
            >
              Solo Críticos ({analytics.criticalCount})
            </button>
            {(['C', 'D', 'E', 'F', 'G', 'I'] as TqeSectionCode[]).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() =>
                  setSectionFilter(sectionFilter === sec ? 'ALL' : sec)
                }
                className={`border px-2.5 py-1.5 font-mono text-[11px] transition-colors ${
                  sectionFilter === sec
                    ? 'border-[#111111] bg-[#111111] text-white'
                    : 'border-[#D4D4CE] text-[#4E4E4A] hover:border-[#111111]'
                }`}
              >
                {sec}
              </button>
            ))}
          </div>
        </div>

        {/* Secondary Dropdown Facets */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.06em] text-[#84847E] uppercase">
              <SlidersHorizontal className="h-3 w-3" /> Filtros:
            </span>
            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="border border-[#E5E5E0] bg-white px-2.5 py-1.5 text-[12px] text-[#111111] focus:border-[#111111] focus:outline-none"
            >
              <option value="ALL">Todas las áreas</option>
              {uniqueAreas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>

            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="border border-[#E5E5E0] bg-white px-2.5 py-1.5 text-[12px] text-[#111111] focus:border-[#111111] focus:outline-none"
            >
              <option value="ALL">Todos los responsables</option>
              {uniqueOwners.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>

            <select
              value={clusterFilter}
              onChange={(e) =>
                setClusterFilter(e.target.value as SystemicClusterId | 'ALL')
              }
              className="border border-[#E5E5E0] bg-white px-2.5 py-1.5 text-[12px] text-[#111111] focus:border-[#111111] focus:outline-none"
            >
              <option value="ALL">Todos los clústeres</option>
              {(Object.keys(CLUSTER_DEFINITIONS) as SystemicClusterId[]).map(
                (cid) => (
                  <option key={cid} value={cid}>
                    {CLUSTER_DEFINITIONS[cid].shortName}
                  </option>
                )
              )}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as FindingStatus | 'ALL')
              }
              className="border border-[#E5E5E0] bg-white px-2.5 py-1.5 text-[12px] text-[#111111] focus:border-[#111111] focus:outline-none"
            >
              <option value="ALL">Todos los estados</option>
              <option value="Pendiente">Pendiente</option>
              <option value="En proceso">En proceso</option>
              <option value="En verificación">En verificación</option>
              <option value="Cerrado">Cerrado</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-2 py-1 font-mono text-[11px] text-[#C8281C] underline underline-offset-4"
              >
                Limpiar
              </button>
            )}
          </div>

          <div className="flex items-center gap-4 font-mono text-[11px] text-[#52524E]">
            <span>
              Mostrando <strong className="text-[#111111]">{filtered.length}</strong> de{' '}
              {findings.length}
            </span>
            <button
              type="button"
              onClick={toggleExpandAll}
              className="border-b border-[#111111] pb-0.5 text-[#111111] hover:opacity-70"
            >
              {expandAll ? 'Contraer detalle' : 'Expandir matriz completa'}
            </button>
          </div>
        </div>
      </div>

      {/* Swiss Editorial Ledger Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[#111111] font-mono text-[10px] tracking-[0.06em] text-[#52524E] uppercase">
              <th className="w-8 py-3 pr-2" />
              <th className="py-3 pr-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('number')}
                  className="inline-flex items-center gap-1 hover:text-[#111111]"
                >
                  N.º / Cód <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="py-3 pr-4">Descripción del Hallazgo &amp; Notas</th>
              <th className="py-3 pr-4 whitespace-nowrap">Área / Resp. Plan</th>
              <th className="py-3 pr-4 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('criticality')}
                  className="inline-flex items-center gap-1 hover:text-[#111111]"
                >
                  Criticidad <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="py-3 pr-4 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('dueDate')}
                  className="inline-flex items-center gap-1 hover:text-[#111111]"
                >
                  Cumplimiento <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="py-3 pr-4 whitespace-nowrap">Avance Plan</th>
              <th className="py-3 pr-4 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('risk')}
                  className="inline-flex items-center gap-1 hover:text-[#111111]"
                >
                  Riesgo <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="py-3 text-right whitespace-nowrap">Estado</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#E5E5E0] text-[13px]">
            {filtered.map((f) => {
              const m = analytics.byFindingId[f.id];
              const isExpanded = !!expandedIds[f.id];
              const isSelected = selectedId === f.id;
              const isCritical = f.criticality === 'Crítico';
              const doneSteps = f.correctiveSteps.filter((s) => s.completed).length;

              return (
                <React.Fragment key={f.id}>
                  <tr
                    className={`group transition-colors ${
                      isSelected
                        ? 'bg-[#F3F3EF]'
                        : 'bg-white hover:bg-[#F8F8F6]'
                    }`}
                  >
                    <td className="py-3.5 pr-2 align-top">
                      <button
                        type="button"
                        onClick={() => toggleExpandRow(f.id)}
                        className="mt-0.5 text-[#84847E] hover:text-[#111111]"
                        aria-label={`Expandir ${f.code}`}
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </button>
                    </td>

                    <td
                      onClick={() => onSelectFinding(f.id)}
                      className="cursor-pointer py-3.5 pr-3 align-top whitespace-nowrap"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] tabular-nums text-[#84847E]">
                          {String(f.number).padStart(2, '0')}
                        </span>
                        <span
                          className={`border px-1.5 py-0.5 font-mono text-[11px] font-medium ${
                            isCritical
                              ? 'border-[#C8281C] bg-[#C8281C] text-white'
                              : 'border-[#111111] bg-white text-[#111111]'
                          }`}
                        >
                          {f.code}
                        </span>
                      </div>
                      <div className="mt-1 font-mono text-[10px] text-[#84847E]">
                        {f.pdfPages || `Sec. ${f.section}`}
                      </div>
                    </td>

                    <td
                      onClick={() => onSelectFinding(f.id)}
                      className="max-w-md cursor-pointer py-3.5 pr-4 align-top"
                    >
                      <p className="leading-[1.48] text-[#111111]">
                        {f.description}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10.5px] text-[#84847E]">
                        <span>{CLUSTER_DEFINITIONS[f.clusterId].shortName}</span>
                        <span>·</span>
                        <span
                          className={
                            f.rootCauseValidated
                              ? 'text-[#17603B]'
                              : 'text-[#9A6700]'
                          }
                        >
                          Causa: {f.rootCauseValidated ? 'Validada' : 'Por validar'}
                        </span>
                        {f.trackingNote && (
                          <>
                            <span>·</span>
                            <span className="text-[#111111]">
                              Nota: {f.trackingNote}
                            </span>
                          </>
                        )}
                        {f.extraNote && (
                          <>
                            <span>·</span>
                            <span className="text-[#111111] italic">
                              BI: {f.extraNote}
                            </span>
                          </>
                        )}
                      </div>
                    </td>

                    <td
                      onClick={() => onSelectFinding(f.id)}
                      className="cursor-pointer py-3.5 pr-4 align-top whitespace-nowrap"
                    >
                      <div className="font-medium text-[#111111]">
                        {f.areaNormalized}
                      </div>
                      <div className="mt-0.5 text-[12px] text-[#52524E]">
                        {f.planOwners.join(' / ')}
                      </div>
                    </td>

                    <td className="py-3.5 pr-4 align-top whitespace-nowrap">
                      {isCritical ? (
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#C8281C] uppercase">
                          <span className="h-1.5 w-1.5 bg-[#C8281C]" />
                          Crítico
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] text-[#52524E]">
                          No crítico
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 pr-4 align-top whitespace-nowrap font-mono tabular-nums">
                      <div className="text-[12px] text-[#111111]">
                        {formatShortDate(f.dueDate)}
                      </div>
                      <div
                        className={`mt-0.5 text-[10.5px] ${
                          f.status === 'Cerrado'
                            ? 'text-[#17603B]'
                            : m.daysRemaining < 0
                            ? 'text-[#C8281C] font-medium'
                            : m.daysRemaining <= 15
                            ? 'text-[#9A6700] font-medium'
                            : 'text-[#84847E]'
                        }`}
                      >
                        {m.plazoDays}d plazo ·{' '}
                        {f.status === 'Cerrado'
                          ? 'Cerrado'
                          : m.daysRemaining < 0
                          ? `Vencido ${Math.abs(m.daysRemaining)}d`
                          : `Faltan ${m.daysRemaining}d`}
                      </div>
                    </td>

                    <td className="py-3.5 pr-4 align-top whitespace-nowrap">
                      <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                        <span>
                          {doneSteps}/{f.correctiveSteps.length}
                        </span>
                        <div className="h-1 w-14 bg-[#E5E5E0]">
                          <div
                            className="h-1 bg-[#111111] transition-all"
                            style={{ width: `${m.stepCompletionPct}%` }}
                          />
                        </div>
                      </div>
                      <div className="mt-1 font-mono text-[10px] text-[#84847E]">
                        Prep. TQE {m.readinessPct}%
                      </div>
                    </td>

                    <td className="py-3.5 pr-4 align-top whitespace-nowrap font-mono tabular-nums">
                      <span
                        className={`text-[12px] font-medium ${
                          m.riskScore >= 70
                            ? 'text-[#C8281C]'
                            : m.riskScore >= 50
                            ? 'text-[#9A6700]'
                            : 'text-[#111111]'
                        }`}
                      >
                        {m.riskScore}
                      </span>
                      <span className="text-[10px] text-[#84847E]">/100</span>
                    </td>

                    <td className="py-3.5 align-top text-right whitespace-nowrap">
                      <select
                        value={f.status}
                        onChange={(e) =>
                          onQuickStatusChange(
                            f.id,
                            e.target.value as FindingStatus
                          )
                        }
                        className={`border bg-white px-2 py-1 font-mono text-[11px] focus:outline-none ${
                          f.status === 'Cerrado'
                            ? 'border-[#17603B] text-[#17603B]'
                            : f.status === 'En verificación'
                            ? 'border-[#111111] text-[#111111]'
                            : 'border-[#D4D4CE] text-[#4E4E4A]'
                        }`}
                      >
                        <option value="Pendiente">Pendiente</option>
                        <option value="En proceso">En proceso</option>
                        <option value="En verificación">En verificación</option>
                        <option value="Cerrado">Cerrado</option>
                      </select>
                    </td>
                  </tr>

                  {/* Expanded Inline Architectural Record */}
                  {isExpanded && (
                    <tr className="bg-[#F8F8F6]">
                      <td />
                      <td colSpan={8} className="py-5 pr-6 pl-0">
                        <div className="grid grid-cols-1 gap-6 border-l border-[#111111] pl-5 lg:grid-cols-12">
                          <div className="space-y-3 lg:col-span-4">
                            <div>
                              <div className="font-mono text-[10px] tracking-[0.06em] text-[#84847E] uppercase">
                                Acción Inmediata (Contención)
                              </div>
                              <p className="mt-1 text-[12.5px] leading-relaxed text-[#111111]">
                                {f.immediateAction}
                              </p>
                            </div>
                            <div>
                              <div className="font-mono text-[10px] tracking-[0.06em] text-[#84847E] uppercase">
                                Causa de la NC
                              </div>
                              <p className="mt-1 text-[12.5px] text-[#4E4E4A]">
                                {f.rootCause}
                              </p>
                            </div>
                            <div>
                              <div className="font-mono text-[10px] tracking-[0.06em] text-[#84847E] uppercase">
                                Evidencia Sugerida (PDF {f.pdfPages})
                              </div>
                              <p className="mt-1 text-[12px] text-[#52524E]">
                                {f.suggestedEvidenceRaw}
                              </p>
                            </div>
                          </div>

                          <div className="lg:col-span-6">
                            <div className="font-mono text-[10px] tracking-[0.06em] text-[#84847E] uppercase">
                              Plan de Acción Correctiva (Clic para verificar)
                            </div>
                            <ul className="mt-2 space-y-2">
                              {f.correctiveSteps.map((st) => (
                                <li
                                  key={st.id}
                                  className="flex items-start gap-2.5 text-[12.5px]"
                                >
                                  <input
                                    type="checkbox"
                                    checked={st.completed}
                                    onChange={() => onToggleStep(f.id, st.id)}
                                    className="mt-0.5 h-3.5 w-3.5 accent-[#111111]"
                                  />
                                  <span
                                    className={
                                      st.completed
                                        ? 'text-[#84847E] line-through'
                                        : 'text-[#111111]'
                                    }
                                  >
                                    <span className="font-mono text-[11px] text-[#84847E]">
                                      {st.order}.{' '}
                                    </span>
                                    {st.text}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="flex flex-col justify-between lg:col-span-2 lg:items-end">
                            <div className="text-[11.5px] text-[#52524E] lg:text-right">
                              <div className="font-mono text-[10px] uppercase text-[#84847E]">
                                Resp. de Área
                              </div>
                              <div className="text-[#111111]">
                                {f.areaOwners.join(' / ')}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onSelectFinding(f.id)}
                              className="mt-4 border border-[#111111] bg-white px-3 py-1.5 font-mono text-[10.5px] uppercase text-[#111111] transition-colors hover:bg-[#111111] hover:text-white"
                            >
                              Abrir Ficha Completa
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>

        {filtered.length === 0 && (
          <div className="border-b border-[#E5E5E0] py-16 text-center">
            <p className="font-serif text-[18px] text-[#111111]">
              Ningún hallazgo coincide con los criterios activos.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 border border-[#111111] px-4 py-1.5 font-mono text-[11px] uppercase hover:bg-[#111111] hover:text-white"
            >
              Restablecer filtros
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
