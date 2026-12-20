import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Search, Plus, Save, Pencil, Trash2, ClipboardCheck, Clock, Ban } from "lucide-react";
// NOTE: sesuaikan path import ini dengan lokasi file Anda
import { useTheme } from "../../contexts/ThemeContext";
import OptionCards from "../../components/OptionCards";
import AbsensiPanel from "../../components/absensi/AbsensiPanel";
import { pengurusService } from "../../services/pengurus";
import type { PengurusApi } from "../../services/pengurus";
import {
  DAFTAR_STATUS,
  kegiatan,
  useKegiatan,
  type Kegiatan,
  type KegiatanInput,
  type StatusKegiatan,
} from "../../data/kegiatan";

// "T00:00:00" supaya tanggal dibaca sebagai waktu lokal (bukan UTC)
const formatTanggal = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

const formKosong: KegiatanInput = {
  nama: "",
  deskripsi: "",
  tanggal: "",
  waktu: "",
  waktuSelesai: "",
  lokasi: "",
  penanggungJawab: "",
  status: "Akan Datang",
};

export default function KegiatanSekretaris() {
  // Data diambil dari backend lewat kegiatan.ts (sama dengan halaman admin)
  const data = useKegiatan();

  const [form, setForm] = useState<KegiatanInput>(formKosong);
  const [editId, setEditId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [absensiTarget, setAbsensiTarget] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"Semua" | StatusKegiatan>("Semua");
  const { theme } = useTheme();
  const isDark = theme === "dark";

  // Daftar pengurus untuk pilihan penanggung jawab
  const [pengurus, setPengurus] = useState<PengurusApi[]>([]);
  const [pjError, setPjError] = useState("");
  // Kotak ketik penanggung jawab: teks yang diketik, daftar saran terbuka, dan baris yang disorot
  const [pjQuery, setPjQuery] = useState("");
  const [pjBuka, setPjBuka] = useState(false);
  const [pjSorot, setPjSorot] = useState(0);

  // Muat data pengurus setiap form dibuka, supaya selalu yang terbaru
  useEffect(() => {
    if (!showForm) return;
    let batal = false;
    pengurusService
      .list()
      .then((list) => {
        if (batal) return;
        setPengurus(list);
        setPjError("");
      })
      .catch(() => {
        if (!batal) setPjError("Gagal memuat data pengurus. Tutup form lalu coba lagi.");
      });
    return () => {
      batal = true;
    };
  }, [showForm]);

  // Hanya pengurus aktif, nama unik (satu orang bisa muncul di beberapa periode)
  const daftarPJ = useMemo(() => {
    const unik = new Map<string, PengurusApi>();
    pengurus
      .filter((p) => p.status === "AKTIF")
      .forEach((p) => {
        if (!unik.has(p.nama)) unik.set(p.nama, p);
      });
    return Array.from(unik.values()).sort((a, b) => a.nama.localeCompare(b.nama));
  }, [pengurus]);

  const pjDipilih = daftarPJ.some((p) => p.nama === form.penanggungJawab)
    ? form.penanggungJawab
    : "";
  // Penanggung jawab lama (data lama) yang ternyata bukan pengurus aktif
  const pjTidakValid = form.penanggungJawab !== "" && pjDipilih === "" && daftarPJ.length > 0;

  // Saran: cocok dengan nama atau jabatan; kosong atau sudah terpilih = tampilkan semua
  const saran = useMemo(() => {
    const q = pjQuery.trim().toLowerCase();
    if (!q || (pjDipilih && pjQuery === pjDipilih)) return daftarPJ;
    return daftarPJ.filter(
      (p) => p.nama.toLowerCase().includes(q) || p.jabatan.toLowerCase().includes(q)
    );
  }, [daftarPJ, pjQuery, pjDipilih]);
  const sorot = Math.min(pjSorot, Math.max(saran.length - 1, 0));

  // Jaga baris yang disorot (panah atas/bawah) tetap terlihat di dalam daftar
  useEffect(() => {
    if (pjBuka) document.getElementById(`kg-pj-opt-${sorot}`)?.scrollIntoView({ block: "nearest" });
  }, [pjBuka, sorot]);

  // Menekan nama pengurus langsung menjadikannya penanggung jawab
  const pilihPJ = (pj: PengurusApi) => {
    setForm({ ...form, penanggungJawab: pj.nama });
    setPjQuery(pj.nama);
    setPjBuka(false);
  };

  const hasil = useMemo(
    () =>
      data
        .filter(
          (k) =>
            (filter === "Semua" || k.status === filter) &&
            k.nama.toLowerCase().includes(search.toLowerCase())
        )
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
    [data, search, filter]
  );

  // Panel absensi hanya ada selama kegiatan berlangsung, dan tertutup sendiri saat selesai
  const kegiatanAbsen = data.find((k) => k.id === absensiTarget && k.status === "Berlangsung");

  const tutupForm = () => {
    setShowForm(false);
    setEditId(null);
    setForm(formKosong);
    setError("");
    setPjQuery("");
    setPjBuka(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.nama.trim()) return setError("Judul kegiatan wajib diisi.");
    if (!form.tanggal) return setError("Tanggal wajib diisi.");
    if (!form.waktu) return setError("Waktu mulai wajib diisi.");
    if (form.waktuSelesai && form.waktuSelesai <= form.waktu)
      return setError("Waktu selesai harus setelah waktu mulai.");
    if (!form.lokasi.trim()) return setError("Lokasi wajib diisi.");
    if (!pjDipilih)
      return setError("Penanggung jawab harus dipilih: ketik nama, lalu tekan nama pengurus yang muncul.");

    const payload: KegiatanInput = {
      ...form,
      nama: form.nama.trim(),
      lokasi: form.lokasi.trim(),
      penanggungJawab: pjDipilih,
      deskripsi: form.deskripsi.trim(),
    };

    setMenyimpan(true);
    setError("");
    try {
      if (editId !== null) await kegiatan.update(editId, payload);
      else await kegiatan.add(payload);
      tutupForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan kegiatan.");
    } finally {
      setMenyimpan(false);
    }
  };

  const handleEdit = (k: Kegiatan) => {
    const { id, ...rest } = k;
    setEditId(id);
    setForm(rest);
    setPjQuery(rest.penanggungJawab);
    setPjBuka(false);
    setShowForm(true);
    setError("");
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Hapus kegiatan ini?")) return;
    try {
      await kegiatan.remove(id);
      if (editId === id) tutupForm();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Gagal menghapus kegiatan.");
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
        divider: "divide-white/10",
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
        status: {
          "Akan Datang": "bg-sky-300/15 text-sky-300",
          Berlangsung: "bg-lime-300/15 text-lime-300",
          Selesai: "bg-white/[0.08] text-white/50",
          Dibatalkan: "bg-red-400/15 text-red-300",
        } as Record<StatusKegiatan, string>,
        actEdit: "text-lime-300 hover:bg-lime-300/10",
        actDel: "text-rose-300 hover:bg-rose-400/10",
        suggest: "border-white/10 bg-[#1a2015] shadow-xl",
        suggestActive: "bg-lime-300/15 text-lime-300",
        suggestIdle: "text-white/80",
      }
    : {
        card: "border-slate-200 bg-white shadow-sm",
        modal: "border-slate-200 bg-white",
        title: "text-slate-900",
        text: "text-slate-600",
        muted: "text-slate-400",
        divider: "divide-slate-100",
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
        status: {
          "Akan Datang": "bg-sky-100 text-sky-700",
          Berlangsung: "bg-lime-100 text-lime-800",
          Selesai: "bg-slate-100 text-slate-500",
          Dibatalkan: "bg-red-100 text-red-600",
        } as Record<StatusKegiatan, string>,
        actEdit: "text-lime-700 hover:bg-lime-50",
        actDel: "text-red-600 hover:bg-red-50",
        suggest: "border-slate-200 bg-white shadow-xl",
        suggestActive: "bg-lime-50 text-lime-800",
        suggestIdle: "text-slate-700",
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
            <h1 className="max-w-3xl text-2xl font-semibold tracking-tight sm:text-4xl">Kegiatan</h1>
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-white/70 sm:text-lg">
              Kelola jadwal dan data kegiatan organisasi.
            </p>
          </div>
          {!showForm && (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-lime-300 px-6 py-3 text-sm font-semibold text-[#10150c] shadow-[0_0_24px_rgba(190,242,100,0.25)] transition-colors hover:bg-lime-200"
            >
              <Plus className="h-4 w-4" />
              Tambah Kegiatan
            </button>
          )}
        </div>
      </section>

      {/* Form */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onKeyDown={(e) => e.key === "Escape" && tutupForm()}
        >
        <form
          onSubmit={handleSubmit}
          noValidate
          role="dialog"
          aria-modal="true"
          aria-label="Form kegiatan"
          className={`max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl border p-6 shadow-2xl ${c.modal}`}
        >
          <h2 className={`text-lg font-semibold ${c.title}`}>
            {editId !== null ? "Edit Kegiatan" : "Tambah Kegiatan"}
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label htmlFor="kg-judul" className={labelClass}>
                Judul
              </label>
              <input
                id="kg-judul"
                autoFocus
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="kg-deskripsi" className={labelClass}>
                Deskripsi
              </label>
              <textarea
                id="kg-deskripsi"
                rows={3}
                value={form.deskripsi}
                onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                className={`w-full rounded-3xl border px-4 py-3 text-sm outline-none transition focus:ring-2 ${c.input}`}
              />
            </div>
            <div>
              <label htmlFor="kg-tanggal" className={labelClass}>
                Tanggal
              </label>
              <input
                id="kg-tanggal"
                type="date"
                value={form.tanggal}
                onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="kg-waktu" className={labelClass}>
                Waktu Mulai
              </label>
              <input
                id="kg-waktu"
                type="time"
                value={form.waktu}
                onChange={(e) => setForm({ ...form, waktu: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="kg-selesai" className={labelClass}>
                Waktu Selesai (opsional)
              </label>
              <input
                id="kg-selesai"
                type="time"
                value={form.waktuSelesai ?? ""}
                onChange={(e) => setForm({ ...form, waktuSelesai: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="kg-lokasi" className={labelClass}>
                Lokasi
              </label>
              <input
                id="kg-lokasi"
                value={form.lokasi}
                onChange={(e) => setForm({ ...form, lokasi: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="relative">
              <label htmlFor="kg-pj" className={labelClass}>
                Penanggung Jawab (pengurus)
              </label>
              <input
                id="kg-pj"
                type="text"
                role="combobox"
                aria-expanded={pjBuka}
                aria-controls="kg-pj-list"
                aria-autocomplete="list"
                aria-activedescendant={pjBuka && saran.length > 0 ? `kg-pj-opt-${sorot}` : undefined}
                autoComplete="off"
                value={pjQuery}
                placeholder="Ketik nama pengurus..."
                onChange={(e) => {
                  setPjQuery(e.target.value);
                  setPjBuka(true);
                  setPjSorot(0);
                  // Mengetik membatalkan pilihan sebelumnya; harus menekan salah satu saran lagi
                  if (form.penanggungJawab) setForm({ ...form, penanggungJawab: "" });
                }}
                onFocus={() => setPjBuka(true)}
                onBlur={() => {
                  setPjBuka(false);
                  if (pjDipilih) setPjQuery(pjDipilih);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setPjBuka(true);
                    setPjSorot(Math.min(sorot + 1, Math.max(saran.length - 1, 0)));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setPjSorot(Math.max(sorot - 1, 0));
                  } else if (e.key === "Enter" && pjBuka && saran[sorot]) {
                    e.preventDefault();
                    pilihPJ(saran[sorot]);
                  } else if (e.key === "Escape" && pjBuka) {
                    e.stopPropagation(); // jangan ikut menutup form
                    setPjBuka(false);
                  }
                }}
                className={inputClass}
              />
              {pjBuka && (
                <ul
                  id="kg-pj-list"
                  role="listbox"
                  className={`absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-2xl border p-1 ${c.suggest}`}
                >
                  {saran.length === 0 ? (
                    <li className={`px-3 py-2 text-sm ${c.muted}`}>
                      Tidak ada pengurus aktif yang cocok.
                    </li>
                  ) : (
                    saran.map((pj, i) => (
                      <li
                        key={pj.nama}
                        id={`kg-pj-opt-${i}`}
                        role="option"
                        aria-selected={pj.nama === pjDipilih}
                        onMouseDown={(e) => {
                          e.preventDefault(); // jaga fokus supaya blur tidak menutup daftar lebih dulu
                          pilihPJ(pj);
                        }}
                        onMouseEnter={() => setPjSorot(i)}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm ${
                          i === sorot ? c.suggestActive : c.suggestIdle
                        }`}
                      >
                        <span className="font-medium">{pj.nama}</span>
                        <span className={`text-xs ${c.muted}`}>{pj.jabatan}</span>
                      </li>
                    ))
                  )}
                </ul>
              )}
              {pjError ? (
                <p className={`mt-1.5 text-xs ${c.fieldError}`}>{pjError}</p>
              ) : pjTidakValid ? (
                <p className={`mt-1.5 text-xs ${c.fieldError}`}>
                  &ldquo;{form.penanggungJawab}&rdquo; bukan pengurus aktif. Ketik lalu pilih ulang dari saran.
                </p>
              ) : pjDipilih ? (
                <p className={`mt-1.5 text-xs ${c.muted}`}>
                  Terpilih: {pjDipilih} — {daftarPJ.find((pj) => pj.nama === pjDipilih)?.jabatan}
                </p>
              ) : pjQuery.trim() !== "" && !pjBuka ? (
                <p className={`mt-1.5 text-xs ${c.fieldError}`}>
                  Tekan salah satu nama dari saran agar terpilih.
                </p>
              ) : daftarPJ.length === 0 ? (
                <p className={`mt-1.5 text-xs ${c.muted}`}>
                  Belum ada pengurus aktif. Tambahkan dulu di menu Data Pengurus.
                </p>
              ) : null}
            </div>
            <OptionCards
              className="md:col-span-2"
              legend="Status"
              name="kg-status"
              value={form.status === "Dibatalkan" ? "Dibatalkan" : "Akan Datang"}
              onChange={(status) => setForm({ ...form, status: status as StatusKegiatan })}
              columns={2}
              compact
              options={[
                { value: "Akan Datang", label: "Otomatis", description: "Mengikuti jadwal", icon: Clock, tone: "emerald" },
                { value: "Dibatalkan", label: "Dibatalkan", icon: Ban, tone: "rose" },
              ]}
            />
          </div>
          {error && (
            <p role="alert" className={`text-sm ${c.fieldError}`}>
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={menyimpan}
              className={`inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${c.btnPrimary}`}
            >
              <Save className="h-4 w-4" />
              {menyimpan ? "Menyimpan..." : editId !== null ? "Simpan Perubahan" : "Simpan"}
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
            placeholder="Cari kegiatan..."
            className={`${inputClass} pl-11`}
          />
        </div>
        <div className={`flex flex-wrap rounded-full border p-1 ${c.segment}`}>
          {(["Semua", ...DAFTAR_STATUS] as const).map((opt) => (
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
                <th className="px-5 py-3.5 font-medium">Kegiatan</th>
                <th className="px-5 py-3.5 font-medium">Tanggal</th>
                <th className="px-5 py-3.5 font-medium">Lokasi</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${c.divider}`}>
              {hasil.length === 0 ? (
                <tr>
                  <td colSpan={5} className={`px-5 py-10 text-center ${c.muted}`}>
                    Tidak ada kegiatan.
                  </td>
                </tr>
              ) : (
                hasil.map((k) => (
                  <tr key={k.id} className={`transition-colors ${c.row}`}>
                    <td className="px-5 py-4">
                      <p className={`font-medium ${c.title}`}>{k.nama}</p>
                      {k.deskripsi && <p className={`line-clamp-1 text-xs ${c.muted}`}>{k.deskripsi}</p>}
                    </td>
                    <td className={`whitespace-nowrap px-5 py-4 ${c.text}`}>
                      {formatTanggal(k.tanggal)}
                      {k.waktu && (
                        <span className={c.muted}>
                          {" "}
                          • {k.waktu}
                          {k.waktuSelesai && `–${k.waktuSelesai}`}
                        </span>
                      )}
                    </td>
                    <td className={`px-5 py-4 ${c.text}`}>
                      <p>{k.lokasi}</p>
                      <p className={`text-xs ${c.muted}`}>PJ: {k.penanggungJawab}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${c.status[k.status]}`}
                      >
                        {k.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-right">
                      {k.status === "Berlangsung" && (
                        <button
                          type="button"
                          onClick={() => setAbsensiTarget(k.id)}
                          aria-label={`Absensi ${k.nama}`}
                          className={`mr-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${c.actEdit}`}
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" /> Absensi
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleEdit(k)}
                        aria-label={`Edit ${k.nama}`}
                        className={`mr-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${c.actEdit}`}
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(k.id)}
                        aria-label={`Hapus ${k.nama}`}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${c.actDel}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Hapus
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Panel absensi (manual + QR) */}
      {kegiatanAbsen && (
        <AbsensiPanel kegiatan={kegiatanAbsen} onClose={() => setAbsensiTarget(null)} />
      )}
    </div>
  );
}