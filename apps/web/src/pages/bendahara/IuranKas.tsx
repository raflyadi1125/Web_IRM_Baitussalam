import { type FormEvent, useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, Eye, Plus } from "lucide-react";
import PanelKonfirmasi from "../../components/pembayaran/PanelKonfirmasi";
import { useTheme } from "../../contexts/ThemeContext";
import { useKonfirmasiPembayaran } from "../../hooks/useKonfirmasiPembayaran";
import type { ApiError } from "../../services/api";
import { generateIuran, listIuran, type IuranApi } from "../../services/keuanganApi";
import { catatManual } from "../../services/pembayaran";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

const bulanIni = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export default function IuranKasBendahara() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [bulan, setBulan] = useState(bulanIni);
  const [status, setStatus] = useState<"" | "BELUM" | "LUNAS">("");
  const [jumlahTagihan, setJumlahTagihan] = useState("");
  const [items, setItems] = useState<IuranApi[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  // indeks pembayaran yang sedang ditinjau di panel; null = panel tertutup
  const [panelIndex, setPanelIndex] = useState<number | null>(null);

  // Antrean pembayaran yang menunggu konfirmasi (halaman ini hanya untuk bendahara)
  const { items: antrean, total: totalAntrean, muat: muatAntrean } = useKonfirmasiPembayaran(true);

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listIuran({ ...(bulan ? { bulan } : {}), ...(status ? { status } : {}) });
      setItems(res.data);
      setError("");
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setLoading(false);
    }
  }, [bulan, status]);

  useEffect(() => {
    void muat();
  }, [muat]);

  const tutupPanel = useCallback(() => setPanelIndex(null), []);
  const selesaiKonfirmasi = useCallback(async () => {
    await Promise.all([muat(), muatAntrean()]);
  }, [muat, muatAntrean]);

  const buatTagihan = async (e: FormEvent) => {
    e.preventDefault();
    const jumlah = Number(jumlahTagihan);
    if (!bulan) return setError("Pilih bulan terlebih dahulu.");
    if (!jumlah || jumlah <= 0) return setError("Jumlah iuran harus lebih dari 0.");
    setError("");
    setInfo("");
    try {
      const res = await generateIuran(bulan, jumlah);
      setInfo(`${res.data.dibuat} tagihan dibuat untuk ${res.data.totalAnggota} anggota aktif.`);
      await muat();
    } catch (err) {
      setError((err as ApiError).message);
    }
  };

  const catat = async (item: IuranApi, metode: "TUNAI" | "TRANSFER") => {
    const nama = item.user?.nama ?? "anggota";
    if (!window.confirm(`Catat iuran ${BULAN[item.bulan - 1]} ${item.tahun} dari ${nama} sebagai ${metode === "TUNAI" ? "tunai" : "transfer"}?`)) return;
    setBusyId(item.id);
    setError("");
    setInfo("");
    try {
      await catatManual(item.id, metode);
      await muat();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusyId(null);
    }
  };

  // Buka panel pada pembayaran milik iuran tertentu
  const tinjau = (iuranId: number) => {
    const idx = antrean.findIndex((k) => k.iuran.id === iuranId);
    setPanelIndex(idx >= 0 ? idx : 0);
  };

  const c = isDark
    ? {
        card: "border-white/10 bg-white/[0.04]",
        title: "text-white",
        text: "text-white/70",
        muted: "text-white/45",
        divider: "divide-white/10",
        input: "border-white/10 bg-white/[0.04] text-white placeholder:text-white/40 focus:border-lime-300/50 focus:ring-lime-300/30 [color-scheme:dark]",
        btn: "bg-lime-300 text-[#10150c] hover:bg-lime-200",
        ghost: "border-white/15 bg-white/[0.06] text-white hover:border-lime-300/40 hover:text-lime-300",
        thead: "bg-white/[0.04] text-white/60",
        ok: "bg-lime-300/15 text-lime-300",
        wait: "bg-amber-400/15 text-amber-300",
        due: "bg-rose-400/15 text-rose-300",
        err: "text-red-300",
        good: "text-lime-300",
      }
    : {
        card: "border-slate-200 bg-white shadow-sm",
        title: "text-slate-900",
        text: "text-slate-600",
        muted: "text-slate-400",
        divider: "divide-slate-100",
        input: "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-lime-500 focus:ring-lime-300/50",
        btn: "bg-lime-400 text-[#10150c] hover:bg-lime-300",
        ghost: "border-slate-200 bg-white text-slate-700 hover:border-lime-500 hover:text-lime-700",
        thead: "bg-slate-50 text-slate-500",
        ok: "bg-lime-100 text-lime-800",
        wait: "bg-amber-100 text-amber-800",
        due: "bg-red-100 text-red-700",
        err: "text-red-700",
        good: "text-lime-700",
      };
  const inputClass = `h-11 rounded-full border px-4 text-sm outline-none transition focus:ring-2 ${c.input}`;

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#1d2a16] via-[#121a0e] to-[#0c0f0b] px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full bg-lime-300/10 blur-3xl" />
        <h1 className="relative text-2xl font-semibold tracking-tight sm:text-4xl">Iuran Kas</h1>
        <p className="relative mt-3 max-w-3xl text-base leading-relaxed text-white/70 sm:text-lg">
          Buat tagihan bulanan, tinjau bukti pembayaran dari anggota, dan catat pembayaran tunai atau transfer.
        </p>
      </section>

      {error && <p role="alert" className={`rounded-2xl border px-4 py-3 text-sm ${c.card} ${c.err}`}>{error}</p>}
      {info && <p className={`rounded-2xl border px-4 py-3 text-sm ${c.card} ${c.good}`}>{info}</p>}

      {totalAntrean > 0 && (
        <section className={`flex flex-wrap items-center justify-between gap-3 rounded-3xl border p-5 ${c.card}`}>
          <div className="flex items-center gap-3">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${c.wait}`}>
              <Clock className="h-3.5 w-3.5" /> {totalAntrean} menunggu konfirmasi
            </span>
            <p className={`text-sm ${c.text}`}>Periksa foto bukti, lalu setujui atau tolak.</p>
          </div>
          <button type="button" onClick={() => setPanelIndex(0)} className={`inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors ${c.btn}`}>
            <Eye className="h-4 w-4" /> Tinjau pembayaran
          </button>
        </section>
      )}

      <section className={`rounded-3xl border p-6 ${c.card}`}>
        <h2 className={`mb-4 text-base font-semibold ${c.title}`}>Buat tagihan bulanan</h2>
        <form onSubmit={(e) => void buatTagihan(e)} className="flex flex-wrap items-end gap-3">
          <label className={`text-xs font-semibold ${c.text}`}>
            <span className="mb-1.5 block">Bulan</span>
            <input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} className={inputClass} />
          </label>
          <label className={`text-xs font-semibold ${c.text}`}>
            <span className="mb-1.5 block">Iuran per anggota (Rp)</span>
            <input type="number" min={0} value={jumlahTagihan} onChange={(e) => setJumlahTagihan(e.target.value)} placeholder="0" className={inputClass} />
          </label>
          <button type="submit" className={`inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors ${c.btn}`}>
            <Plus className="h-4 w-4" /> Buat tagihan
          </button>
        </form>
        <p className={`mt-3 text-xs ${c.muted}`}>Tagihan dibuat untuk semua anggota aktif. Tagihan yang sudah ada untuk bulan itu tidak digandakan.</p>
      </section>

      <section className="flex flex-wrap items-center gap-3">
        <select value={status} onChange={(e) => setStatus(e.target.value as "" | "BELUM" | "LUNAS")} className={inputClass}>
          <option value="">Semua status</option>
          <option value="BELUM">Belum bayar</option>
          <option value="LUNAS">Lunas</option>
        </select>
        <button type="button" onClick={() => setBulan("")} className={`h-11 rounded-full border px-5 text-sm font-semibold transition-colors ${c.ghost}`}>
          Semua bulan
        </button>
      </section>

      <section className={`overflow-hidden rounded-3xl border ${c.card}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className={`text-left ${c.thead}`}>
              <tr>
                <th className="px-5 py-3.5 font-medium">Anggota</th>
                <th className="px-5 py-3.5 font-medium">Periode</th>
                <th className="px-5 py-3.5 text-right font-medium">Jumlah</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${c.divider}`}>
              {loading ? (
                <tr><td colSpan={5} className={`px-5 py-10 text-center ${c.muted}`}>Memuat data...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={5} className={`px-5 py-10 text-center ${c.muted}`}>Tidak ada iuran.</td></tr>
              ) : (
                items.map((i) => {
                  const menunggu = i.pembayaran?.[0]?.status === "DIBAYAR";
                  return (
                    <tr key={i.id}>
                      <td className={`px-5 py-4 font-medium ${c.title}`}>{i.user?.nama ?? `#${i.userId}`}</td>
                      <td className={`whitespace-nowrap px-5 py-4 ${c.text}`}>{BULAN[i.bulan - 1]} {i.tahun}</td>
                      <td className={`whitespace-nowrap px-5 py-4 text-right ${c.text}`}>{rupiah(Number(i.jumlah))}</td>
                      <td className="px-5 py-4">
                        {i.status === "LUNAS" ? (
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${c.ok}`}><CheckCircle2 className="h-3.5 w-3.5" /> Lunas</span>
                        ) : menunggu ? (
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${c.wait}`}><Clock className="h-3.5 w-3.5" /> Menunggu konfirmasi</span>
                        ) : (
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${c.due}`}>Belum bayar</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        {menunggu && (
                          <button type="button" onClick={() => tinjau(i.id)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${c.ghost}`}>
                            <Eye className="h-3.5 w-3.5" /> Tinjau bukti
                          </button>
                        )}
                        {i.status === "BELUM_BAYAR" && !menunggu && (
                          <>
                            <button type="button" disabled={busyId === i.id} onClick={() => void catat(i, "TUNAI")} className={`mr-2 rounded-full border px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${c.ghost}`}>
                              Catat tunai
                            </button>
                            <button type="button" disabled={busyId === i.id} onClick={() => void catat(i, "TRANSFER")} className={`rounded-full border px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${c.ghost}`}>
                              Catat transfer
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {panelIndex !== null && antrean.length > 0 && (
        <PanelKonfirmasi items={antrean} mulaiDari={panelIndex} onTutup={tutupPanel} onSelesai={selesaiKonfirmasi} />
      )}
    </div>
  );
}