'use client';

import React, { useState } from 'react';
import {
  Criticality,
  Finding,
  SystemicClusterId,
  TqeSectionCode,
} from '@/types/matrix';
import { X } from 'lucide-react';

interface NewFindingModalProps {
  nextNumber: number;
  onClose: () => void;
  onCreate: (finding: Finding) => void;
}

export function NewFindingModal({
  nextNumber,
  onClose,
  onCreate,
}: NewFindingModalProps) {
  const [code, setCode] = useState(`C${nextNumber + 10}`);
  const [section, setSection] = useState<TqeSectionCode>('C');
  const [criticality, setCriticality] = useState<Criticality>('No crítico');
  const [area, setArea] = useState('Calidad');
  const [areaOwner, setAreaOwner] = useState('José de la Cruz');
  const [planOwner, setPlanOwner] = useState('José de la Cruz');
  const [dueDate, setDueDate] = useState('2027-02-28');
  const [clusterId, setClusterId] = useState<SystemicClusterId>('estandarizacion-tecnica');
  const [description, setDescription] = useState('');
  const [immediateAction, setImmediateAction] = useState('');
  const [stepsText, setStepsText] = useState('');
  const [evidenceText, setEvidenceText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !description.trim()) return;

    const cleanCode = code.trim().toUpperCase();
    const steps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((text, idx) => ({
        id: `${cleanCode}-step-${idx + 1}`,
        order: idx + 1,
        text,
        completed: false,
      }));

    const evidences = evidenceText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((label, idx) => ({
        id: `${cleanCode}-ev-${idx + 1}`,
        label,
        verified: false,
      }));

    const created: Finding = {
      id: `finding-${Date.now()}`,
      number: nextNumber,
      code: cleanCode,
      section,
      origin: 'Auditoria Externa',
      client: 'Travis M.',
      auditors: 'Christian Torres / Kevin',
      standard: 'TQE',
      startDate: '2026-11-05',
      closeDate: '2026-11-05',
      issueDate: '2026-11-05',
      type: 'NC',
      criticality,
      description: description.trim(),
      areaRaw: area.trim(),
      areaNormalized: area.trim(),
      areaOwners: areaOwner
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean),
      rootCause: 'Por validar',
      rootCauseValidated: false,
      immediateAction: immediateAction.trim() || 'Por definir',
      correctiveSteps:
        steps.length > 0
          ? steps
          : [
              {
                id: `${cleanCode}-step-1`,
                order: 1,
                text: 'Definir e implementar plan de acción correctiva.',
                completed: false,
              },
            ],
      trackingNote: '',
      extraNote: '',
      planOwners: planOwner
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean),
      dueDate,
      followUpDate: '',
      status: 'En proceso',
      observationRaw: `STN TQE report Nov. 2026 · PE002 · ${criticality}. Evidencia sugerida: ${evidenceText.trim() || 'Por definir'}.`,
      pdfPages: '',
      suggestedEvidenceRaw: evidenceText.trim() || 'Por definir',
      evidenceItems:
        evidences.length > 0
          ? evidences
          : [
              {
                id: `${cleanCode}-ev-1`,
                label: 'Evidencia documental de cierre',
                verified: false,
              },
            ],
      clusterId,
      relatedCodes: [],
    };

    onCreate(created);
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-[#111111] bg-white">
        <div className="flex items-center justify-between border-b border-[#111111] px-6 py-4">
          <div>
            <div className="font-mono text-[10px] tracking-[0.06em] text-[#84847E] uppercase">
              CMT SIG MT 11 · REGISTRO N.º {nextNumber}
            </div>
            <h2 className="font-serif text-[22px] text-[#111111]">
              Registrar Nuevo Hallazgo
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#E5E5E0] p-1.5 hover:border-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#84847E]">
                Código TQE
              </label>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="mt-1 w-full border border-[#111111] px-2.5 py-2 font-mono text-[12px]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#84847E]">
                Sección
              </label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value as TqeSectionCode)}
                className="mt-1 w-full border border-[#D4D4CE] bg-white px-2.5 py-2 font-mono text-[12px]"
              >
                {(['C', 'D', 'E', 'F', 'G', 'I'] as TqeSectionCode[]).map((s) => (
                  <option key={s} value={s}>
                    Sección {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#84847E]">
                Criticidad
              </label>
              <select
                value={criticality}
                onChange={(e) => setCriticality(e.target.value as Criticality)}
                className="mt-1 w-full border border-[#D4D4CE] bg-white px-2.5 py-2 font-mono text-[12px]"
              >
                <option value="No crítico">No crítico</option>
                <option value="Crítico">Crítico</option>
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#84847E]">
                Cumplimiento
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full border border-[#D4D4CE] px-2.5 py-2 font-mono text-[12px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#84847E]">
                Área Involucrada
              </label>
              <input
                required
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="mt-1 w-full border border-[#D4D4CE] px-2.5 py-2 text-[13px]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#84847E]">
                Responsable de Área
              </label>
              <input
                required
                value={areaOwner}
                onChange={(e) => setAreaOwner(e.target.value)}
                className="mt-1 w-full border border-[#D4D4CE] px-2.5 py-2 text-[13px]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#84847E]">
                Responsable Plan (separar /)
              </label>
              <input
                required
                value={planOwner}
                onChange={(e) => setPlanOwner(e.target.value)}
                className="mt-1 w-full border border-[#D4D4CE] px-2.5 py-2 text-[13px]"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-[#84847E]">
              Clúster Sistémico
            </label>
            <select
              value={clusterId}
              onChange={(e) => setClusterId(e.target.value as SystemicClusterId)}
              className="mt-1 w-full border border-[#D4D4CE] bg-white px-2.5 py-2 text-[13px]"
            >
              <option value="almacen-segregacion">Almacén y Segregación</option>
              <option value="humedad-moho">Humedad y Moho</option>
              <option value="defect-rate">Defect Rate 2,2%</option>
              <option value="estandarizacion-tecnica">Criterios Técnicos</option>
              <option value="sgc-certificacion">SGC / ISO 9001</option>
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-[#84847E]">
              Descripción del Hallazgo *
            </label>
            <textarea
              required
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describir la desviación detectada respecto al estándar TQE..."
              className="mt-1 w-full border border-[#D4D4CE] px-3 py-2 text-[13px]"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-[#84847E]">
              Acción Inmediata (Contención)
            </label>
            <input
              value={immediateAction}
              onChange={(e) => setImmediateAction(e.target.value)}
              className="mt-1 w-full border border-[#D4D4CE] px-3 py-2 text-[13px]"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-[#84847E]">
              Acciones Correctivas (una por línea)
            </label>
            <textarea
              rows={3}
              value={stepsText}
              onChange={(e) => setStepsText(e.target.value)}
              placeholder="Elaborar procedimiento...\nCapacitar al personal..."
              className="mt-1 w-full border border-[#D4D4CE] px-3 py-2 text-[13px]"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-[#84847E]">
              Evidencia Sugerida (separada por comas)
            </label>
            <input
              value={evidenceText}
              onChange={(e) => setEvidenceText(e.target.value)}
              placeholder="Procedimiento aprobado, registros de capacitación, fotografías"
              className="mt-1 w-full border border-[#D4D4CE] px-3 py-2 text-[13px]"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E5E5E0] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="border border-[#D4D4CE] px-4 py-2 font-mono text-[11px] uppercase hover:border-[#111111]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="border border-[#111111] bg-[#111111] px-5 py-2 font-mono text-[11px] uppercase text-white hover:bg-white hover:text-[#111111]"
            >
              Incorporar a la Matriz
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
