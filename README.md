# Vista-de-web-

Plataforma web minimalista de digitalización, análisis estadístico y seguimiento para la **Matriz Integrada de Hallazgos y Acciones Correctivas (`CMT SIG MT 11`)** — Auditoría Externa TQE (Travis M. · Planta PE002).

## Módulos incluidos

- **01 · Matriz Viva:** registro digitalizado de los 16 hallazgos NC (`C1`–`I9`), filtros facetados, ficha técnica editable, checklist interactivo de sub-acciones, importación/exportación CSV (UTF-8 BOM) y filtro táctil **Mis Hallazgos** para tablets.
- **02 · Estadística y Análisis:** simulador de fecha de corte SLA, curva acumulada de vencimientos, Tukey Box-Plot + Strip-Plot, Pareto 80/20 (Área / Sección TQE), índices de concentración (HHI y Entropía de Shannon), matriz Área × Responsable y 5 clústeres sistémicos.
- **03 · Cronograma:** Gantt horizontal de ruta crítica (`Nov 2026 → Jun 2027`).
- **04 · Evidencias y Cierre:** matriz de verificación de entregables TQE con citas `PDF pp.` y compuerta de validación de causa raíz.
- **SharePoint (`sharepoint-excels/`):** 4 archivos `.xlsx` con Tablas nativas de Excel listos para importar mediante *Nueva lista → Desde Excel*.

## Ejecución local

```bash
npm install
npm run dev
```

Para conectar con Microsoft SharePoint + Entra ID, copia `.env.example` a `.env.local` y completa tus variables.
