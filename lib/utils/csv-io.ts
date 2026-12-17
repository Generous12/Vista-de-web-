import {
  Criticality,
  DocumentMetadata,
  Finding,
  FindingStatus,
  SystemicClusterId,
  TqeSectionCode,
} from '@/types/matrix';
import { formatShortDate } from '@/lib/analytics/statistics';

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportFindingsToCsv(
  findings: Finding[],
  meta: DocumentMetadata
): string {
  const headerLines = [
    `,,,,${escapeCsvCell(meta.title)},,,,,,,,,,,,,,,,,,,`,
    `,,,,"Emitido por:\n${meta.issuedBy}",,,,,,"Código:\n${meta.code}",,,"Versión:\n${meta.version}",,,"Fecha:\n${meta.documentDate}",,,"Página:\n${meta.page}",,,,`,
    `,,,,,,,,,,,,,,,,,,,,,,,`,
  ];

  const columns = [
    'N.º',
    'Origen',
    'Cliente',
    'Entidad auditora',
    'Estándar',
    'Fecha de inicio',
    'Fecha de cierre',
    'Fecha de emisión del hallazgo',
    'Tipo de Hallazgo (NC, OBS)',
    'Descripción del Hallazgo',
    'Área involucrada',
    'Responsable de área',
    'Causa de la NC',
    'Acción Inmediata (contención)',
    'Acción Correctiva (eliminar causa)',
    'Notas de seguimiento',
    'Responsable del Plan de Acción',
    'Fecha de cumplimiento',
    'Fecha de seguimiento',
    'Plazo (días)',
    'Estado',
    'Observación',
    'Nota adicional',
  ];

  const rows = findings
    .slice()
    .sort((a, b) => a.number - b.number)
    .map((f) => {
      const stepsText = f.correctiveSteps
        .map((s) => `${s.order}. ${s.completed ? '[✓] ' : ''}${s.text}`)
        .join('\n');
      const issue = new Date(f.issueDate);
      const due = new Date(f.dueDate);
      const plazo = Math.round(
        (due.getTime() - issue.getTime()) / (1000 * 60 * 60 * 24)
      );

      return [
        String(f.number),
        f.origin,
        f.client,
        f.auditors,
        f.standard,
        formatShortDate(f.startDate),
        formatShortDate(f.closeDate),
        formatShortDate(f.issueDate),
        f.type,
        `${f.code} · ${f.description}`,
        f.areaNormalized,
        f.areaOwners.join(' / '),
        f.rootCause,
        f.immediateAction,
        stepsText,
        f.trackingNote,
        f.planOwners.join(' / '),
        formatShortDate(f.dueDate),
        f.followUpDate ? formatShortDate(f.followUpDate) : '',
        Number.isFinite(plazo) ? String(plazo) : '',
        f.status,
        f.observationRaw,
        f.extraNote,
      ]
        .map(escapeCsvCell)
        .join(',');
    });

  return '\uFEFF' + [...headerLines, columns.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}

/** RFC-4180 CSV parser handling multiline quoted fields */
export function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function dmyToIso(dmy: string): string {
  const trimmed = dmy.trim();
  const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return '';
  const [, d, m, y] = match;
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

function normalizeArea(raw: string): string {
  const cleaned = raw.trim().replace(/\s*\/\s*/g, ' / ');
  const map: Record<string, string> = {
    'Alm. De tela': 'Almacén de Tela',
    'Almacén de avíos': 'Almacén de Avíos',
    SIG: 'SIG',
    Calidad: 'Calidad',
    Acabados: 'Acabados',
    Corte: 'Corte',
    Costura: 'Costura',
  };
  return map[cleaned] || cleaned;
}

function inferCluster(code: string, area: string, desc: string): SystemicClusterId {
  const lc = `${code} ${area} ${desc}`.toLowerCase();
  if (lc.includes('humedad') || lc.includes('secado') || lc.includes('moho')) {
    return 'humedad-moho';
  }
  if (lc.includes('defect rate') || lc.includes('dr)')) {
    return 'defect-rate';
  }
  if (lc.includes('iso 9001') || lc.includes('intertek')) {
    return 'sgc-certificacion';
  }
  if (
    lc.includes('almac') ||
    lc.includes('pallet') ||
    lc.includes('avío') ||
    lc.includes('avio') ||
    lc.includes('rechazad')
  ) {
    return 'almacen-segregacion';
  }
  return 'estandarizacion-tecnica';
}

export function importFindingsFromCsv(csvText: string): Finding[] {
  const rows = parseCsvMatrix(csvText);
  // Find header row starting with N.º or Nº
  const headerIdx = rows.findIndex(
    (r) => (r[0] || '').trim().toLowerCase().startsWith('n.')
  );
  if (headerIdx === -1) return [];

  const dataRows = rows.slice(headerIdx + 1).filter((r) => /^\d+$/.test((r[0] || '').trim()));
  return dataRows.map((r, idx) => {
    const number = Number(r[0].trim());
    const rawDesc = (r[9] || '').trim();
    const codeMatch = rawDesc.match(/^([A-Z]\d+)\s*[·:\-]\s*([\s\S]+)$/);
    const code = codeMatch ? codeMatch[1] : `H${number}`;
    const description = codeMatch ? codeMatch[2].trim() : rawDesc;
    const sectionChar = code[0] as TqeSectionCode;
    const validSections: TqeSectionCode[] = ['C', 'D', 'E', 'F', 'G', 'I'];
    const section = validSections.includes(sectionChar) ? sectionChar : 'C';

    const obs = (r[21] || '').trim();
    const criticality: Criticality = /·\s*crítico/i.test(obs)
      ? 'Crítico'
      : 'No crítico';
    const pdfMatch = obs.match(/PDF\s+(pp?\.\s*[^.]+)/i);
    const pdfPages = pdfMatch ? pdfMatch[1].trim() : '';
    const evMatch = obs.match(/Evidencia sugerida:\s*([\s\S]+)$/i);
    const suggestedEvidenceRaw = evMatch ? evMatch[1].trim() : '';

    const rawSteps = (r[14] || '')
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const correctiveSteps = rawSteps.map((line, i) => {
      const completed = /\[✓\]/.test(line);
      const cleaned = line.replace(/^\d+\.\s*/, '').replace(/^-\s*/, '').replace(/\[✓\]\s*/, '').trim();
      return {
        id: `${code}-step-${i + 1}`,
        order: i + 1,
        text: cleaned,
        completed,
      };
    });

    const evidenceItems = suggestedEvidenceRaw
      ? suggestedEvidenceRaw
          .replace(/\.$/, '')
          .split(/[,;]|\sy\s/)
          .map((s) => s.trim())
          .filter((s) => s.length > 3)
          .map((label, i) => ({
            id: `${code}-ev-${i + 1}`,
            label: label.charAt(0).toUpperCase() + label.slice(1),
            verified: false,
          }))
      : [];

    const areaRaw = r[10] || '';
    const areaNormalized = normalizeArea(areaRaw);
    const rootCause = (r[12] || 'Por validar').trim();
    const statusRaw = (r[20] || 'En proceso').trim();
    const validStatuses: FindingStatus[] = [
      'Pendiente',
      'En proceso',
      'En verificación',
      'Cerrado',
    ];
    const status: FindingStatus = validStatuses.includes(statusRaw as FindingStatus)
      ? (statusRaw as FindingStatus)
      : 'En proceso';

    return {
      id: `finding-imp-${number}-${idx}`,
      number,
      code,
      section,
      origin: (r[1] || 'Auditoria Externa').trim(),
      client: (r[2] || 'Travis M.').trim(),
      auditors: (r[3] || '').trim(),
      standard: (r[4] || 'TQE').trim(),
      startDate: dmyToIso(r[5] || '') || '2026-11-05',
      closeDate: dmyToIso(r[6] || '') || '2026-11-05',
      issueDate: dmyToIso(r[7] || '') || '2026-11-05',
      type: (r[8] || 'NC').trim() === 'OBS' ? 'OBS' : 'NC',
      criticality,
      description,
      areaRaw,
      areaNormalized,
      areaOwners: (r[11] || '')
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean),
      rootCause,
      rootCauseValidated: rootCause.toLowerCase() !== 'por validar' && rootCause.length > 0,
      immediateAction: (r[13] || '').trim(),
      correctiveSteps,
      trackingNote: (r[15] || '').trim(),
      extraNote: (r[22] || '').trim(),
      planOwners: (r[16] || '')
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean),
      dueDate: dmyToIso(r[17] || '') || '2027-01-31',
      followUpDate: dmyToIso(r[18] || ''),
      status,
      observationRaw: obs,
      pdfPages,
      suggestedEvidenceRaw,
      evidenceItems,
      clusterId: inferCluster(code, areaNormalized, description),
      relatedCodes: [],
    };
  });
}
