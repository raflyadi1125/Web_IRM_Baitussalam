import { logAudit } from '../audit/audit.service';

/** Mencatat audit tanpa pernah menggagalkan proses utama. */
export const auditAman = async (...args: Parameters<typeof logAudit>) => {
  try {
    await logAudit(...args);
  } catch (err) {
    console.warn('[audit] gagal mencatat:', (err as Error).message);
  }
};
