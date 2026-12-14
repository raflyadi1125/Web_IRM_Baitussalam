import { http } from './api'

interface ApiResponse<T> {
  success: boolean
  data: T
  meta?: Record<string, unknown>
}

export interface ProfilApi {
  id: number
  nama: string
  email: string
  noHp: string | null
  alamat: string | null
  fotoUrl: string | null
  role: 'ADMIN' | 'SEKRETARIS' | 'BENDAHARA' | 'ANGGOTA'
  status: 'PENDING' | 'AKTIF' | 'NONAKTIF'
  createdAt: string
}

export interface UbahProfilBody {
  nama?: string
  noHp?: string
  alamat?: string
}

export const ambilProfil = () => http.get<ApiResponse<ProfilApi>>('/users/me')
export const ubahProfil = (body: UbahProfilBody) => http.patch<ApiResponse<ProfilApi>>('/users/me', body)
export const gantiPassword = (passwordLama: string, passwordBaru: string) =>
  http.post<ApiResponse<null>>('/users/me/password', { passwordLama, passwordBaru })