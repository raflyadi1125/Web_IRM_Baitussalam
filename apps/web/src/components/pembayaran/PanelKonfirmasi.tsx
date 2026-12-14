import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, ImageOff, X, XCircle } from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext";
import type { ApiError } from "../../services/api";
import { ambilBukti, setujuiPembayaran, tolakPembayaran, type KonfirmasiItem } from "../../services/pembayaran";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

const LABEL_METODE: Record<string, string> = {
  qris: "QRIS",
  ewallet: "E-wallet",
  bank_transfer: "Transfer bank",
  cash: "Tunai (cash)",
  gopay: "GoPay",
  shopeepay: "ShopeePay",
};
const labelMetode = (m: string | null) => (m ? (LABEL_METODE[m] ?? m.replace(/_/g, " ").toUpperCase()) : "-");

interface Props {
  items: KonfirmasiItem[];
  /** Indeks pembayaran yang dibuka pertama kali. */
  mulaiDari?: number;
  onTutup: () => void;
  /** Dipanggil setelah setuju/tolak berhasil; harus memuat ulang daftar `items`. */
  onSelesai: () => void | Promise<void>;
}

export default function PanelKonfirmasi({ items, mulaiDari = 0, onTutup, onSelesai }: Props) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [index, setIndex] = useState(mulaiDari);
  const [gambar, setGambar] = useState("");
  const [loadingGambar, setLoadingGambar] = useState(false);
  const [errGambar, setErrGambar] = useState("");
  const [zoom, setZoom] = useState(false);
  const [modeTolak, setModeTolak] = useState(false);
  const [catatan, setCatatan] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const total = items.length;
  const posisi = Math.min(index, Math.max(total - 1, 0));
  const item: KonfirmasiItem | undefined = items[posisi];
  const orderId = item?.orderId;
  const adaBukti = item?.adaBukti;

  // Daftar habis (semua sudah diproses): tutup panel
  useEffect(() => {
    if (total === 0) onTutup();
  }, [total, onTutup]);

  // Muat foto bukti setiap pindah pembayaran
  useEffect(() => {
    setZoom(false);
    setModeTolak(false);
    setCatatan("");
    setError("");
    setErrGambar("");
    if (!orderId || !adaBukti) {
      setGambar("");
      return;
    }
    let batal = false;
    let url = "";
    setLoadingGambar(true);
    setGambar("");
    ambilBukti(orderId)
      .then((blob) => {
        if (batal) return;
        url = URL.createObjectURL(blob);
        setGambar(url);
      })
      .catch((e) => {
        if (!batal) setErrGambar((e as ApiError).message);
      })
      .finally(() => {
        if (!batal) setLoadingGambar(false);
      });
    return () => {
      batal = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [orderId, adaBukti]);

  const sebelumnya = useCallback(() => setIndex((i) => Math.max(0, Math.min(i, total - 1) - 1)), [total]);
  const berikutnya = useCallback(() => setIndex((i) => Math.min(total - 1, Math.min(i, total - 1) + 1)), [total]);

  // Pintasan keyboard: Esc tutup, panah kiri/kanan pindah (tidak aktif saat mengetik alasan)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onTutup();
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT")) return;
      if (e.key === "ArrowLeft") sebelumnya();
      if (e.key === "ArrowRight") berikutnya();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onTutup, sebelumnya, berikutnya]);

  const setuju = async () => {
    if (!item) return;
    if (!window.confirm(`Setujui pembayaran ${item.user.nama} sebesar ${rupiah(Number(item.jumlah))}? Iuran akan menjadi lunas dan masuk ke saldo.`)) return;
    setBusy(true);
    setError("");
    try {
      await setujuiPembayaran(item.orderId);
      await onSelesai();
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const kirimTolak = async () => {
    if (!item) return;
    const alasan = catatan.trim();
    if (alasan.length < 3) return setError("Alasan penolakan wajib diisi (minimal 3 karakter).");
    setBusy(true);
    setError("");
    try {
      await tolakPembayaran(item.orderId, alasan);
      await onSelesai();
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const c = isDark
    ? {
        panel: "border-white/10 bg-[#10150c] text-white",
        sub: "text-white/60",
        muted: "text-white/45",
        divider: "border-white/10",
        stage: "bg-black/40",
        ok: "bg-lime-300 text-[#10150c] hover:bg-lime-200",
        no: "border-rose-400/40 text-rose-300 hover:bg-rose-400/10",
        ghost: "border-white/15 bg-white/[0.06] text-white hover:border-lime-300/40",
        input: "border-white/10 bg-white/[0.04] text-white placeholder:text-white/40 focus:border-lime-300/50",
        err: "text-red-300",
      }
    : {
        panel: "border-slate-200 bg-white text-slate-900",
        sub: "text-slate-600",
        muted: "text-slate-400",
        divider: "border-slate-200",
        stage: "bg-slate-100",
        ok: "bg-lime-400 text-[#10150c] hover:bg-lime-300",
        no: "border-red-300 text-red-700 hover:bg-red-50",
        ghost: "border-slate-200 bg-white text-slate-700 hover:border-lime-500",
        input: "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-lime-500",
        err: "text-red-700",
      };

  if (!item) return null;

  const baris = (label: string, nilai: string) => (
    <div className={`flex items-start justify-between gap-4 border-b py-3 text-sm ${c.divider}`}>
      <dt className={c.sub}>{label}</dt>
      <dd className="text-right font-medium">{nilai}</dd>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Konfirmasi pembayaran">
      <div className={`flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-3xl border ${c.panel}`}>
        <header className={`flex items-center justify-between gap-3 border-b px-5 py-3 ${c.divider}`}>
          <div className="flex items-center gap-2">
            <button type="button" onClick={sebelumnya} disabled={posisi === 0 || busy} aria-label="Sebelumnya" className={`rounded-full border p-2 disabled:opacity-40 ${c.ghost}`}>
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className={`text-sm font-semibold ${c.sub}`}>{posisi + 1} dari {total}</span>
            <button type="button" onClick={berikutnya} disabled={posisi >= total - 1 || busy} aria-label="Berikutnya" className={`rounded-full border p-2 disabled:opacity-40 ${c.ghost}`}>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button type="button" onClick={onTutup} aria-label="Tutup" className={`rounded-full border p-2 ${c.ghost}`}>
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[3fr_2fr]">
          {/* Kiri: foto bukti */}
          <div className={`flex min-h-[260px] items-center justify-center overflow-auto p-4 ${c.stage}`}>
            {!item.adaBukti ? (
              <div className={`flex flex-col items-center gap-2 text-sm ${c.muted}`}>
                <ImageOff className="h-8 w-8" />
                <p>Pembayaran ini tidak memiliki foto bukti.</p>
                <p className="text-xs">(Dibayar lewat gateway online; datanya ada di panel kanan.)</p>
              </div>
            ) : loadingGambar ? (
              <p className={`text-sm ${c.muted}`}>Memuat foto bukti...</p>
            ) : errGambar ? (
              <div className={`flex flex-col items-center gap-2 text-sm ${c.err}`}>
                <ImageOff className="h-8 w-8" />
                <p>Foto bukti gagal dimuat: {errGambar}</p>
              </div>
            ) : gambar ? (
              <img
                src={gambar}
                alt={`Bukti pembayaran ${item.user.nama}`}
                onClick={() => setZoom((z) => !z)}
                className={`rounded-xl ${zoom ? "max-w-none cursor-zoom-out" : "max-h-[70vh] max-w-full cursor-zoom-in object-contain"}`}
                style={zoom ? { width: "160%" } : undefined}
              />
            ) : null}
          </div>

          {/* Kanan: data dan aksi */}
          <div className="flex flex-col p-5">
            <h2 className="text-lg font-semibold">{item.user.nama}</h2>
            <dl className="mt-2">
              {baris("Periode iuran", `${BULAN[item.iuran.bulan - 1]} ${item.iuran.tahun}`)}
              {baris("Jumlah", rupiah(Number(item.jumlah)))}
              {baris("Metode", labelMetode(item.metodeGateway))}
              {baris("Waktu kirim", item.paidAt ? new Date(item.paidAt).toLocaleString("id-ID") : "-")}
              {baris("Kode pembayaran", item.orderId)}
            </dl>

            {error && <p role="alert" className={`mt-3 text-sm ${c.err}`}>{error}</p>}

            <div className="mt-auto space-y-3 pt-5">
              {modeTolak ? (
                <>
                  <label className="block text-xs font-semibold">
                    <span className={`mb-1.5 block ${c.sub}`}>Alasan penolakan (dilihat anggota)</span>
                    <textarea
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      rows={3}
                      maxLength={300}
                      placeholder="Contoh: foto buram, jumlah tidak sesuai"
                      className={`w-full rounded-2xl border px-4 py-3 text-sm outline-none ${c.input}`}
                    />
                  </label>
                  <div className="flex gap-2">
                    <button type="button" disabled={busy} onClick={() => void kirimTolak()} className={`inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border text-sm font-semibold disabled:opacity-60 ${c.no}`}>
                      <XCircle className="h-4 w-4" /> Kirim penolakan
                    </button>
                    <button type="button" disabled={busy} onClick={() => { setModeTolak(false); setError(""); }} className={`h-11 rounded-full border px-5 text-sm font-semibold ${c.ghost}`}>
                      Batal
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex gap-2">
                  <button type="button" disabled={busy} onClick={() => void setuju()} className={`inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors disabled:opacity-60 ${c.ok}`}>
                    <CheckCircle2 className="h-4 w-4" /> Setujui
                  </button>
                  <button type="button" disabled={busy} onClick={() => setModeTolak(true)} className={`inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border text-sm font-semibold disabled:opacity-60 ${c.no}`}>
                    <XCircle className="h-4 w-4" /> Tolak
                  </button>
                </div>
              )}
              <p className={`text-xs ${c.muted}`}>Klik foto untuk memperbesar. Panah kiri/kanan untuk pindah, Esc untuk menutup.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}