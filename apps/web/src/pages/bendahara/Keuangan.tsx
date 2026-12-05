import { type FormEvent, useMemo, useState } from "react";
import { Search, Wallet, TrendingUp, TrendingDown, Pencil, Trash2, Plus, Save, Tag } from "lucide-react";
import OptionCards from "../../components/OptionCards";
import { useTheme } from "../../contexts/ThemeContext";
import { useTransaksiApi, type Jenis, type TransaksiLokal } from "../../hooks/useTransaksiApi";
import type { ApiError } from "../../services/api";

const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

// "T00:00:00" supaya tanggal dibaca sebagai waktu lokal (bukan UTC)
const formatTanggal = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

// Tanggal hari ini (zona waktu lokal). toISOString() memakai UTC sehingga dini hari WIB bisa terbaca kemarin.
const hariIni = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

interface FormState {
  tanggal: string;
  keterangan: string;
  jenis: Jenis;
  /** Kosong = pakai kategori pertama dari jenis yang dipilih */
  kategoriId: string;
  jumlah: string;
}

const formKosong = (): FormState => ({
  tanggal: hariIni(),
  keterangan: "",
  jenis: "Pemasukan",
  kategoriId: "",
  jumlah: "",
});

export default function KeuanganBendahara() {
  // Data diambil dari backend (database), bukan lagi data dummy di memori
  const { data, kategori, ringkasan, loading, errorApi, add, update, remove } = useTransaksiApi();

  const [form, setForm] = useState<FormState>(formKosong);
  const [editId, setEditId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [aksiError, setAksiError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"Semua" | Jenis>("Semua");
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const daftarKategori = kategori[form.jenis];
  const kategoriTerpilih = form.kategoriId || String(daftarKategori[0]?.id ?? "");

  const hasil = useMemo(
    () =>
      data
        .filter(
          (t) =>
            (filter === "Semua" || t.jenis === filter) &&
            t.keterangan.toLowerCase().includes(search.toLowerCase())
        )
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.id - a.id),
    [data, search, filter]
  );

  const handleJenisChange = (jenis: Jenis) => {
    // Reset kategori ke kategori pertama dari jenis yang dipilih
    setForm((prev) => ({ ...prev, jenis, kategoriId: "" }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const jumlah = Number(form.jumlah);
    const kategoriId = Number(kategoriTerpilih);

    if (!form.keterangan.trim()) return setError("Keterangan wajib diisi.");
    if (!form.tanggal) return setError("Tanggal wajib diisi.");
    if (!jumlah || jumlah <= 0) return setError("Jumlah harus lebih dari 0.");
    if (!kategoriId) return setError("Belum ada kategori untuk jenis ini. Tambahkan kategori keuangan terlebih dahulu.");
    setError("");

    const payload = {
      tanggal: form.tanggal,
      keterangan: form.keterangan.trim(),
      kategoriId,
      jenis: form.jenis,
      jumlah,
    };

    setSaving(true);
    try {
      if (editId !== null) await update(editId, payload);
      else await add(payload);
      tutupForm();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (t: TransaksiLokal) => {
    setShowForm(true);
    setEditId(t.id);
    setForm({
      tanggal: t.tanggal,
      keterangan: t.keterangan,
      jenis: t.jenis,
      kategoriId: String(t.kategoriId),
      jumlah: String(t.jumlah),
    });
    setError("");
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Hapus transaksi ini?")) return;
    setAksiError("");
    try {
      await remove(id);
      if (editId === id) tutupForm();
    } catch (err) {
      setAksiError((err as ApiError).message);
    }
  };

  const tutupForm = () => {
    setShowForm(false);
    setEditId(null);
    setForm(formKosong());
    setError("");
  };

  // Token warna sesuai tema (sama dengan dashboard admin)
  const c = isDark
    ? {
        card: "border-white/10 bg-white/[0.04]",
        modal: "border-white/10 bg-[#141811]",
        title: "text-white",
        text: "text-white/70",
        muted: "text-white/45",
        divider: "divide-white/10",
        iconWrap: "border-white/10 bg-white/[0.06] text-lime-300",
        input:
          "border-white/10 bg-white/[0.04] text-white placeholder:text-white/40 focus:border-lime-300/50 focus:ring-lime-300/30 [color-scheme:dark]",
        segment: "border-white/10 bg-white/[0.04]",
        segActive: "bg-lime-300 text-[#10150c]",
        segIdle: "text-white/60 hover:text-white",
        btnPrimary: "bg-lime-300 text-[#10150c] hover:bg-lime-200",
        btnGhost: "border-white/15 bg-white/[0.06] text-white hover:border-lime-300/40 hover:text-lime-300",
        thead: "bg-white/[0.04] text-white/60",
        row: "hover:bg-white/[0.03]",
        fieldError: "text-red-300",
        inText: "text-lime-300",
        outText: "text-rose-300",
        badgeIn: "bg-lime-300/15 text-lime-300",
        badgeOut: "bg-rose-400/15 text-rose-300",
        actEdit: "text-lime-300 hover:bg-lime-300/10",
        actDel: "text-rose-300 hover:bg-rose-400/10",
      }
    : {
        card: "border-slate-200 bg-white shadow-sm",
        modal: "border-slate-200 bg-white",
        title: "text-slate-900",
        text: "text-slate-600",
        muted: "text-slate-400",
        divider: "divide-slate-100",
        iconWrap: "border-lime-200 bg-lime-50 text-lime-700",
        input:
          "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-lime-500 focus:ring-lime-300/50",
        segment: "border-slate-200 bg-slate-50",
        segActive: "bg-lime-400 text-[#10150c]",
        segIdle: "text-slate-500 hover:text-slate-800",
        btnPrimary: "bg-lime-400 text-[#10150c] hover:bg-lime-300",
        btnGhost: "border-slate-200 bg-white text-slate-700 hover:border-lime-500 hover:text-lime-700",
        thead: "bg-slate-50 text-slate-500",
        row: "hover:bg-slate-50",
        fieldError: "text-red-700",
        inText: "text-lime-700",
        outText: "text-red-600",
        badgeIn: "bg-lime-100 text-lime-800",
        badgeOut: "bg-red-100 text-red-700",
        actEdit: "text-lime-700 hover:bg-lime-50",
        actDel: "text-red-600 hover:bg-red-50",
      };

  const card = `rounded-3xl border p-6 ${c.card}`;
  const inputClass = `h-11 w-full rounded-full border px-4 text-sm outline-none transition focus:ring-2 ${c.input}`;
  const labelClass = `mb-1.5 block text-xs font-semibold ${c.text}`;

  const ringkasanKartu = [
    { label: "Total Pemasukan", value: rupiah(ringkasan.totalMasuk), icon: TrendingUp, tone: c.inText },
    { label: "Total Pengeluaran", value: rupiah(ringkasan.totalKeluar), icon: TrendingDown, tone: c.outText },
    { label: "Saldo", value: rupiah(ringkasan.saldo), icon: Wallet, tone: c.title },
  ];

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#1d2a16] via-[#121a0e] to-[#0c0f0b] px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -right-20 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full border-[28px] border-lime-300/[0.06]" />
        <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full bg-lime-300/10 blur-3xl" />

        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="max-w-3xl text-2xl font-semibold tracking-tight sm:text-4xl">Keuangan</h1>
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-white/70 sm:text-lg">
              Catat dan kelola pemasukan serta pengeluaran.
            </p>
          </div>
          {!showForm && (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-lime-300 px-6 py-3 text-sm font-semibold text-[#10150c] shadow-[0_0_24px_rgba(190,242,100,0.25)] transition-colors hover:bg-lime-200"
            >
              <Plus className="h-4 w-4" />
              Tambah Transaksi
            </button>
          )}
        </div>
      </section>

      {errorApi && (
        <p role="alert" className={`rounded-2xl border px-4 py-3 text-sm ${c.card} ${c.fieldError}`}>
          Gagal memuat data: {errorApi}
        </p>
      )}
      {aksiError && (
        <p role="alert" className={`rounded-2xl border px-4 py-3 text-sm ${c.card} ${c.fieldError}`}>
          {aksiError}
        </p>
      )}

      {/* Ringkasan */}
      <section className="grid gap-5 sm:grid-cols-3">
        {ringkasanKartu.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className={`${card} min-w-0`}>
            <div className="flex items-start justify-between gap-3">
              <p className={`text-sm font-medium ${c.text}`}>{label}</p>
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border ${c.iconWrap}`}>
                <Icon className="h-5 w-5" />
              </span>
            </div>
            <p className={`mt-4 truncate text-2xl font-semibold tracking-tight ${tone}`} title={value}>
              {value}
            </p>
          </div>
        ))}
      </section>

      {/* Filter */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className={`pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 ${c.muted}`}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari transaksi..."
            className={`${inputClass} pl-11`}
          />
        </div>
        <div className={`flex flex-wrap rounded-full border p-1 ${c.segment}`}>
          {(["Semua", "Pemasukan", "Pengeluaran"] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setFilter(opt)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                filter === opt ? c.segActive : c.segIdle
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </section>

      {/* Tabel */}
      <section className={`overflow-hidden rounded-3xl border ${c.card}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className={`text-left ${c.thead}`}>
              <tr>
                <th className="px-5 py-3.5 font-medium">Tanggal</th>
                <th className="px-5 py-3.5 font-medium">Keterangan</th>
                <th className="px-5 py-3.5 font-medium">Jenis</th>
                <th className="px-5 py-3.5 text-right font-medium">Jumlah</th>
                <th className="px-5 py-3.5 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${c.divider}`}>
              {loading ? (
                <tr>
                  <td colSpan={5} className={`px-5 py-10 text-center ${c.muted}`}>
                    Memuat data...
                  </td>
                </tr>
              ) : hasil.length === 0 ? (
                <tr>
                  <td colSpan={5} className={`px-5 py-10 text-center ${c.muted}`}>
                    Tidak ada transaksi.
                  </td>
                </tr>
              ) : (
                hasil.map((t) => {
                  const masuk = t.jenis === "Pemasukan";
                  return (
                    <tr key={t.id} className={`transition-colors ${c.row}`}>
                      <td className={`whitespace-nowrap px-5 py-4 ${c.text}`}>{formatTanggal(t.tanggal)}</td>
                      <td className="px-5 py-4">
                        <p className={`font-medium ${c.title}`}>{t.keterangan}</p>
                        <p className={`text-xs ${c.muted}`}>{t.kategori}</p>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            masuk ? c.badgeIn : c.badgeOut
                          }`}
                        >
                          {t.jenis}
                        </span>
                      </td>
                      <td
                        className={`whitespace-nowrap px-5 py-4 text-right font-semibold ${
                          masuk ? c.inText : c.outText
                        }`}
                      >
                        {rupiah(t.jumlah)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleEdit(t)}
                          aria-label={`Edit ${t.keterangan}`}
                          className={`mr-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${c.actEdit}`}
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(t.id)}
                          aria-label={`Hapus ${t.keterangan}`}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${c.actDel}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Hapus
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Form tambah / edit (popup) */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onKeyDown={(e) => e.key === "Escape" && tutupForm()}
        >
          <form
            onSubmit={(e) => void handleSubmit(e)}
            noValidate
            role="dialog"
            aria-modal="true"
            aria-label="Form transaksi"
            className={`max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl border p-6 shadow-2xl ${c.modal}`}
          >
            <h2 className={`text-lg font-semibold ${c.title}`}>
              {editId !== null ? "Edit Transaksi" : "Tambah Transaksi"}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="keu-tanggal" className={labelClass}>
                  Tanggal
                </label>
                <input
                  id="keu-tanggal"
                  autoFocus
                  type="date"
                  value={form.tanggal}
                  onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                  className={inputClass}
                />
              </div>
              <OptionCards<Jenis>
                className="sm:col-span-2"
                legend="Jenis"
                name="keu-jenis"
                value={form.jenis}
                onChange={handleJenisChange}
                columns={2}
                compact
                options={[
                  { value: "Pemasukan", label: "Pemasukan", icon: TrendingUp, tone: "emerald" },
                  { value: "Pengeluaran", label: "Pengeluaran", icon: TrendingDown, tone: "rose" },
                ]}
              />
              {daftarKategori.length === 0 ? (
                <p className={`text-sm sm:col-span-2 ${c.fieldError}`}>
                  Belum ada kategori untuk {form.jenis.toLowerCase()}.
                </p>
              ) : (
                <OptionCards
                  className="sm:col-span-2"
                  legend="Kategori"
                  name="keu-kategori"
                  value={kategoriTerpilih}
                  onChange={(kategoriId) => setForm((prev) => ({ ...prev, kategoriId }))}
                  columns={3}
                  compact
                  options={daftarKategori.map((k) => ({ value: String(k.id), label: k.nama, icon: Tag }))}
                />
              )}
              <div>
                <label htmlFor="keu-jumlah" className={labelClass}>
                  Jumlah (Rp)
                </label>
                <input
                  id="keu-jumlah"
                  type="number"
                  min={0}
                  value={form.jumlah}
                  onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
                  placeholder="0"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="keu-keterangan" className={labelClass}>
                  Keterangan
                </label>
                <input
                  id="keu-keterangan"
                  type="text"
                  value={form.keterangan}
                  onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
                  placeholder="Contoh: Iuran anggota"
                  className={inputClass}
                />
              </div>
            </div>
            {error && (
              <p role="alert" className={`text-sm ${c.fieldError}`}>
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={saving}
                className={`inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors disabled:opacity-60 ${c.btnPrimary}`}
              >
                {editId !== null ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {saving ? "Menyimpan..." : editId !== null ? "Simpan Perubahan" : "Tambah"}
              </button>
              <button
                type="button"
                onClick={tutupForm}
                className={`h-11 rounded-full border px-6 text-sm font-semibold transition-colors ${c.btnGhost}`}
              >
                Batal
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}