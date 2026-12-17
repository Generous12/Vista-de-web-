export interface SharePointConfigStatus {
  configured: boolean;
  siteUrl: string;
  lists: {
    hallazgos: string;
    subAcciones: string;
    evidencias: string;
    usuarios: string;
  };
  evidenceDrive: string;
  missingVars: string[];
}

export function getSharePointConfigStatus(): SharePointConfigStatus {
  const siteUrl = process.env.SHAREPOINT_SITE_URL || '';
  const tenantId = process.env.AZURE_AD_TENANT_ID || '';
  const clientId = process.env.AZURE_AD_CLIENT_ID || '';
  const clientSecret = process.env.AZURE_AD_CLIENT_SECRET || '';

  const missingVars: string[] = [];
  if (!siteUrl || siteUrl.includes('TUEMPRESA')) missingVars.push('SHAREPOINT_SITE_URL');
  if (!tenantId) missingVars.push('AZURE_AD_TENANT_ID');
  if (!clientId) missingVars.push('AZURE_AD_CLIENT_ID');
  if (!clientSecret) missingVars.push('AZURE_AD_CLIENT_SECRET');

  return {
    configured: missingVars.length === 0,
    siteUrl: siteUrl || 'https://tuempresa.sharepoint.com/sites/SIG-Matriz-TQE',
    lists: {
      hallazgos:
        process.env.SHAREPOINT_LIST_HALLAZGOS || 'SIG_Hallazgos_CMT_SIG_MT_11',
      subAcciones:
        process.env.SHAREPOINT_LIST_SUBACCIONES || 'SIG_SubAcciones_Checklist',
      evidencias:
        process.env.SHAREPOINT_LIST_EVIDENCIAS || 'SIG_Evidencias_TQE',
      usuarios:
        process.env.SHAREPOINT_LIST_USUARIOS || 'SIG_Directorio_Usuarios',
    },
    evidenceDrive:
      process.env.SHAREPOINT_DRIVE_EVIDENCIAS || 'Evidencias_TQE_PE002',
    missingVars,
  };
}
