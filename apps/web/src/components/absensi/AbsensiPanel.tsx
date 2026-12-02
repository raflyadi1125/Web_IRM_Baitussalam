import { useCallback, useEffect, useMemo, useState } from "react";
import { QrCode, Search, X } from "lucide-react";
// NOTE: sesuaikan path import ini dengan lokasi file Anda
import { useTheme } from "../../contexts/ThemeContext";
import type { Kegiatan } from "../../data/kegiatan";
import {
  DAFTAR_STATUS_ABSEN,
  getAbsensi,
  getDaftarAnggota,
  setAbsensiManual,
  type Absensi,
  type AnggotaAbsen,
  type StatusAbsen,
} from "../../data/absensi";
import QrAbsensi from "./QrAbsensi";

/**
 * Panel absensi satu kegiatan: ubah status manual + tampilkan QR.
 * Simpan sebagai: src/components/absensi/AbsensiPanel.tsx
 */

interface Props {
  kegiatan: Kegiatan;
  onClose: () => void;
}

const formatJam = (iso: string) =>
  new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

export default function AbsensiPanel({ kegiatan, onClose }: Props) {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [anggota, setAnggota] = useState<AnggotaAbsen[]>([]);
  const [absensi, setAbsensi] = useState<Record<number, Absensi>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cari, setCari] = useState("");
  const [showQr, setShowQr] = useState(false);

  const qrBisaDipakai = kegiatan.status === "Berlangsung";

  const muatAbsensi = useCallback(async () => {
    const list = await getAbsensi(kegiatan.id);
    setAbsensi(Object.fromEntries(list.map((a) => [a.anggotaId, a])));
  }, [kegiatan.id]);

  useEffect(() => {
    let batal = false;
    (async () => {
      try {
        const [daftar] = await Promise.all([getDaftarAnggota(), muatAbsensi()]);
        if (!batal) setAnggota(daftar);
      } catch (err) {
        if (!batal) setError(err instanceof Error ? err.message : "Gagal memuat data absensi.");
      } finally {
        if (!batal) setLoading(false);
      }
    })();
    return () => {
      batal = true;
    };
  }, [muatAbsensi]);

  // Saat QR tampil, perbarui daftar tiap 5 detik supaya yang baru scan langsung terlihat
  useEffect(() => {
    if (!showQr) return;
    const i = setInterval(() => void muatAbsensi().catch(() => {}), 5000);
    return () => clearInterval(i);
  }, [showQr, muatAbsensi]);

  // Esc untuk menutup
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const ubahStatus = async (anggotaId: number, status: StatusAbsen) => {
    const sebelum = absensi[anggotaId];
    if (sebelum?.status === status) return;
    setError("");
    // Optimistis: tampilkan dulu, kembalikan jika gagal
    setAbsensi((prev) => ({
      ...prev,
      [anggotaId]: {
        kegiatanId: kegiatan.id,
        anggotaId,
        status,
        metode: "manual",
        waktuAbsen: new Date().toISOString(),
      },
    }));
    try {
      const tersimpan = await setAbsensiManual(kegiatan.id, anggotaId, status);
      setAbsensi((prev) => ({ ...prev, [anggotaId]: tersimpan }));
    } catch (err) {
      setAbsensi((prev) => {
        const next = { ...prev };
        if (sebelum) next[anggotaId] = sebelum;
        else delete next[anggotaId];
        return next;
      });
      setError(err instanceof Error ? err.message : "Gagal menyimpan absensi.");
    }
  };

  const hasil = useMemo(
    () => anggota.filter((a) => a.nama.toLowerCase().includes(cari.trim().toLowerCase())),
    [anggota, cari]
  );

  const hitung = useMemo(() => {
    const h: Record<StatusAbsen, number> = { Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0 };
    anggota.forEach((a) => {
      const s = absensi[a.id]?.status;
      if (s) h[s] += 1;
    });
    return h;
  }, [anggota, absensi]);
  const belum = anggota.length - Object.values(hitung).reduce((x, y) => x + y, 0);

  const c = isDark
    ? {
        modal: "border border-white/10 bg-[#141811] text-white",
        backdrop: "bg-black/60",
        title: "text-white",
        text: "text-white/70",
        muted: "text-white/45",
        line: "border-white/10",
        divider: "divide-white/10",
        chip: "border-white/10 bg-white/[0.04]",
        close: "text-white/50 hover:bg-white/[0.08]",
        input:
          "border-white/10 bg-white/[0.04] text-white placeholder:text-white/40 focus:border-lime-300/50 focus:ring-lime-300/30",
        btnPrimary: "bg-lime-300 text-[#10150c] hover:bg-lime-200",
        btnGhost: "border-white/15 bg-white/[0.06] text-white hover:border-lime-300/40 hover:text-lime-300",
        idle: "border-white/10 text-white/60 hover:bg-white/[0.06] hover:text-white",
        aktif: {
          Hadir: "border-transparent bg-lime-300 text-[#10150c]",
          Izin: "border-transparent bg-sky-300 text-[#0c1a24]",
          Sakit: "border-transparent bg-amber-300 text-[#241a05]",
          Alpa: "border-transparent bg-red-400 text-white",
        } as Record<StatusAbsen, string>,
        error: "text-red-300",
      }
    : {
        modal: "border border-slate-200 bg-white text-slate-900",
        backdrop: "bg-slate-900/40",
        title: "text-slate-900",
        text: "text-slate-600",
        muted: "text-slate-400",
        line: "border-slate-100",
        divider: "divide-slate-100",
        chip: "border-slate-200 bg-slate-50",
        close: "text-slate-400 hover:bg-slate-100",
        input:
          "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-lime-500 focus:ring-lime-300/50",
        btnPrimary: "bg-lime-400 text-[#10150c] hover:bg-lime-300",
        btnGhost: "border-slate-200 bg-white text-slate-700 hover:border-lime-500 hover:text-lime-700",
        idle: "border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800",
        aktif: {
          Hadir: "border-transparent bg-lime-400 text-[#10150c]",
          Izin: "border-transparent bg-sky-500 text-white",
          Sakit: "border-transparent bg-amber-400 text-[#241a05]",
          Alpa: "border-transparent bg-red-500 text-white",
        } as Record<StatusAbsen, string>,
        error: "text-red-700",
      };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm ${c.backdrop}`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Absensi ${kegiatan.nama}`}
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[90vh] w-full max-w-3xl flex-col rounded-3xl shadow-2xl ${c.modal}`}
      >
        {/* Header */}
        <div className={`flex items-start justify-between gap-4 border-b p-6 ${c.line}`}>
          <div className="min-w-0">
            <h3 className={`text-xl font-semibold ${c.title}`}>Absensi</h3>
            <p className={`mt-0.5 truncate text-sm ${c.muted}`}>{kegiatan.nama}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowQr((v) => !v)}
              disabled={!qrBisaDipakai}
              className={`inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${c.btnPrimary}`}
            >
              <QrCode className="h-4 w-4" />
              {showQr ? "Sembunyikan QR" : "Tampilkan QR"}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className={`rounded-full p-2 transition-colors ${c.close}`}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-5 overflow-y-auto p-6">
          {!qrBisaDipakai && (
            <p className={`text-sm ${c.muted}`}>
              QR hanya aktif saat kegiatan berstatus Berlangsung. Absen manual tetap bisa dilakukan.
            </p>
          )}

          {showQr && qrBisaDipakai && (
            <div className={`rounded-3xl border p-6 ${c.chip} ${c.line}`}>
              <QrAbsensi kegiatanId={kegiatan.id} isDark={isDark} />
            </div>
          )}

          {/* Ringkasan */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {([...DAFTAR_STATUS_ABSEN, "Belum"] as const).map((label) => (
              <div key={label} className={`rounded-2xl border px-4 py-3 ${c.chip}`}>
                <p className={`text-xs font-medium ${c.muted}`}>{label === "Belum" ? "Belum absen" : label}</p>
                <p className={`mt-1 text-2xl font-semibold ${c.title}`}>
                  {label === "Belum" ? belum : hitung[label]}
                </p>
              </div>
            ))}
          </div>

          {/* Cari */}
          <div className="relative">
            <Search
              className={`pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 ${c.muted}`}
            />
            <input
              type="text"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari anggota..."
              className={`h-11 w-full rounded-full border pl-11 pr-4 text-sm outline-none transition focus:ring-2 ${c.input}`}
            />
          </div>

          {error && (
            <p role="alert" className={`text-sm ${c.error}`}>
              {error}
            </p>
          )}

          {/* Daftar anggota */}
          {loading ? (
            <p className={`py-10 text-center text-sm ${c.muted}`}>Memuat data...</p>
          ) : hasil.length === 0 ? (
            <p className={`py-10 text-center text-sm ${c.muted}`}>Tidak ada anggota ditemukan.</p>
          ) : (
            <ul className={`divide-y ${c.divider}`}>
              {hasil.map((a) => {
                const rekam = absensi[a.id];
                return (
                  <li
                    key={a.id}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className={`truncate font-medium ${c.title}`}>{a.nama}</p>
                      <p className={`text-xs ${c.muted}`}>
                        {rekam
                          ? `${rekam.metode === "qr" ? "Via QR" : "Manual"} • ${formatJam(rekam.waktuAbsen)}`
                          : "Belum absen"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {DAFTAR_STATUS_ABSEN.map((s) => {
                        const dipilih = rekam?.status === s;
                        return (
                          <button
                            key={s}
                            type="button"
                            aria-pressed={dipilih}
                            onClick={() => void ubahStatus(a.id, s)}
                            className={`h-9 rounded-full border px-4 text-xs font-semibold transition-colors ${
                              dipilih ? c.aktif[s] : c.idle
                            }`}
                          >
                            {s}
                          </button>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className={`flex justify-end border-t px-6 py-4 ${c.line}`}>
          <button
            type="button"
            onClick={onClose}
            className={`h-10 rounded-full border px-6 text-sm font-semibold transition-colors ${c.btnGhost}`}
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}