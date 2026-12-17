'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  DOCUMENT_METADATA,
  INITIAL_FINDINGS,
} from '@/lib/data/cmt-sig-mt-11';
import { Finding, FindingStatus, TabletUserSession } from '@/types/matrix';
import { computeAnalyticsSnapshot } from '@/lib/analytics/statistics';
import {
  exportFindingsToCsv,
  importFindingsFromCsv,
} from '@/lib/utils/csv-io';
import { DocumentMasthead } from '@/components/masthead/DocumentMasthead';
import { TabletSessionBar } from '@/components/tablet/TabletSessionBar';
import { LiveMatrixView } from '@/components/matrix/LiveMatrixView';
import { FindingDossierDrawer } from '@/components/matrix/FindingDossierDrawer';
import { NewFindingModal } from '@/components/matrix/NewFindingModal';
import { StatisticalAnalysisView } from '@/components/analytics/StatisticalAnalysisView';
import { CriticalTimelineView } from '@/components/timeline/CriticalTimelineView';
import { EvidenceAuditView } from '@/components/evidence/EvidenceAuditView';

type ActiveTab = 'matrix' | 'analytics' | 'timeline' | 'evidence';

const STORAGE_KEY = 'cmt-sig-mt-11-findings-v1';
const USER_STORAGE_KEY = 'cmt-sig-mt-11-tablet-user-v1';
const DEFAULT_REF_DATE = '2026-12-16';

export default function HomePage() {
  const [findings, setFindings] = useState<Finding[]>(INITIAL_FINDINGS);
  const [isModified, setIsModified] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('matrix');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [referenceDate, setReferenceDate] = useState<string>(DEFAULT_REF_DATE);
  const [notice, setNotice] = useState<string | null>(null);
  const [tabletUser, setTabletUser] = useState<TabletUserSession | null>(null);
  const [sharePointConfigured, setSharePointConfigured] = useState(false);

  // Hydrate persisted edits & tablet user session from localStorage
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Finding[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setFindings(parsed);
          setIsModified(true);
        }
      }
      const savedUser = window.localStorage.getItem(USER_STORAGE_KEY);
      if (savedUser) {
        const parsedUser = JSON.parse(savedUser) as TabletUserSession;
        if (parsedUser?.email) setTabletUser(parsedUser);
      }
    } catch {
      // Ignore corrupt storage
    }

    fetch('/api/sharepoint/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.configured === 'boolean') {
          setSharePointConfigured(data.configured);
        }
      })
      .catch(() => {
        // Offline / local fallback
      });
  }, []);

  const stampEdit = (f: Finding): Finding => {
    if (!tabletUser) return f;
    return {
      ...f,
      updatedByEmail: tabletUser.email,
      updatedByName: tabletUser.name,
      updatedAt: new Date().toISOString(),
    };
  };

  const handleSetTabletUser = (session: TabletUserSession) => {
    setTabletUser(session);
    try {
      window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore
    }
    flashNotice(`Sesión activa en tablet: ${session.email}`);
  };

  const handleClearTabletUser = () => {
    setTabletUser(null);
    try {
      window.localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const knownOwners = useMemo(
    () =>
      Array.from(
        new Set(findings.flatMap((f) => [...f.planOwners, ...f.areaOwners]))
      ).sort((a, b) => a.localeCompare(b)),
    [findings]
  );

  const persist = (next: Finding[]) => {
    setFindings(next);
    setIsModified(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  };

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const analytics = useMemo(
    () => computeAnalyticsSnapshot(findings, referenceDate),
    [findings, referenceDate]
  );

  const selectedFinding = useMemo(
    () => findings.find((f) => f.id === selectedId) ?? null,
    [findings, selectedId]
  );

  const handleUpdateFinding = (updated: Finding) => {
    persist(
      findings.map((f) => (f.id === updated.id ? stampEdit(updated) : f))
    );
  };

  const handleQuickStatusChange = (id: string, status: FindingStatus) => {
    persist(
      findings.map((f) =>
        f.id === id ? stampEdit({ ...f, status }) : f
      )
    );
  };

  const handleToggleStep = (findingId: string, stepId: string) => {
    const nowIso = new Date().toISOString();
    persist(
      findings.map((f) => {
        if (f.id !== findingId) return f;
        return stampEdit({
          ...f,
          correctiveSteps: f.correctiveSteps.map((s) =>
            s.id === stepId
              ? {
                  ...s,
                  completed: !s.completed,
                  verifiedByEmail: !s.completed
                    ? tabletUser?.email
                    : undefined,
                  verifiedAt: !s.completed ? nowIso : undefined,
                }
              : s
          ),
        });
      })
    );
  };

  const handleToggleEvidence = (findingId: string, evidenceId: string) => {
    const nowIso = new Date().toISOString();
    persist(
      findings.map((f) => {
        if (f.id !== findingId) return f;
        return stampEdit({
          ...f,
          evidenceItems: f.evidenceItems.map((e) =>
            e.id === evidenceId
              ? {
                  ...e,
                  verified: !e.verified,
                  verifiedByEmail: !e.verified
                    ? tabletUser?.email
                    : undefined,
                  verifiedAt: !e.verified ? nowIso : undefined,
                }
              : e
          ),
        });
      })
    );
  };

  const handleToggleRootCauseValid = (findingId: string) => {
    persist(
      findings.map((f) => {
        if (f.id !== findingId) return f;
        const nextValid = !f.rootCauseValidated;
        return stampEdit({
          ...f,
          rootCauseValidated: nextValid,
          rootCause:
            nextValid && f.rootCause.toLowerCase() === 'por validar'
              ? 'Causa raíz validada en comité SIG'
              : f.rootCause,
        });
      })
    );
  };

  const handleSelectByCode = (code: string) => {
    const found = findings.find((f) => f.code === code);
    if (found) setSelectedId(found.id);
  };

  const handleExportCsv = () => {
    const csv = exportFindingsToCsv(findings, DOCUMENT_METADATA);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CMT_SIG_MT_11_Actualizada_${referenceDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    flashNotice('CSV exportado con todos los cambios y avances actualizados.');
  };

  const handleImportCsv = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const imported = importFindingsFromCsv(text);
      if (imported.length === 0) {
        flashNotice('No se reconocieron filas válidas en el archivo CSV.');
        return;
      }
      persist(imported);
      flashNotice(
        `Se importaron ${imported.length} hallazgos desde ${file.name}.`
      );
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleResetOriginal = () => {
    setFindings(INITIAL_FINDINGS);
    setIsModified(false);
    setReferenceDate(DEFAULT_REF_DATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    flashNotice('Matriz restaurada exactamente al documento CSV original.');
  };

  const handleCreateFinding = (created: Finding) => {
    persist([...findings, created]);
    setSelectedId(created.id);
    flashNotice(`Hallazgo ${created.code} incorporado a la matriz.`);
  };

  const nextNumber =
    findings.reduce((max, f) => Math.max(max, f.number), 0) + 1;

  const tabs: Array<{ id: ActiveTab; index: string; label: string; meta: string }> = [
    {
      id: 'matrix',
      index: '01',
      label: 'Matriz Viva',
      meta: `${findings.length} NC`,
    },
    {
      id: 'analytics',
      index: '02',
      label: 'Estadística y Análisis',
      meta: 'Pareto · Box-Plot · HHI',
    },
    {
      id: 'timeline',
      index: '03',
      label: 'Cronograma',
      meta: 'Nov 26 → Jun 27',
    },
    {
      id: 'evidence',
      index: '04',
      label: 'Evidencias y Cierre',
      meta: `${analytics.verifiedEvidence}/${analytics.totalEvidence}`,
    },
  ];

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      <DocumentMasthead
        metadata={DOCUMENT_METADATA}
        analytics={analytics}
        isModified={isModified}
        onExportCsv={handleExportCsv}
        onImportCsv={handleImportCsv}
        onResetOriginal={handleResetOriginal}
        onNewFinding={() => setShowNewModal(true)}
        onPrint={() => window.print()}
      />

      <TabletSessionBar
        user={tabletUser}
        knownOwners={knownOwners}
        sharePointConfigured={sharePointConfigured}
        onSetUser={handleSetTabletUser}
        onClearUser={handleClearTabletUser}
      />

      {/* Editorial Horizontal Index Navigation */}
      <nav
        aria-label="Secciones de la matriz"
        className="no-print sticky top-0 z-30 border-b border-[#E5E5E0] bg-white/95 backdrop-blur-xs"
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between overflow-x-auto px-6 md:px-10">
          <div className="flex items-stretch gap-7">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex items-baseline gap-2 py-4 whitespace-nowrap transition-colors ${
                    active
                      ? 'text-[#111111]'
                      : 'text-[#84847E] hover:text-[#111111]'
                  }`}
                >
                  <span className="font-mono text-[10px]">{tab.index}</span>
                  <span className="text-[13px] font-medium">{tab.label}</span>
                  <span className="hidden font-mono text-[10px] text-[#84847E] sm:inline">
                    ({tab.meta})
                  </span>
                  {active && (
                    <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#111111]" />
                  )}
                </button>
              );
            })}
          </div>

          {notice && (
            <div className="hidden font-mono text-[11px] text-[#17603B] lg:block">
              {notice}
            </div>
          )}
        </div>
      </nav>

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1440px] px-6 py-8 md:px-10 md:py-10">
        {notice && (
          <div className="no-print mb-6 border border-[#111111] bg-[#F8F8F6] px-4 py-2.5 font-mono text-[11.5px] text-[#111111] lg:hidden">
            {notice}
          </div>
        )}

        {activeTab === 'matrix' && (
          <LiveMatrixView
            findings={findings}
            analytics={analytics}
            selectedId={selectedId}
            currentUser={tabletUser}
            onSelectFinding={(id) => setSelectedId(id)}
            onQuickStatusChange={handleQuickStatusChange}
            onToggleStep={handleToggleStep}
          />
        )}

        {activeTab === 'analytics' && (
          <StatisticalAnalysisView
            findings={findings}
            analytics={analytics}
            referenceDate={referenceDate}
            onChangeReferenceDate={setReferenceDate}
            onSelectFinding={(id) => setSelectedId(id)}
            onSelectByCode={handleSelectByCode}
          />
        )}

        {activeTab === 'timeline' && (
          <CriticalTimelineView
            findings={findings}
            analytics={analytics}
            referenceDate={referenceDate}
            onSelectFinding={(id) => setSelectedId(id)}
          />
        )}

        {activeTab === 'evidence' && (
          <EvidenceAuditView
            findings={findings}
            analytics={analytics}
            onToggleEvidence={handleToggleEvidence}
            onToggleRootCauseValid={handleToggleRootCauseValid}
            onSelectFinding={(id) => setSelectedId(id)}
          />
        )}
      </main>

      {/* Architectural Colophon Footer */}
      <footer className="mt-12 border-t border-[#E5E5E0] px-6 py-6 md:px-10">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 font-mono text-[10.5px] text-[#84847E]">
          <span>
            {DOCUMENT_METADATA.code} · {DOCUMENT_METADATA.title} · VERSIÓN{' '}
            {DOCUMENT_METADATA.version}
          </span>
          <span>
            {DOCUMENT_METADATA.reportReference} · {DOCUMENT_METADATA.plantCode} ·{' '}
            {findings.length} REGISTROS DIGITALIZADOS
          </span>
        </div>
      </footer>

      {/* Slide-over Technical Finding Dossier */}
      <FindingDossierDrawer
        finding={selectedFinding}
        metrics={
          selectedFinding ? analytics.byFindingId[selectedFinding.id] : null
        }
        allFindings={findings}
        onClose={() => setSelectedId(null)}
        onUpdate={handleUpdateFinding}
        onSelectByCode={handleSelectByCode}
      />

      {/* New Finding Modal */}
      {showNewModal && (
        <NewFindingModal
          nextNumber={nextNumber}
          onClose={() => setShowNewModal(false)}
          onCreate={handleCreateFinding}
        />
      )}
    </div>
  );
}
