import { type FormEvent, useMemo, useState } from "react";
import { Search, Plus, Send, Save, Pencil, Trash2, CalendarDays, Star, Lock } from "lucide-react";
// NOTE: sesuaikan path import ini dengan lokasi file Anda
import { useTheme } from "../../contexts/ThemeContext";
import BadgePembuat from "../../components/BadgePembuat";

import { pengumumanStore, usePengumuman, type Pengumuman as DataPengumuman } from "../../data/pengumuman";

const formatTanggal = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

const formKosong = { judul: "", isi: "", penting: false };

export default function Pengumuman() {
  const data = usePengumuman();
  const [form, setForm] = useState(formKosong);
  const [editId, setEditId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const hasil = useMemo(
    () =>
      data
        .filter((p) => p.judul.toLowerCase().includes(search.toLowerCase()))
        .sort((a, b) => Number(b.penting) - Number(a.penting) || b.tanggal.localeCompare(a.tanggal)),
    [data, search]
  );

  const tutupForm = () => {
    setShowForm(false);
    setEditId(null);
    setForm(formKosong);
    setError("");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.judul.trim().length < 3) return setError("Judul minimal 3 karakter.");
    if (!form.isi.trim()) return setError("Isi pengumuman wajib diisi.");

    const payload = { ...form, judul: form.judul.trim(), isi: form.isi.trim() };

    try {
      if (editId !== null) await pengumumanStore.update(editId, payload);
      else await pengumumanStore.add(payload);
      tutupForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan.");
    }
  };

  const handleEdit = (p: DataPengumuman) => {
    setEditId(p.id);
    setForm({ judul: p.judul, isi: p.isi, penting: p.penting });
    setShowForm(true);
    setError("");
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Hapus pengumuman ini?")) return;
    try {
      await pengumumanStore.remove(id);
      if (editId === id) tutupForm();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Gagal menghapus.");
    }
  };

  // Token warna sesuai tema (sama dengan dashboard admin)
  const c = isDark
    ? {
        card: "border-white/10 bg-white/[0.04]",
        modal: "border-white/10 bg-[#141811]",
        title: "text-white",
        text: "text-white/70",
        muted: "text-white/45",
        input:
          "border-white/10 bg-white/[0.04] text-white placeholder:text-white/40 focus:border-lime-300/50 focus:ring-lime-300/30 [color-scheme:dark]",
        btnPrimary: "bg-lime-300 text-[#10150c] hover:bg-lime-200",
        btnGhost: "border-white/15 bg-white/[0.06] text-white hover:border-lime-300/40 hover:text-lime-300",
        fieldError: "text-red-300",
        checkbox: "accent-lime-300",
        penting: "bg-rose-400/15 text-rose-300",
        pentingBorder: "border-l-rose-400",
        actEdit: "text-lime-300 hover:bg-lime-300/10",
        actDel: "text-rose-300 hover:bg-rose-400/10",
      }
    : {
        card: "border-slate-200 bg-white shadow-sm",
        modal: "border-slate-200 bg-white",
        title: "text-slate-900",
        text: "text-slate-600",
        muted: "text-slate-400",
        input:
          "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-lime-500 focus:ring-lime-300/50",
        btnPrimary: "bg-lime-400 text-[#10150c] hover:bg-lime-300",
        btnGhost: "border-slate-200 bg-white text-slate-700 hover:border-lime-500 hover:text-lime-700",
        fieldError: "text-red-700",
        checkbox: "accent-lime-600",
        penting: "bg-red-100 text-red-700",
        pentingBorder: "border-l-red-400",
        actEdit: "text-lime-700 hover:bg-lime-50",
        actDel: "text-red-600 hover:bg-red-50",
      };

  const card = `rounded-3xl border p-6 ${c.card}`;
  const inputClass = `h-11 w-full rounded-full border px-4 text-sm outline-none transition focus:ring-2 ${c.input}`;
  const labelClass = `mb-1.5 block text-xs font-semibold ${c.text}`;

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#1d2a16] via-[#121a0e] to-[#0c0f0b] px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -right-20 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full border-[28px] border-lime-300/[0.06]" />
        <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full bg-lime-300/10 blur-3xl" />

        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="max-w-3xl text-2xl font-semibold tracking-tight sm:text-4xl">Pengumuman</h1>
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-white/70 sm:text-lg">
              Buat dan kelola pengumuman untuk anggota.
            </p>
          </div>
          {!showForm && (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-lime-300 px-6 py-3 text-sm font-semibold text-[#10150c] shadow-[0_0_24px_rgba(190,242,100,0.25)] transition-colors hover:bg-lime-200"
            >
              <Plus className="h-4 w-4" />
              Buat Pengumuman
            </button>
          )}
        </div>
      </section>

      {/* Form */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm print:hidden"
          onKeyDown={(e) => e.key === "Escape" && tutupForm()}
        >
        <form
          onSubmit={handleSubmit}
          noValidate
          role="dialog"
          aria-modal="true"
          aria-label="Form pengumuman"
          className={`max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl border p-6 shadow-2xl ${c.modal}`}
        >
          <h2 className={`text-lg font-semibold ${c.title}`}>
            {editId !== null ? "Edit Pengumuman" : "Buat Pengumuman"}
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="md:col-span-3">
              <label htmlFor="pg-judul" className={labelClass}>
                Judul
              </label>
              <input
                id="pg-judul"
                autoFocus
                value={form.judul}
                onChange={(e) => setForm({ ...form, judul: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="pg-isi" className={labelClass}>
                Isi Pengumuman
              </label>
              <textarea
                id="pg-isi"
                rows={5}
                value={form.isi}
                onChange={(e) => setForm({ ...form, isi: e.target.value })}
                className={`w-full rounded-3xl border px-4 py-3 text-sm outline-none transition focus:ring-2 ${c.input}`}
              />
            </div>
          </div>
          <label className={`flex cursor-pointer items-center gap-2 text-sm ${c.text}`}>
            <input
              type="checkbox"
              checked={form.penting}
              onChange={(e) => setForm({ ...form, penting: e.target.checked })}
              className={`h-4 w-4 rounded ${c.checkbox}`}
            />
            Tandai sebagai penting (tampil paling atas)
          </label>
          {error && (
            <p role="alert" className={`text-sm ${c.fieldError}`}>
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className={`inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors ${c.btnPrimary}`}
            >
              {editId !== null ? <Save className="h-4 w-4" /> : <Send className="h-4 w-4" />}
              {editId !== null ? "Simpan Perubahan" : "Publikasikan"}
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

      {/* Pencarian & filter */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className={`pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 ${c.muted}`}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari pengumuman..."
            className={`${inputClass} pl-11`}
          />
        </div>
      </section>

      {/* Daftar pengumuman */}
      {hasil.length === 0 ? (
        <p className={`py-10 text-center text-sm ${c.muted}`}>Tidak ada pengumuman.</p>
      ) : (
        <section className="space-y-4">
          {hasil.map((p) => (
            <article
              key={p.id}
              className={`${card} ${p.penting ? `border-l-4 ${c.pentingBorder}` : ""}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    {p.penting && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${c.penting}`}
                      >
                        <Star className="h-3 w-3" aria-hidden="true" /> Penting
                      </span>
                    )}
                    <BadgePembuat pembuat={p.pembuat} nama={p.penulisNama} />
                    <span className={`inline-flex items-center gap-1.5 text-xs ${c.muted}`}>
                      <CalendarDays className="h-3.5 w-3.5" /> {formatTanggal(p.tanggal)}
                    </span>
                  </div>
                  <h3 className={`text-lg font-semibold ${c.title}`}>{p.judul}</h3>
                </div>
                {p.pembuat === "Ketua" ? (
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs ${c.muted}`}
                    title="Pengumuman dari Ketua hanya dapat diubah atau dihapus oleh Ketua"
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Dikelola Ketua
                  </span>
                ) : (
                <div className="flex shrink-0 items-center gap-1 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleEdit(p)}
                    aria-label={`Edit ${p.judul}`}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${c.actEdit}`}
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
                    aria-label={`Hapus ${p.judul}`}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${c.actDel}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Hapus
                  </button>
                </div>
                )}
              </div>
              <p className={`mt-3 whitespace-pre-line text-sm leading-relaxed ${c.text}`}>{p.isi}</p>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}