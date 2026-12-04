// Simpan sebagai: apps/web/src/components/bendahara/KonfirmasiPembayaranList.tsx
import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { useTheme } from '../../contexts/ThemeContext'
import type { ApiError } from '../../services/api'
import { setujuiPembayaran, tolakPembayaran, type KonfirmasiItem } from '../../services/pembayaran'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const rupiah = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n)

interface Props {
  items: KonfirmasiItem[]
  /** Dipanggil setelah setuju/tolak berhasil, mis. `muat` dari useKonfirmasiPembayaran. */
  onDone: () => void
}

export default function KonfirmasiPembayaranList({ items, onDone }: Props) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const [busy, setBusy] = useState<string | null>(null)
  const [tolakId, setTolakId] = useState<string | null>(null)
  const [alasan, setAlasan] = useState('')
  const [error, setError] = useState('')

  const c = isDark
    ? { title: 'text-white', muted: 'text-white/50', row: 'border-white/10', ok: 'bg-lime-300 text-[#10150c] hover:bg-lime-200', no: 'border-white/15 text-rose-300 hover:bg-rose-400/10', input: 'border-white/10 bg-white/[0.04] text-white placeholder:text-white/40' }
    : { title: 'text-slate-900', muted: 'text-slate-500', row: 'border-slate-100', ok: 'bg-lime-400 text-[#10150c] hover:bg-lime-300', no: 'border-slate-200 text-red-600 hover:bg-red-50', input: 'border-slate-200 bg-white text-slate-900 placeholder:text-slate-400' }

  const jalankan = async (orderId: string, aksi: () => Promise<unknown>) => {
    setBusy(orderId)
    setError('')
    try {
      await aksi()
      setTolakId(null)
      setAlasan('')
      onDone()
    } catch (e) {
      setError((e as ApiError).message)
    } finally {
      setBusy(null)
    }
  }

  if (items.length === 0) {
    return <p className={`px-4 py-6 text-center text-sm ${c.muted}`}>Tidak ada pembayaran yang menunggu konfirmasi.</p>
  }

  return (
    <div>
      {error && <p role="alert" className="px-4 pt-3 text-sm text-red-500">{error}</p>}
      <ul>
        {items.map((it) => (
          <li key={it.orderId} className={`border-b px-4 py-3 last:border-b-0 ${c.row}`}>
            <p className={`text-sm font-medium ${c.title}`}>
              Kas {BULAN[it.iuran.bulan - 1]} {it.iuran.tahun} · {rupiah(Number(it.jumlah))}
            </p>
            <p className={`text-xs ${c.muted}`}>
              {it.user.email} · {it.metodeGateway === 'qris' ? 'QRIS' : (it.metodeGateway ?? 'Online')}
              {it.paidAt ? ` · ${new Date(it.paidAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}
            </p>

            {tolakId === it.orderId ? (
              <div className="mt-2 space-y-2">
                <input
                  value={alasan}
                  onChange={(e) => setAlasan(e.target.value)}
                  placeholder="Alasan penolakan"
                  className={`h-9 w-full rounded-full border px-3 text-xs outline-none ${c.input}`}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy === it.orderId || alasan.trim().length < 3}
                    onClick={() => void jalankan(it.orderId, () => tolakPembayaran(it.orderId, alasan.trim()))}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${c.no}`}
                  >
                    Kirim penolakan
                  </button>
                  <button type="button" onClick={() => setTolakId(null)} className={`px-2 text-xs ${c.muted}`}>
                    Batal
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  disabled={busy === it.orderId}
                  onClick={() => void jalankan(it.orderId, () => setujuiPembayaran(it.orderId))}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${c.ok}`}
                >
                  <Check className="h-3.5 w-3.5" /> Setujui
                </button>
                <button
                  type="button"
                  disabled={busy === it.orderId}
                  onClick={() => setTolakId(it.orderId)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${c.no}`}
                >
                  <X className="h-3.5 w-3.5" /> Tolak
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}