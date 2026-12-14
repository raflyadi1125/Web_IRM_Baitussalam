import { http } from './api'

interface ApiResponse<T> {
  success: boolean
  data: T
  meta?: Record<string, unknown>
}

export type UserStatusApi = 'PENDING' | 'AKTIF' | 'NONAKTIF'

export interface UserApi {
  id: number
  nama: string
  email: string
  noHp: string | null
  alamat: string | null
  role: 'ADMIN' | 'SEKRETARIS' | 'BENDAHARA' | 'ANGGOTA'
  status: UserStatusApi
  createdAt: string
}

export interface UserBaru {
  nama: string
  email: string
  password: string
  noHp?: string
  alamat?: string
}

export interface UserUbah {
  nama?: string
  email?: string
  password?: string
  noHp?: string
  alamat?: string
  status?: UserStatusApi
}

const LIMIT = 100

/** Mengambil seluruh anggota (role ANGGOTA), halaman demi halaman. */
export async function listAnggota(): Promise<UserApi[]> {
  const semua: UserApi[] = []
  for (let page = 1; page <= 50; page++) {
    const res = await http.get<ApiResponse<UserApi[]>>('/users', {
      params: { role: 'ANGGOTA', page, limit: LIMIT },
    })
    semua.push(...res.data)
    if (res.data.length < LIMIT) break
  }
  return semua
}

export const buatUser = (body: UserBaru) =>
  http.post<ApiResponse<UserApi>>('/users', { ...body, role: 'ANGGOTA', status: 'AKTIF' })
export const ubahUser = (id: number, body: UserUbah) => http.patch<ApiResponse<UserApi>>(`/users/${id}`, body)
export const hapusUser = (id: number) => http.delete<ApiResponse<null>>(`/users/${id}`)