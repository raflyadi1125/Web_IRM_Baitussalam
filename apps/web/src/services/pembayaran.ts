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
  /** true jika anggota mengunggah foto bukti yang bisa dilihat lewat `ambilBukti`. */
  adaBukti: boolean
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

/* ---------- Anggota: unggah foto bukti ---------- */
export type MetodeBukti = 'QRIS' | 'EWALLET' | 'TRANSFER' | 'TUNAI'

/** Kirim foto bukti (sudah dikompres) apa adanya sebagai isi request; metode lewat query string. */
export const unggahBukti = (iuranId: number, metode: MetodeBukti, foto: Blob) =>
  http.post<ApiResponse<{ orderId: string; status: string }>>(`/pembayaran/iuran/${iuranId}/bukti`, foto, {
    params: { metode },
    headers: { 'Content-Type': foto.type },
    timeout: 60000,
  })

/**
 * Ambil foto bukti sebagai Blob. Tidak bisa dipakai langsung di <img src> karena
 * endpoint butuh token login; pakai URL.createObjectURL(blob) untuk menampilkannya.
 */
export const ambilBukti = (orderId: string) =>
  http.get<Blob>(`/pembayaran/order/${encodeURIComponent(orderId)}/bukti`, { responseType: 'blob' })

/* ---------- Bendahara: catat manual ---------- */
export const catatManual = (iuranId: number, metode: 'TUNAI' | 'TRANSFER') =>
  http.post<ApiResponse<unknown>>(`/pembayaran/iuran/${iuranId}/manual`, { metode })