import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  Bell,
  Crown,
  Eye,
  Megaphone,
  Pencil,
  Plus,
  Search,
  Send,
  Star,
  Trash2,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
// NOTE: sesuaikan path import ini dengan lokasi file dashboard Anda
import { useTheme } from "../../contexts/ThemeContext";
import BadgePembuat from "../../components/BadgePembuat";
import {
  pengumumanStore,
  usePengumuman,
  type Pengumuman,
  type PengumumanInput,
} from "../../data/pengumuman";

/**
 * Halaman pengumuman ADMIN (Ketua). Memakai data bersama (pengumumanStore) sehingga
 * pengumuman Ketua sampai ke sekretaris dan anggota, dengan penanda "Dari Ketua".
 * Pembuat diisi server dari token login, bukan dari form ini.
 */

// ===================== Types & Constants =====================
const FILTER_OPSI = ["Semua", "Penting", "Dari Ketua", "Dari Sekretaris"] as const;
type Filter = (typeof FILTER_OPSI)[number];

const FORM_KOSONG: PengumumanInput = { judul: "", isi: "", penting: false };

// ===================== Token warna sesuai tema =====================
const DARK = {
  panel: "rounded-3xl border border-white/10 bg-white/[0.04] p-6",
  title: "text-white",
  text: "text-white/70",
  muted: "text-white/45",
  iconWrap: "border-white/10 bg-white/[0.06] text-lime-300",
  segment: "border-white/10 bg-white/[0.04]",
  segActive: "bg-lime-300 text-[#10150c]",
  segIdle: "text-white/60 hover:text-white",
  input:
    "border-white/10 bg-white/[0.04] text-white placeholder:text-white/35 focus:border-lime-300/50 focus:ring-2 focus:ring-lime-300/20 [color-scheme:dark]",
  btnPrimary:
    "bg-lime-300 text-[#10150c] shadow-[0_0_24px_rgba(190,242,100,0.25)] hover:bg-lime-200",
  btnGhost:
    "border-white/15 bg-white/[0.06] text-white hover:border-lime-300/40 hover:text-lime-300",
  btnGhostDanger:
    "border-white/10 bg-white/[0.06] text-red-300 hover:border-red-400/40 hover:bg-red-400/10",
  btnDanger: "bg-red-500 text-white hover:bg-red-400",
  iconBtn:
    "border-white/10 bg-white/[0.06] text-white/60 enabled:hover:border-lime-300/40 enabled:hover:text-lime-300",
  modal: "border-white/10 bg-[#12170e] text-white",
  overlay: "bg-black/70 backdrop-blur-sm",
  fieldError: "text-red-300",
  checkbox: "accent-lime-300",
  pentingBorder: "border-l-rose-400",
  tone: {
    lime: "bg-lime-300/15 text-lime-300",
    red: "bg-red-400/15 text-red-300",
    amber: "bg-amber-300/15 text-amber-300",
    neutral: "bg-white/[0.06] text-white/70",
  },
};

const LIGHT: typeof DARK = {
  panel: "rounded-3xl border border-slate-200 bg-white p-6 shadow-sm",
  title: "text-slate-900",
  text: "text-slate-600",
  muted: "text-slate-400",
  iconWrap: "border-lime-200 bg-lime-50 text-lime-700",
  segment: "border-slate-200 bg-slate-50",
  segActive: "bg-lime-400 text-[#10150c]",
  segIdle: "text-slate-500 hover:text-slate-800",
  input:
    "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-lime-500 focus:ring-2 focus:ring-lime-200 [color-scheme:light]",
  btnPrimary: "bg-lime-400 text-[#10150c] shadow-sm hover:bg-lime-300",
  btnGhost:
    "border-slate-200 bg-white text-slate-700 hover:border-lime-400 hover:text-lime-700",
  btnGhostDanger:
    "border-red-200 bg-white text-red-500 hover:border-red-300 hover:bg-red-50",
  btnDanger: "bg-red-500 text-white hover:bg-red-600",
  iconBtn:
    "border-slate-200 bg-white text-slate-500 enabled:hover:border-lime-400 enabled:hover:text-lime-700",
  modal: "border-slate-200 bg-white text-slate-900",
  overlay: "bg-slate-900/40 backdrop-blur-sm",
  fieldError: "text-red-700",
  checkbox: "accent-lime-600",
  pentingBorder: "border-l-red-400",
  tone: {
    lime: "bg-lime-100 text-lime-800",
    red: "bg-red-100 text-red-600",
    amber: "bg-amber-100 text-amber-700",
    neutral: "bg-slate-100 text-slate-600",
  },
};

const useC = () => {
  const { theme } = useTheme();
  return theme === "dark" ? DARK : LIGHT;
};

type Tone = keyof typeof DARK.tone;

// Kelas bentuk (warna ada di token `c.input`, dll.)
const pillField = "rounded-full border px-4 py-2.5 text-sm outline-none transition-colors";
const fieldBase = "w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors";
const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors";
const btnSmall =
  "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors";

// ===================== Helpers =====================
const formatTanggal = (tanggal: string): string =>
  new Date(`${tanggal}T00:00:00`).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

// ===================== Sub-komponen =====================
interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  icon: LucideIcon;
  tone?: Tone;
  /** Kartu lime penuh, seperti kartu "My Card" pada gambar referensi. */
  accent?: boolean;
}

function StatCard({ label, value, sub, icon: Icon, accent = false }: StatCardProps) {
  const c = useC();
  const shell = accent
    ? "rounded-3xl border border-lime-300/60 bg-lime-300 p-6 text-[#10150c] shadow-[0_0_32px_rgba(190,242,100,0.18)]"
    : c.panel;
  const labelCls = accent ? "text-[#10150c]/70" : c.text;
  const iconCls = accent ? "border-[#10150c]/15 bg-[#10150c]/10 text-[#10150c]" : c.iconWrap;
  const valueCls = accent ? "text-[#10150c]" : c.title;
  const subCls = accent ? "text-[#10150c]/65" : c.muted;

  return (
    <div className={`${shell} min-w-0`}>
      <div className="flex items-start justify-between gap-3">
        <p className={`text-sm font-medium ${labelCls}`}>{label}</p>
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border ${iconCls}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>

      <p className={`mt-4 whitespace-nowrap text-2xl font-semibold tracking-tight sm:text-3xl ${valueCls}`}>
        {value}
      </p>

      {sub && <p className={`mt-3 min-w-0 text-xs ${subCls}`}>{sub}</p>}
    </div>
  );
}

interface SegmentProps<T extends string> {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

function Segment<T extends string>({ options, value, onChange, label }: SegmentProps<T>) {
  const c = useC();
  return (
    <div
      role="group"
      aria-label={label}
      className={`flex max-w-full overflow-x-auto rounded-full border p-1 ${c.segment}`}
    >
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={value === o}
          onClick={() => onChange(o)}
          className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            value === o ? c.segActive : c.segIdle
          }`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  size?: "sm" | "lg";
}

function Modal({ title, onClose, children, size = "lg" }: ModalProps) {
  const c = useC();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${c.overlay}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`max-h-[90vh] w-full overflow-y-auto rounded-3xl border p-6 shadow-2xl ${
          size === "sm" ? "max-w-sm" : "max-w-lg"
        } ${c.modal}`}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border transition-colors ${c.iconBtn}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ===================== Component =====================
export default function PengumumanAdmin() {
  const c = useC();

  // Data bersama dari backend (sama dengan halaman sekretaris dan anggota)
  const data = usePengumuman();

  const [search, setSearch] = useState<string>("");
  const [filter, setFilter] = useState<Filter>("Semua");

  const [showForm, setShowForm] = useState<boolean>(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<PengumumanInput>(FORM_KOSONG);
  const [formError, setFormError] = useState<string>("");
  const [menyimpan, setMenyimpan] = useState<boolean>(false);

  const [deleteTarget, setDeleteTarget] = useState<Pengumuman | null>(null);
  const [deleteError, setDeleteError] = useState<string>("");
  const [menghapus, setMenghapus] = useState<boolean>(false);

  const [detail, setDetail] = useState<Pengumuman | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data
      .filter((p) => {
        const cocokSearch =
          !q || p.judul.toLowerCase().includes(q) || p.isi.toLowerCase().includes(q);
        const cocokFilter =
          filter === "Semua" ||
          (filter === "Penting" && p.penting) ||
          (filter === "Dari Ketua" && p.pembuat === "Ketua") ||
          (filter === "Dari Sekretaris" && p.pembuat === "Sekretaris");
        return cocokSearch && cocokFilter;
      })
      .sort(
        (a, b) =>
          Number(b.penting) - Number(a.penting) ||
          b.tanggal.localeCompare(a.tanggal) ||
          b.id - a.id,
      );
  }, [data, search, filter]);

  const totalPenting = data.filter((p) => p.penting).length;
  const totalKetua = data.filter((p) => p.pembuat === "Ketua").length;
  const totalSekretaris = data.filter((p) => p.pembuat === "Sekretaris").length;

  // ---------- Handlers ----------
  const bukaTambah = () => {
    setEditId(null);
    setForm(FORM_KOSONG);
    setFormError("");
    setShowForm(true);
  };

  const bukaEdit = (p: Pengumuman) => {
    setEditId(p.id);
    setForm({ judul: p.judul, isi: p.isi, penting: p.penting });
    setFormError("");
    setShowForm(true);
  };

  const tutupForm = () => {
    setShowForm(false);
    setEditId(null);
    setForm(FORM_KOSONG);
    setFormError("");
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (menyimpan) return;
    if (form.judul.trim().length < 3) return setFormError("Judul minimal 3 karakter.");
    if (!form.isi.trim()) return setFormError("Isi pengumuman wajib diisi.");

    const payload: PengumumanInput = {
      ...form,
      judul: form.judul.trim(),
      isi: form.isi.trim(),
    };

    setMenyimpan(true);
    try {
      if (editId !== null) await pengumumanStore.update(editId, payload);
      else await pengumumanStore.add(payload);
      tutupForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setMenyimpan(false);
    }
  };

  const tutupHapus = () => {
    setDeleteTarget(null);
    setDeleteError("");
  };

  const konfirmasiHapus = async () => {
    if (!deleteTarget || menghapus) return;
    setMenghapus(true);
    try {
      await pengumumanStore.remove(deleteTarget.id);
      tutupHapus();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Gagal menghapus.");
    } finally {
      setMenghapus(false);
    }
  };

  // ---------- Render ----------
  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className={`text-2xl font-semibold tracking-tight sm:text-3xl ${c.title}`}>
            Pengumuman
          </h1>
          <p className={`mt-1 text-sm ${c.muted}`}>
            Buat dan kelola pengumuman untuk pengurus dan anggota. Pengumuman Anda ditandai
            "Dari Ketua".
          </p>
        </div>

        <button type="button" onClick={bukaTambah} className={`${btnBase} ${c.btnPrimary}`}>
          <Plus className="h-4 w-4" />
          Buat Pengumuman
        </button>
      </div>

      {/* Kartu statistik */}
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          accent
          label="Total Pengumuman"
          value={String(data.length)}
          sub="Semua pembuat"
          icon={Megaphone}
        />
        <StatCard
          label="Penting"
          value={String(totalPenting)}
          sub="Tampil paling atas"
          icon={Bell}
        />
        <StatCard
          label="Dari Ketua"
          value={String(totalKetua)}
          sub="Dibuat oleh admin"
          icon={Crown}
        />
        <StatCard
          label="Dari Sekretaris"
          value={String(totalSekretaris)}
          sub="Dibuat oleh sekretaris"
          icon={UserRound}
        />
      </section>

      {/* Filter */}
      <section className={`${c.panel} space-y-4`}>
        <div className="relative">
          <Search
            className={`pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 ${c.muted}`}
          />
          <input
            type="search"
            aria-label="Cari pengumuman"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul atau isi pengumuman"
            className={`${pillField} w-full pl-10 ${c.input}`}
          />
        </div>
        <Segment label="Filter pengumuman" options={FILTER_OPSI} value={filter} onChange={setFilter} />
      </section>

      {/* Daftar */}
      {filtered.length === 0 ? (
        <div className={`${c.panel} py-12 text-center text-sm ${c.muted}`}>
          Pengumuman tidak ditemukan.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((p) => (
            <article
              key={p.id}
              className={`${c.panel} ${p.penting ? `border-l-4 ${c.pentingBorder}` : ""}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                {p.penting && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${c.tone.red}`}
                  >
                    <Star className="h-3 w-3" aria-hidden="true" /> Penting
                  </span>
                )}
                <BadgePembuat pembuat={p.pembuat} nama={p.penulisNama} />
                <span className={`ml-auto text-xs ${c.muted}`}>{formatTanggal(p.tanggal)}</span>
              </div>

              <h3 className={`mt-3 text-lg font-semibold ${c.title}`}>{p.judul}</h3>
              <p className={`mt-1 line-clamp-2 text-sm leading-relaxed ${c.text}`}>{p.isi}</p>

              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => setDetail(p)} className={`${btnSmall} ${c.btnGhost}`}>
                  <Eye className="h-3.5 w-3.5" />
                  Lihat
                </button>
                <button type="button" onClick={() => bukaEdit(p)} className={`${btnSmall} ${c.btnGhost}`}>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError("");
                    setDeleteTarget(p);
                  }}
                  className={`${btnSmall} ${c.btnGhostDanger}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Detail */}
      {detail && (
        <Modal title="Detail Pengumuman" onClose={() => setDetail(null)}>
          <div className="flex flex-wrap items-center gap-2">
            {detail.penting && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${c.tone.red}`}
              >
                <Star className="h-3 w-3" aria-hidden="true" /> Penting
              </span>
            )}
            <BadgePembuat pembuat={detail.pembuat} nama={detail.penulisNama} />
            <span className={`ml-auto text-xs ${c.muted}`}>{formatTanggal(detail.tanggal)}</span>
          </div>
          <h3 className={`mt-4 text-xl font-semibold ${c.title}`}>{detail.judul}</h3>
          {detail.penulisNama && (
            <p className={`mt-1 text-xs ${c.muted}`}>Ditulis oleh {detail.penulisNama}</p>
          )}
          <p className={`mt-3 whitespace-pre-line text-sm leading-relaxed ${c.text}`}>{detail.isi}</p>
          <div className="mt-6 flex justify-end">
            <button type="button" onClick={() => setDetail(null)} className={`${btnBase} border ${c.btnGhost}`}>
              Tutup
            </button>
          </div>
        </Modal>
      )}

      {/* Modal Tambah / Edit */}
      {showForm && (
        <Modal title={editId !== null ? "Edit Pengumuman" : "Buat Pengumuman"} onClose={tutupForm}>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="judul" className={`mb-1.5 block text-sm font-medium ${c.text}`}>
                Judul
              </label>
              <input
                id="judul"
                name="judul"
                value={form.judul}
                onChange={(e) => setForm({ ...form, judul: e.target.value })}
                className={`${fieldBase} ${c.input}`}
                placeholder="Judul pengumuman"
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="isi" className={`mb-1.5 block text-sm font-medium ${c.text}`}>
                Isi Pengumuman
              </label>
              <textarea
                id="isi"
                name="isi"
                value={form.isi}
                onChange={(e) => setForm({ ...form, isi: e.target.value })}
                rows={5}
                className={`${fieldBase} ${c.input}`}
                placeholder="Tulis isi pengumuman..."
              />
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
            {formError && (
              <p role="alert" className={`text-sm ${c.fieldError}`}>
                {formError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={tutupForm} className={`${btnBase} border ${c.btnGhost}`}>
                Batal
              </button>
              <button
                type="submit"
                disabled={menyimpan}
                className={`${btnBase} disabled:cursor-not-allowed disabled:opacity-70 ${c.btnPrimary}`}
              >
                <Send className="h-4 w-4" />
                {menyimpan ? "Menyimpan..." : editId !== null ? "Simpan Perubahan" : "Publikasikan"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <Modal title="Hapus Pengumuman?" size="sm" onClose={tutupHapus}>
          <p className={`text-sm ${c.text}`}>
            Pengumuman <span className={`font-semibold ${c.title}`}>{deleteTarget.judul}</span> akan
            dihapus dan tidak dapat dikembalikan.
          </p>
          {deleteError && (
            <p role="alert" className={`mt-3 text-sm ${c.fieldError}`}>
              {deleteError}
            </p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={tutupHapus} className={`${btnBase} border ${c.btnGhost}`}>
              Batal
            </button>
            <button
              type="button"
              onClick={konfirmasiHapus}
              disabled={menghapus}
              className={`${btnBase} disabled:cursor-not-allowed disabled:opacity-70 ${c.btnDanger}`}
            >
              {menghapus ? "Menghapus..." : "Hapus"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}