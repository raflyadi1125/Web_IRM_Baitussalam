import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactElement } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Users,
  UserCheck,
  UserX,
  Clock,
  Check,
  Ban,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext";
import type { ApiError } from "../../services/api";
import {
  buatUser,
  hapusUser,
  listAnggota,
  ubahUser,
  type UserApi,
  type UserStatusApi,
} from "../../services/userApi";

/* ---------- Tipe & konstanta ---------- */

type FilterStatus = "Semua" | "Menunggu" | "Aktif" | "Nonaktif";
const FILTERS: FilterStatus[] = ["Semua", "Menunggu", "Aktif", "Nonaktif"];

const STATUS_LABEL: Record<UserStatusApi, Exclude<FilterStatus, "Semua">> = {
  PENDING: "Menunggu",
  AKTIF: "Aktif",
  NONAKTIF: "Nonaktif",
};

const PER_HALAMAN = 8;

interface FormState {
  nama: string;
  email: string;
  password: string;
  noHp: string;
  alamat: string;
  status: UserStatusApi;
}

const KOSONG: FormState = { nama: "", email: "", password: "", noHp: "", alamat: "", status: "AKTIF" };

const formatTanggal = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

const inisial = (nama: string) =>
  nama
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/* ---------- Halaman ---------- */

/**
 * Data anggota dari backend (/users).
 * - Anggota mendaftar sendiri (status Menunggu), admin menyetujui atau menolak.
 * - Admin juga bisa membuat akun anggota langsung (langsung Aktif).
 * - bolehHapus = false dipakai di panel sekretaris: hanya melihat (backend memang hanya mengizinkan admin menulis).
 */
const DataAnggota = ({ bolehHapus = true }: { bolehHapus?: boolean }): ReactElement => {
  const bolehKelola = bolehHapus;

  const [daftar, setDaftar] = useState<UserApi[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorApi, setErrorApi] = useState("");
  const [aksiError, setAksiError] = useState("");
  const [cari, setCari] = useState("");
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("Semua");
  const [halaman, setHalaman] = useState(1);

  const [modalBuka, setModalBuka] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(KOSONG);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [sibukId, setSibukId] = useState<number | null>(null);

  const { theme } = useTheme();
  const isDark = theme === "dark";

  const muat = useCallback(async () => {
    try {
      setDaftar(await listAnggota());
      setErrorApi("");
    } catch (err) {
      setErrorApi((err as ApiError).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void muat();
  }, [muat]);

  const c = isDark
    ? {
        card: "border-white/10 bg-white/[0.04]",
        title: "text-white",
        text: "text-white/70",
        muted: "text-white/45",
        line: "border-white/10",
        divider: "divide-white/10",
        thead: "bg-white/[0.03] text-white/50",
        rowHover: "hover:bg-white/[0.03]",
        field:
          "border-white/10 bg-white/[0.04] text-white placeholder:text-white/40 focus:border-lime-300/60 focus:ring-lime-300/20 [color-scheme:dark]",
        iconWrap: "border-white/10 bg-white/[0.06] text-lime-300",
        avatar: "bg-lime-300 text-[#10150c]",
        badgeOn: "bg-lime-300/15 text-lime-300",
        badgeOff: "bg-white/[0.06] text-white/50",
        badgeWait: "bg-amber-300/15 text-amber-300",
        segment: "border-white/10 bg-white/[0.04]",
        segActive: "bg-lime-300 text-[#10150c]",
        segIdle: "text-white/60 hover:text-white",
        ghost: "border-white/10 text-white/70 hover:bg-white/[0.06]",
        edit: "text-white/50 hover:bg-lime-300/10 hover:text-lime-300",
        del: "text-white/50 hover:bg-red-500/10 hover:text-red-400",
        approve: "bg-lime-300 text-[#10150c] hover:bg-lime-200",
        reject: "border-red-400/30 text-red-300 hover:bg-red-400/10",
        primary: "bg-lime-300 text-[#10150c] hover:bg-lime-200",
        modal: "border border-white/10 bg-[#141811] text-white",
        backdrop: "bg-black/60",
        close: "text-white/50 hover:bg-white/[0.08]",
        fieldError: "text-red-300",
      }
    : {
        card: "border-slate-200 bg-white shadow-sm",
        title: "text-slate-900",
        text: "text-slate-600",
        muted: "text-slate-400",
        line: "border-slate-100",
        divider: "divide-slate-100",
        thead: "bg-slate-50 text-slate-500",
        rowHover: "hover:bg-slate-50",
        field:
          "border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:border-lime-500 focus:ring-lime-500/20",
        iconWrap: "border-lime-200 bg-lime-50 text-lime-700",
        avatar: "bg-lime-400 text-[#10150c]",
        badgeOn: "bg-lime-100 text-lime-800",
        badgeOff: "bg-slate-100 text-slate-500",
        badgeWait: "bg-amber-100 text-amber-800",
        segment: "border-slate-200 bg-slate-50",
        segActive: "bg-lime-400 text-[#10150c]",
        segIdle: "text-slate-500 hover:text-slate-800",
        ghost: "border-slate-200 text-slate-600 hover:bg-slate-50",
        edit: "text-slate-500 hover:bg-lime-50 hover:text-lime-700",
        del: "text-slate-500 hover:bg-red-50 hover:text-red-600",
        approve: "bg-lime-400 text-[#10150c] hover:bg-lime-300",
        reject: "border-red-200 text-red-600 hover:bg-red-50",
        primary: "bg-lime-400 text-[#10150c] hover:bg-lime-300",
        modal: "border border-slate-200 bg-white text-slate-900",
        backdrop: "bg-slate-900/40",
        close: "text-slate-400 hover:bg-slate-100",
        fieldError: "text-red-700",
      };

  const field = `w-full border text-sm focus:outline-none focus:ring-2 ${c.field}`;
  const badgeKelas: Record<UserStatusApi, string> = {
    PENDING: c.badgeWait,
    AKTIF: c.badgeOn,
    NONAKTIF: c.badgeOff,
  };

  /* Ringkasan */
  const total = daftar.length;
  const aktif = daftar.filter((a) => a.status === "AKTIF").length;
  const menunggu = daftar.filter((a) => a.status === "PENDING").length;
  const nonaktif = daftar.filter((a) => a.status === "NONAKTIF").length;

  /* Filter + pagination */
  const hasil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return daftar
      .filter(
        (a) =>
          (filterStatus === "Semua" || STATUS_LABEL[a.status] === filterStatus) &&
          (!q ||
            a.nama.toLowerCase().includes(q) ||
            a.email.toLowerCase().includes(q) ||
            (a.noHp ?? "").includes(q)),
      )
      // yang menunggu persetujuan tampil paling atas
      .sort(
        (a, b) =>
          Number(b.status === "PENDING") - Number(a.status === "PENDING") ||
          b.createdAt.localeCompare(a.createdAt),
      );
  }, [daftar, cari, filterStatus]);

  const totalHalaman = Math.max(1, Math.ceil(hasil.length / PER_HALAMAN));
  const halamanAktif = Math.min(halaman, totalHalaman);
  const tampil = hasil.slice((halamanAktif - 1) * PER_HALAMAN, halamanAktif * PER_HALAMAN);

  /* Aksi */
  const bukaTambah = () => {
    setEditId(null);
    setForm(KOSONG);
    setFormError("");
    setModalBuka(true);
  };

  const bukaEdit = (a: UserApi) => {
    setEditId(a.id);
    setForm({
      nama: a.nama,
      email: a.email,
      password: "",
      noHp: a.noHp ?? "",
      alamat: a.alamat ?? "",
      status: a.status,
    });
    setFormError("");
    setModalBuka(true);
  };

  const tutupModal = () => {
    setModalBuka(false);
    setFormError("");
  };

  const simpan = async (e: FormEvent) => {
    e.preventDefault();
    if (form.nama.trim().length < 2) return setFormError("Nama minimal 2 karakter.");
    if (editId === null && form.password.length < 8) return setFormError("Kata sandi minimal 8 karakter.");
    if (editId !== null && form.password && form.password.length < 8)
      return setFormError("Kata sandi baru minimal 8 karakter.");

    setSaving(true);
    setFormError("");
    try {
      if (editId === null) {
        await buatUser({
          nama: form.nama.trim(),
          email: form.email.trim(),
          password: form.password,
          noHp: form.noHp.trim() || undefined,
          alamat: form.alamat.trim() || undefined,
        });
      } else {
        await ubahUser(editId, {
          nama: form.nama.trim(),
          email: form.email.trim(),
          noHp: form.noHp.trim(),
          alamat: form.alamat.trim(),
          status: form.status,
          // kata sandi hanya dikirim bila diisi (reset oleh admin)
          ...(form.password ? { password: form.password } : {}),
        });
      }
      await muat();
      setModalBuka(false);
    } catch (err) {
      setFormError((err as ApiError).message);
    } finally {
      setSaving(false);
    }
  };

  const ubahStatus = async (a: UserApi, status: UserStatusApi) => {
    setAksiError("");
    setSibukId(a.id);
    try {
      await ubahUser(a.id, { status });
      await muat();
    } catch (err) {
      setAksiError((err as ApiError).message);
    } finally {
      setSibukId(null);
    }
  };

  const hapus = async (a: UserApi, pesan: string) => {
    if (!window.confirm(pesan)) return;
    setAksiError("");
    setSibukId(a.id);
    try {
      await hapusUser(a.id);
      await muat();
    } catch (err) {
      setAksiError((err as ApiError).message);
    } finally {
      setSibukId(null);
    }
  };

  const ringkasan = [
    { label: "Total Anggota", nilai: total, icon: Users },
    { label: "Menunggu Persetujuan", nilai: menunggu, icon: Clock },
    { label: "Anggota Aktif", nilai: aktif, icon: UserCheck },
    { label: "Nonaktif", nilai: nonaktif, icon: UserX },
  ];

  return (
    <div className="space-y-5">
      {/* Judul */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className={`text-2xl font-semibold ${c.title}`}>Data Anggota</h2>
          <p className={`mt-0.5 text-sm ${c.muted}`}>
            {bolehKelola
              ? "Setujui pendaftaran anggota baru dan kelola akun anggota IRMA Baitussalam"
              : "Daftar anggota IRMA Baitussalam (hanya lihat)"}
          </p>
        </div>
        {bolehKelola && (
          <button
            type="button"
            onClick={bukaTambah}
            className={`inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-colors ${c.primary}`}
          >
            <Plus className="h-4 w-4" />
            Tambah Anggota
          </button>
        )}
      </div>

      {errorApi && (
        <p role="alert" className={`rounded-2xl border px-4 py-3 text-sm ${c.card} ${c.fieldError}`}>
          Gagal memuat data anggota: {errorApi}
        </p>
      )}
      {aksiError && (
        <p role="alert" className={`rounded-2xl border px-4 py-3 text-sm ${c.card} ${c.fieldError}`}>
          {aksiError}
        </p>
      )}

      {/* Ringkasan */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {ringkasan.map(({ label, nilai, icon: Icon }) => (
          <div
            key={label}
            className={`flex items-center justify-between gap-4 rounded-3xl border p-6 ${c.card}`}
          >
            <div>
              <p className={`text-sm font-medium ${c.text}`}>{label}</p>
              <p className={`mt-2 text-3xl font-semibold tracking-tight ${c.title}`}>
                {loading ? "..." : nilai}
              </p>
            </div>
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full border ${c.iconWrap}`}>
              <Icon className="h-5 w-5" />
            </span>
          </div>
        ))}
      </div>

      {/* Tabel */}
      <div className={`overflow-hidden rounded-3xl border ${c.card}`}>
        {/* Toolbar */}
        <div className={`flex flex-wrap items-center gap-3 border-b p-5 ${c.line}`}>
          <div className="relative min-w-[240px] flex-1">
            <Search
              className={`pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 ${c.muted}`}
            />
            <input
              type="search"
              value={cari}
              onChange={(e) => {
                setCari(e.target.value);
                setHalaman(1);
              }}
              placeholder="Cari nama, email, atau nomor HP..."
              className={`${field} rounded-full py-2.5 pl-11 pr-4`}
            />
          </div>
          <div className={`flex flex-wrap rounded-full border p-1 ${c.segment}`}>
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  setFilterStatus(f);
                  setHalaman(1);
                }}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  filterStatus === f ? c.segActive : c.segIdle
                }`}
              >
                {f}
                {f === "Menunggu" && menunggu > 0 ? ` (${menunggu})` : ""}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className={c.thead}>
              <tr>
                <th className="px-5 py-3 font-medium">Anggota</th>
                <th className="px-5 py-3 font-medium">No. HP</th>
                <th className="px-5 py-3 font-medium">Alamat</th>
                <th className="px-5 py-3 font-medium">Terdaftar</th>
                <th className="px-5 py-3 font-medium">Status</th>
                {bolehKelola && <th className="px-5 py-3 text-right font-medium">Aksi</th>}
              </tr>
            </thead>
            <tbody className={`divide-y ${c.divider}`}>
              {tampil.map((a) => {
                const sibuk = sibukId === a.id;
                return (
                  <tr key={a.id} className={`transition-colors ${c.rowHover}`}>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold ${c.avatar}`}
                        >
                          {inisial(a.nama)}
                        </div>
                        <div className="min-w-0">
                          <p className={`whitespace-nowrap font-medium ${c.title}`}>{a.nama}</p>
                          <p className={`text-xs ${c.muted}`}>{a.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className={`whitespace-nowrap px-5 py-4 ${c.text}`}>{a.noHp || "-"}</td>
                    <td className={`px-5 py-4 ${c.text}`}>{a.alamat || "-"}</td>
                    <td className={`whitespace-nowrap px-5 py-4 ${c.text}`}>{formatTanggal(a.createdAt)}</td>
                    <td className="px-5 py-4">
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${badgeKelas[a.status]}`}>
                        {STATUS_LABEL[a.status]}
                      </span>
                    </td>
                    {bolehKelola && (
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap justify-end gap-1">
                          {a.status === "PENDING" ? (
                            <>
                              <button
                                type="button"
                                disabled={sibuk}
                                onClick={() => void ubahStatus(a, "AKTIF")}
                                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${c.approve}`}
                              >
                                <Check className="h-3.5 w-3.5" /> Setujui
                              </button>
                              <button
                                type="button"
                                disabled={sibuk}
                                onClick={() =>
                                  void hapus(
                                    a,
                                    `Tolak pendaftaran "${a.nama}"? Akun akan dihapus dan ia bisa mendaftar ulang.`,
                                  )
                                }
                                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${c.reject}`}
                              >
                                <X className="h-3.5 w-3.5" /> Tolak
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={sibuk}
                                onClick={() => void ubahStatus(a, a.status === "AKTIF" ? "NONAKTIF" : "AKTIF")}
                                aria-label={a.status === "AKTIF" ? `Nonaktifkan ${a.nama}` : `Aktifkan ${a.nama}`}
                                title={a.status === "AKTIF" ? "Nonaktifkan" : "Aktifkan"}
                                className={`rounded-full p-2 transition-colors disabled:opacity-50 ${c.edit}`}
                              >
                                {a.status === "AKTIF" ? <Ban className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => bukaEdit(a)}
                                aria-label={`Ubah ${a.nama}`}
                                className={`rounded-full p-2 transition-colors ${c.edit}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                disabled={sibuk}
                                onClick={() => void hapus(a, `Hapus anggota "${a.nama}"? Tindakan ini tidak bisa dibatalkan.`)}
                                aria-label={`Hapus ${a.nama}`}
                                className={`rounded-full p-2 transition-colors disabled:opacity-50 ${c.del}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
              {loading && (
                <tr>
                  <td colSpan={6} className={`px-5 py-12 text-center ${c.muted}`}>
                    Memuat data...
                  </td>
                </tr>
              )}
              {!loading && tampil.length === 0 && (
                <tr>
                  <td colSpan={6} className={`px-5 py-12 text-center ${c.muted}`}>
                    Tidak ada anggota yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border-t px-5 py-4 text-sm ${c.line} ${c.muted}`}
        >
          <p>
            Menampilkan {tampil.length} dari {hasil.length} anggota
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={halamanAktif === 1}
              onClick={() => setHalaman(halamanAktif - 1)}
              aria-label="Halaman sebelumnya"
              className={`rounded-full border p-2 transition-colors disabled:opacity-40 ${c.ghost}`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className={`px-2 font-medium ${c.text}`}>
              {halamanAktif} / {totalHalaman}
            </span>
            <button
              type="button"
              disabled={halamanAktif === totalHalaman}
              onClick={() => setHalaman(halamanAktif + 1)}
              aria-label="Halaman berikutnya"
              className={`rounded-full border p-2 transition-colors disabled:opacity-40 ${c.ghost}`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Modal tambah / ubah */}
      {modalBuka && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm ${c.backdrop}`}
          onClick={tutupModal}
        >
          <form
            onSubmit={(e) => void simpan(e)}
            noValidate
            onClick={(e) => e.stopPropagation()}
            className={`max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl p-7 shadow-2xl ${c.modal}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold">{editId === null ? "Tambah Anggota" : "Ubah Data Anggota"}</h3>
              <button
                type="button"
                onClick={tutupModal}
                aria-label="Tutup"
                className={`rounded-full p-2 transition-colors ${c.close}`}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <label className="block">
              <span className={`text-sm font-medium ${c.text}`}>Nama lengkap</span>
              <input
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                className={`${field} mt-1.5 rounded-xl px-4 py-2.5`}
              />
            </label>

            <label className="block">
              <span className={`text-sm font-medium ${c.text}`}>Email</span>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={`${field} mt-1.5 rounded-xl px-4 py-2.5`}
              />
            </label>

            <label className="block">
              <span className={`text-sm font-medium ${c.text}`}>
                {editId === null ? "Kata sandi awal" : "Kata sandi baru (kosongkan jika tidak diubah)"}
              </span>
              <input
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Minimal 8 karakter"
                className={`${field} mt-1.5 rounded-xl px-4 py-2.5`}
              />
            </label>

            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className={`text-sm font-medium ${c.text}`}>No. HP</span>
                <input
                  type="tel"
                  value={form.noHp}
                  onChange={(e) => setForm({ ...form, noHp: e.target.value })}
                  className={`${field} mt-1.5 rounded-xl px-4 py-2.5`}
                />
              </label>
              {editId !== null && (
                <label className="block">
                  <span className={`text-sm font-medium ${c.text}`}>Status</span>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as UserStatusApi })}
                    className={`${field} mt-1.5 rounded-xl px-4 py-2.5`}
                  >
                    <option value="PENDING">Menunggu</option>
                    <option value="AKTIF">Aktif</option>
                    <option value="NONAKTIF">Nonaktif</option>
                  </select>
                </label>
              )}
            </div>

            <label className="block">
              <span className={`text-sm font-medium ${c.text}`}>Alamat</span>
              <input
                value={form.alamat}
                onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                className={`${field} mt-1.5 rounded-xl px-4 py-2.5`}
              />
            </label>

            {formError && (
              <p role="alert" className={`text-sm ${c.fieldError}`}>
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={tutupModal}
                className={`rounded-full border px-6 py-2.5 text-sm font-medium transition-colors ${c.ghost}`}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`rounded-full px-6 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60 ${c.primary}`}
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default DataAnggota;