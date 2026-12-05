// Simpan sebagai: apps/web/src/services/pembayaran.ts
import { http } from './api'

interface ApiResponse<T> {
  success: boolean
  data: T
  meta?: { total?: number }
}

/* ---------- Konfirmasi bendahara ---------- */
export interface KonfirmasiItem {
  id: number
  orderId: string
  jumlah: number | string
  metodeGateway: string | null
  paidAt: string | null
  user: { id: number; nama: string }
  iuran: { id: number; bulan: number; tahun: number }
}

export const daftarKonfirmasi = () => http.get<ApiResponse<KonfirmasiItem[]>>('/pembayaran/konfirmasi')

export const setujuiPembayaran = (orderId: string) =>
  http.post<ApiResponse<unknown>>(`/pembayaran/konfirmasi/${encodeURIComponent(orderId)}/setuju`)

export const tolakPembayaran = (orderId: string, catatan: string) =>
  http.post<ApiResponse<unknown>>(`/pembayaran/konfirmasi/${encodeURIComponent(orderId)}/tolak`, { catatan })

/* ---------- Anggota: bayar online ---------- */
export interface SnapResult {
  orderId: string
  snapToken: string | null
  redirectUrl: string | null
  clientKey: string
  snapJsUrl: string
}

export interface StatusPembayaran {
  orderId: string
  status: 'PENDING' | 'DIBAYAR' | 'DIKONFIRMASI' | 'DITOLAK' | 'EXPIRED' | 'FAILED'
  catatan: string | null
  iuranId: number
  iuranStatus: string
}

export const mulaiBayar = (iuranId: number) => http.post<ApiResponse<SnapResult>>(`/pembayaran/iuran/${iuranId}/bayar`)

export const statusPembayaran = (orderId: string) =>
  http.get<ApiResponse<StatusPembayaran>>(`/pembayaran/order/${encodeURIComponent(orderId)}`)

/* ---------- Bendahara: catat manual ---------- */
export const catatManual = (iuranId: number, metode: 'TUNAI' | 'TRANSFER') =>
  http.post<ApiResponse<unknown>>(`/pembayaran/iuran/${iuranId}/manual`, { metode })