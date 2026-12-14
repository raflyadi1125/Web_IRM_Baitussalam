import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Camera, CheckCircle2, Clock, Loader2, Wallet, X } from "lucide-react";
import UnggahBukti from "../../components/pembayaran/UnggahBukti";
import { useTheme } from "../../contexts/ThemeContext";
import type { ApiError } from "../../services/api";
import { iuranSaya, type IuranApi } from "../../services/keuanganApi";
import { mulaiBayar, statusPembayaran } from "../../services/pembayaran";

interface SnapCallbacks {
  onSuccess?: () => void;
  onPending?: () => void;
  onError?: () => void;
  onClose?: () => void;
}
declare global {
  interface Window {
    snap?: { pay: (token: string, callbacks: SnapCallbacks) => void };
  }
}

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
const tidur = (ms: number) => new Promise((r) => setTimeout(r, ms));

// snap.js dimuat sekali, URL dan client key datang dari backend
let snapPromise: Promise<void> | null = null;
const muatSnap = (url: string, clientKey: string) => {
  if (window.snap) return Promise.resolve();
  snapPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = url;
    s.setAttribute("data-client-key", clientKey);
    s.onload = () => resolve();
    s.onerror = () => {
      snapPromise = null;
      reject(new Error("Gagal memuat halaman pembayaran Midtrans"));
    };
    document.body.appendChild(s);
  });
  return snapPromise;
};

export default function KasAnggota() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [items, setItems] = useState<IuranApi[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  // iuran yang formulir unggah buktinya sedang terbuka
  const [bukaId, setBukaId] = useState<number | null>(null);

  const muat = useCallback(async () => {
    try {
      const res = await iuranSaya();
      setItems(res.data);
      setError("");
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void muat();
  }, [muat]);

  // Setelah membayar, tunggu notifikasi Midtrans masuk ke server (maks ~30 detik)
  const tungguStatus = async (orderId: string) => {
    for (let i = 0; i < 10; i++) {
      await tidur(3000);
      try {
        const res = await statusPembayaran(orderId);
        if (res.data.status !== "PENDING") break;
      } catch {
        break;
      }
    }
    await muat();
  };

  // Pembayaran online lewat Midtrans (pilihan kedua; tidak memerlukan foto bukti)
  const bayarOnline = async (item: IuranApi) => {
    setBusyId(item.id);
    setError("");
    try {
      const { data } = await mulaiBayar(item.id);
      if (!data.snapToken) throw new Error("Token pembayaran tidak tersedia");
      await muatSnap(data.snapJsUrl, data.clientKey);
      window.snap?.pay(data.snapToken, {
        onSuccess: () => void tungguStatus(data.orderId),
        onPending: () => void tungguStatus(data.orderId),
        onError: () => setError("Pembayaran gagal. Silakan coba lagi."),
        onClose: () => void muat(),
      });
    } catch (e) {
      setError((e as ApiError).message ?? "Gagal memulai pembayaran");
    } finally {
      setBusyId(null);
    }
  };

  const c = isDark
    ? {
        card: "border-white/10 bg-white/[0.04]",
        title: "text-white",
        text: "text-white/70",
        muted: "text-white/45",
        divider: "divide-white/10",
        iconWrap: "border-white/10 bg-white/[0.06] text-lime-300",
        btn: "bg-lime-300 text-[#10150c] hover:bg-lime-200",
        ghost: "border-white/15 bg-white/[0.06] text-white hover:border-lime-300/40 hover:text-lime-300",
        ok: "bg-lime-300/15 text-lime-300",
        wait: "bg-amber-400/15 text-amber-300",
        due: "bg-rose-400/15 text-rose-300",
        tolak: "border-rose-400/30 bg-rose-400/10 text-rose-200",
        err: "text-red-300",
      }
    : {
        card: "border-slate-200 bg-white shadow-sm",
        title: "text-slate-900",
        text: "text-slate-600",
        muted: "text-slate-400",
        divider: "divide-slate-100",
        iconWrap: "border-lime-200 bg-lime-50 text-lime-700",
        btn: "bg-lime-400 text-[#10150c] hover:bg-lime-300",
        ghost: "border-slate-200 bg-white text-slate-700 hover:border-lime-500 hover:text-lime-700",
        ok: "bg-lime-100 text-lime-800",
        wait: "bg-amber-100 text-amber-800",
        due: "bg-red-100 text-red-700",
        tolak: "border-red-200 bg-red-50 text-red-800",
        err: "text-red-700",
      };

  const belum = items.filter((i) => i.status === "BELUM_BAYAR");
  const totalTagihan = belum.reduce((s, i) => s + Number(i.jumlah), 0);

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#1d2a16] via-[#121a0e] to-[#0c0f0b] px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full bg-lime-300/10 blur-3xl" />
        <h1 className="relative text-2xl font-semibold tracking-tight sm:text-4xl">Kas Saya</h1>
        <p className="relative mt-3 max-w-3xl text-base leading-relaxed text-white/70 sm:text-lg">
          Lihat tagihan iuran, lalu kirim foto bukti pembayaran (QRIS, e-wallet, transfer, atau tunai) untuk dikonfirmasi bendahara.
        </p>
      </section>

      {error && (
        <p role="alert" className={`rounded-2xl border px-4 py-3 text-sm ${c.card} ${c.err}`}>
          {error}
        </p>
      )}

      <section className={`flex items-center justify-between gap-4 rounded-3xl border p-6 ${c.card}`}>
        <div>
          <p className={`text-sm font-medium ${c.text}`}>Tagihan belum dibayar</p>
          <p className={`mt-2 text-2xl font-semibold tracking-tight ${c.title}`}>{rupiah(totalTagihan)}</p>
          <p className={`mt-1 text-xs ${c.muted}`}>{belum.length} bulan</p>
        </div>
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border ${c.iconWrap}`}>
          <Wallet className="h-5 w-5" />
        </span>
      </section>

      <section className={`overflow-hidden rounded-3xl border ${c.card}`}>
        {loading ? (
          <p className={`px-5 py-10 text-center text-sm ${c.muted}`}>Memuat data...</p>
        ) : items.length === 0 ? (
          <p className={`px-5 py-10 text-center text-sm ${c.muted}`}>Belum ada tagihan iuran.</p>
        ) : (
          <ul className={`divide-y ${c.divider}`}>
            {items.map((i) => {
              const terbaru = i.pembayaran?.[0];
              const menunggu = terbaru?.status === "DIBAYAR";
              const ditolak = terbaru?.status === "DITOLAK";
              const terbuka = bukaId === i.id;
              return (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className={`font-medium ${c.title}`}>
                      Kas {BULAN[i.bulan - 1]} {i.tahun}
                    </p>
                    <p className={`text-sm ${c.text}`}>{rupiah(Number(i.jumlah))}</p>
                    {i.status === "LUNAS" && i.tanggalBayar && (
                      <p className={`text-xs ${c.muted}`}>
                        Dibayar {new Date(i.tanggalBayar).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
                      </p>
                    )}
                  </div>

                  {i.status === "LUNAS" ? (
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${c.ok}`}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Lunas
                    </span>
                  ) : menunggu ? (
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${c.wait}`}>
                      <Clock className="h-3.5 w-3.5" /> Menunggu konfirmasi bendahara
                    </span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${c.due}`}>Belum bayar</span>
                      <button
                        type="button"
                        aria-expanded={terbuka}
                        onClick={() => setBukaId(terbuka ? null : i.id)}
                        className={`inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors ${c.btn}`}
                      >
                        {terbuka ? <X className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
                        {terbuka ? "Tutup" : ditolak ? "Kirim ulang bukti" : "Kirim bukti"}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === i.id}
                        onClick={() => void bayarOnline(i)}
                        className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-60 ${c.ghost}`}
                      >
                        {busyId === i.id && <Loader2 className="h-4 w-4 animate-spin" />}
                        Bayar online
                      </button>
                    </div>
                  )}

                  {/* Alasan penolakan dari bendahara */}
                  {i.status === "BELUM_BAYAR" && ditolak && (
                    <div role="status" className={`flex basis-full items-start gap-2 rounded-2xl border px-4 py-3 text-sm ${c.tolak}`}>
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <p>
                        <span className="font-semibold">Pembayaran sebelumnya ditolak.</span>{" "}
                        {terbaru?.catatan ? `Alasan: ${terbaru.catatan}. ` : ""}
                        Silakan kirim bukti yang benar.
                      </p>
                    </div>
                  )}

                  {/* Formulir unggah bukti */}
                  {i.status === "BELUM_BAYAR" && !menunggu && terbuka && (
                    <div className="basis-full">
                      <UnggahBukti
                        iuranId={i.id}
                        onSukses={() => {
                          setBukaId(null);
                          void muat();
                        }}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}