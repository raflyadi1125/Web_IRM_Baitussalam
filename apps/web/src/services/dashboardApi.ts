import { http } from './api'

interface ApiResponse<T> {
  success: boolean
  data: T
  meta?: Record<string, unknown>
}

/** Bentuk respons GET /dashboard (lihat modules/dashboard/dashboard.service.ts). */
export interface DashboardSummary {
  anggotaAktif: number
  /** Jumlah kegiatan per status: DRAFT, DIJADWALKAN, BERLANGSUNG, SELESAI, DIBATALKAN. */
  kegiatan: Record<string, number>
  kegiatanMendatang: { id: number; judul: string; tanggalMulai: string; lokasi: string | null }[]
  pengumumanTerbaru: { id: number; judul: string; createdAt: string }[]
  absensi: {
    HADIR: number
    IZIN: number
    SAKIT: number
    ALPA: number
    persentaseKehadiran: number
  }
  /** Hanya ada untuk role yang berwenang atas keuangan (ADMIN dan BENDAHARA). */
  keuangan?: {
    pemasukan: number
    pengeluaran: number
    saldo: number
    iuranBelumLunas: number
  }
}

export const ringkasanDashboard = () => http.get<ApiResponse<DashboardSummary>>('/dashboard')