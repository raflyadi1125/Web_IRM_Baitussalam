// Simpan sebagai: apps/web/src/services/pembayaran.ts
import { http } from './api'

export interface KonfirmasiItem {
  id: number
  orderId: string
  jumlah: number | string
  metodeGateway: string | null
  paidAt: string | null
  user: { id: number; email: string }
  iuran: { id: number; bulan: number; tahun: number }
}

interface ApiResponse<T> {
  success: boolean
  data: T
  meta?: { total?: number }
}

export const daftarKonfirmasi = () => http.get<ApiResponse<KonfirmasiItem[]>>('/pembayaran/konfirmasi')

export const setujuiPembayaran = (orderId: string) =>
  http.post<ApiResponse<unknown>>(`/pembayaran/konfirmasi/${encodeURIComponent(orderId)}/setuju`)

export const tolakPembayaran = (orderId: string, catatan: string) =>
  http.post<ApiResponse<unknown>>(`/pembayaran/konfirmasi/${encodeURIComponent(orderId)}/tolak`, { catatan })