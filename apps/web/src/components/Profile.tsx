import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import {
  AtSign,
  BadgeCheck,
  Calendar,
  Camera,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import type { ApiError } from "../services/api";
import { ambilProfil, gantiPassword, ubahProfil, type ProfilApi } from "../services/profileApi";

interface ProfileForm {
  nama: string;
  email: string;
  noHp: string;
  alamat: string;
  tanggalLahir: string;
  jenisKelamin: string;
  instagram: string;
  bio: string;
}

/** Kolom yang belum punya tempat di database: disimpan di browser. */
type Extra = Pick<ProfileForm, "tanggalLahir" | "jenisKelamin" | "instagram" | "bio">;
type FormErrors = Partial<Record<keyof ProfileForm, string>>;

const EXTRA_KEY = "profile_extra";
const PHOTO_KEY = "profile_photo";
const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
const PHOTO_SIZE = 256; // px, hasil foto persegi
const BIO_MAX = 160;

const EMPTY_EXTRA: Extra = { tanggalLahir: "", jenisKelamin: "", instagram: "", bio: "" };

const ROLE_LABEL: Record<ProfilApi["role"], string> = {
  ADMIN: "Admin",
  SEKRETARIS: "Sekretaris",
  BENDAHARA: "Bendahara",
  ANGGOTA: "Anggota",
};
const STATUS_LABEL: Record<ProfilApi["status"], string> = {
  PENDING: "Menunggu persetujuan",
  AKTIF: "Aktif",
  NONAKTIF: "Nonaktif",
};

const readExtra = (): Extra => {
  try {
    const raw = localStorage.getItem(EXTRA_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Extra>;
      return {
        tanggalLahir: p.tanggalLahir ?? "",
        jenisKelamin: p.jenisKelamin ?? "",
        instagram: p.instagram ?? "",
        bio: p.bio ?? "",
      };
    }
  } catch {
    /* abaikan */
  }
  return { ...EMPTY_EXTRA };
};

const readPhoto = (): string => {
  try {
    return localStorage.getItem(PHOTO_KEY) ?? "";
  } catch {
    return "";
  }
};

/** Potong foto jadi persegi (tengah), kecilkan, lalu jadikan data URL JPEG */
const processImage = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = PHOTO_SIZE;
      canvas.height = PHOTO_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Canvas tidak tersedia"));
        return;
      }
      const side = Math.min(img.width, img.height);
      const sx = (img.width - side) / 2;
      const sy = (img.height - side) / 2;
      ctx.drawImage(img, sx, sy, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Gambar tidak bisa dibaca"));
    };

    img.src = url;
  });

const formatTanggal = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

const formDari = (p: ProfilApi | null, fallbackNama: string, fallbackEmail: string): ProfileForm => ({
  nama: p?.nama ?? fallbackNama,
  email: p?.email ?? fallbackEmail,
  noHp: p?.noHp ?? "",
  alamat: p?.alamat ?? "",
  ...readExtra(),
});

export default function ProfilePage() {
  const { session, updateProfile } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [profil, setProfil] = useState<ProfilApi | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [form, setForm] = useState<ProfileForm>(() => formDari(null, session?.name ?? "", session?.email ?? ""));
  const [photo, setPhoto] = useState<string>(readPhoto);
  const [errors, setErrors] = useState<FormErrors>({});
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);

  const muat = useCallback(async () => {
    try {
      const res = await ambilProfil();
      setProfil(res.data);
      setForm(formDari(res.data, "", ""));
      setLoadError("");
    } catch (err) {
      setLoadError((err as ApiError).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void muat();
  }, [muat]);

  // Pesan sukses hilang sendiri
  useEffect(() => {
    if (notice?.type !== "success") return;
    const t = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const c = isDark
    ? {
        card: "border-white/10 bg-white/[0.04] text-white",
        strong: "text-white",
        soft: "text-white/50",
        input:
          "border-white/10 bg-white/[0.04] text-white placeholder:text-white/30 focus:border-lime-300/60 focus:ring-lime-300/20 disabled:text-white/60",
        accent: "text-lime-300",
        ghost: "border-white/10 text-white/80 hover:bg-white/[0.06]",
        success: "bg-lime-300/10 text-lime-300",
        error: "bg-red-400/10 text-red-300",
        errorText: "text-red-300",
        avatarRing: "ring-white/10",
        cameraBtn: "border-[#0c0f0b]",
        option: "bg-[#1a1f17] text-white",
        chip: "bg-white/[0.06] text-white/80",
        chipOn: "bg-lime-300/15 text-lime-300",
        chipWait: "bg-amber-300/15 text-amber-300",
        chipOff: "bg-white/[0.06] text-white/50",
        eye: "text-white/50 hover:bg-white/[0.08] hover:text-white",
      }
    : {
        card: "border-slate-200 bg-white text-slate-800",
        strong: "text-slate-900",
        soft: "text-slate-500",
        input:
          "border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:border-lime-500 focus:ring-lime-500/20 disabled:bg-slate-50 disabled:text-slate-600",
        accent: "text-lime-700",
        ghost: "border-slate-200 text-slate-700 hover:bg-slate-100",
        success: "bg-lime-50 text-lime-700",
        error: "bg-red-50 text-red-600",
        errorText: "text-red-600",
        avatarRing: "ring-slate-200",
        cameraBtn: "border-white",
        option: "bg-white text-slate-800",
        chip: "bg-slate-100 text-slate-700",
        chipOn: "bg-lime-100 text-lime-800",
        chipWait: "bg-amber-100 text-amber-800",
        chipOff: "bg-slate-100 text-slate-500",
        eye: "text-slate-500 hover:bg-slate-100 hover:text-slate-700",
      };

  const initials = (form.nama || "?")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const roleText = profil ? ROLE_LABEL[profil.role] : session?.role ? session.role.charAt(0).toUpperCase() + session.role.slice(1) : "";

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setNotice({ type: "error", text: "File harus berupa gambar." });
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setNotice({ type: "error", text: "Ukuran foto maksimal 5 MB." });
      return;
    }

    try {
      setPhoto(await processImage(file));
      setNotice(null);
    } catch {
      setNotice({ type: "error", text: "Foto gagal diproses, coba gambar lain." });
    }
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    const noHp = form.noHp.trim();
    const instagram = form.instagram.trim().replace(/^@/, "");

    if (form.nama.trim().length < 2) next.nama = "Nama minimal 2 karakter.";
    if (noHp && !/^[0-9+\-\s]{8,16}$/.test(noHp)) {
      next.noHp = "No. HP harus 8–16 karakter (angka, +, atau -).";
    }
    if (instagram && !/^[A-Za-z0-9._]{1,30}$/.test(instagram)) {
      next.instagram = "Username Instagram tidak valid.";
    }
    if (form.tanggalLahir) {
      const dob = new Date(form.tanggalLahir);
      if (Number.isNaN(dob.getTime()) || dob > new Date()) {
        next.tanggalLahir = "Tanggal lahir tidak valid.";
      }
    }
    return next;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setNotice({ type: "error", text: "Periksa kembali isian yang ditandai." });
      return;
    }

    setSaving(true);
    try {
      // Data utama -> database
      const res = await ubahProfil({
        nama: form.nama.trim(),
        noHp: form.noHp.trim(),
        alamat: form.alamat.trim(),
      });
      setProfil(res.data);
      updateProfile({ name: res.data.nama });

      // Data tambahan + foto -> browser (sementara)
      try {
        const extra: Extra = {
          tanggalLahir: form.tanggalLahir,
          jenisKelamin: form.jenisKelamin,
          instagram: form.instagram.trim().replace(/^@/, ""),
          bio: form.bio.trim(),
        };
        localStorage.setItem(EXTRA_KEY, JSON.stringify(extra));
        if (photo) localStorage.setItem(PHOTO_KEY, photo);
        else localStorage.removeItem(PHOTO_KEY);
      } catch {
        /* penyimpanan browser penuh: data utama tetap tersimpan di server */
      }

      setForm(formDari(res.data, "", ""));
      setNotice({ type: "success", text: "Profil berhasil disimpan." });
      setEditing(false);
    } catch (err) {
      setNotice({ type: "error", text: (err as ApiError).message || "Gagal menyimpan profil." });
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setForm(formDari(profil, session?.name ?? "", session?.email ?? ""));
    setPhoto(readPhoto());
    setErrors({});
    setEditing(false);
    setNotice(null);
  };

  const field = (
    name: keyof ProfileForm,
    label: string,
    Icon: typeof User,
    opts: {
      type?: string;
      textarea?: boolean;
      readOnly?: boolean;
      placeholder?: string;
      maxLength?: number;
      options?: string[];
      hint?: string;
    } = {},
  ) => {
    const common = {
      name,
      value: form[name],
      onChange: handleChange,
      disabled: !editing || opts.readOnly,
      placeholder: editing ? opts.placeholder : undefined,
      className: `w-full rounded-xl border py-2.5 pl-11 pr-4 text-sm focus:outline-none focus:ring-2 ${c.input}`,
    };

    let control;
    if (opts.options) {
      control = (
        <select {...common}>
          <option value="" className={c.option}>
            Pilih…
          </option>
          {opts.options.map((o) => (
            <option key={o} value={o} className={c.option}>
              {o}
            </option>
          ))}
        </select>
      );
    } else if (opts.textarea) {
      control = (
        <textarea rows={3} maxLength={opts.maxLength} {...common} className={`${common.className} resize-none`} />
      );
    } else {
      control = <input type={opts.type ?? "text"} {...common} />;
    }

    return (
      <label className="block">
        <span className="mb-1.5 flex items-center justify-between">
          <span className={`text-xs font-medium ${c.soft}`}>{label}</span>
          {opts.textarea && opts.maxLength && editing && (
            <span className={`text-xs ${c.soft}`}>
              {form[name].length}/{opts.maxLength}
            </span>
          )}
        </span>
        <span className="relative block">
          <Icon className={`pointer-events-none absolute left-4 top-3 h-4 w-4 ${c.soft}`} />
          {control}
        </span>
        {opts.hint && <span className={`mt-1 block text-xs ${c.soft}`}>{opts.hint}</span>}
        {errors[name] && <span className={`mt-1 block text-xs ${c.errorText}`}>{errors[name]}</span>}
      </label>
    );
  };

  const statusChip = profil
    ? profil.status === "AKTIF"
      ? c.chipOn
      : profil.status === "PENDING"
        ? c.chipWait
        : c.chipOff
    : c.chip;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 px-5 py-6 lg:px-8">
      <div className={`rounded-2xl border p-6 ${c.card}`}>
        {/* Kepala profil */}
        <div className="mb-6 flex items-center gap-4">
          <div className="relative shrink-0">
            <div
              className={`grid h-20 w-20 place-items-center overflow-hidden rounded-full bg-lime-300 text-2xl font-bold text-[#10150c] ring-2 ${c.avatarRing}`}
            >
              {photo ? (
                <img src={photo} alt={`Foto profil ${form.nama || "pengguna"}`} className="h-full w-full object-cover" />
              ) : (
                <span aria-hidden="true">{initials}</span>
              )}
            </div>

            {editing && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-label="Ganti foto profil"
                className={`absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border-2 bg-lime-300 text-[#10150c] transition-transform hover:scale-105 ${c.cameraBtn}`}
              >
                <Camera className="h-4 w-4" />
              </button>
            )}

            <input ref={fileRef} type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className={`truncate text-xl font-semibold ${c.strong}`}>{form.nama || "Pengguna"}</h2>
            {roleText && <p className={`text-sm font-medium ${c.accent}`}>{roleText}</p>}
            {editing && photo && (
              <button
                type="button"
                onClick={() => setPhoto("")}
                className={`mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium ${c.errorText} hover:underline`}
              >
                <Trash2 className="h-3.5 w-3.5" /> Hapus foto
              </button>
            )}
          </div>

          {!editing && !loading && !loadError && (
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setNotice(null);
              }}
              className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${c.ghost}`}
            >
              <Pencil className="h-4 w-4" /> Edit
            </button>
          )}
        </div>

        {loadError && (
          <p role="alert" className={`mb-4 rounded-xl px-4 py-2.5 text-sm ${c.error}`}>
            Gagal memuat profil: {loadError}
          </p>
        )}

        {notice && (
          <p
            role={notice.type === "error" ? "alert" : "status"}
            className={`mb-4 rounded-xl px-4 py-2.5 text-sm ${notice.type === "error" ? c.error : c.success}`}
          >
            {notice.text}
          </p>
        )}

        {/* Ringkasan akun */}
        {profil && (
          <div className="mb-6 grid gap-3 sm:grid-cols-3">
            <div className={`rounded-xl px-4 py-3 ${c.chip}`}>
              <p className={`flex items-center gap-1.5 text-xs ${c.soft}`}>
                <ShieldCheck className="h-3.5 w-3.5" /> Peran
              </p>
              <p className="mt-1 text-sm font-semibold">{ROLE_LABEL[profil.role]}</p>
            </div>
            <div className={`rounded-xl px-4 py-3 ${statusChip}`}>
              <p className="flex items-center gap-1.5 text-xs opacity-70">
                <BadgeCheck className="h-3.5 w-3.5" /> Status akun
              </p>
              <p className="mt-1 text-sm font-semibold">{STATUS_LABEL[profil.status]}</p>
            </div>
            <div className={`rounded-xl px-4 py-3 ${c.chip}`}>
              <p className={`flex items-center gap-1.5 text-xs ${c.soft}`}>
                <Calendar className="h-3.5 w-3.5" /> Bergabung sejak
              </p>
              <p className="mt-1 text-sm font-semibold">{formatTanggal(profil.createdAt)}</p>
            </div>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          {field("nama", "Nama Lengkap", User)}

          <div className="grid gap-4 sm:grid-cols-2">
            {field("email", "Email (untuk login)", Mail, { type: "email", readOnly: true })}
            {field("noHp", "No. HP", Phone, { type: "tel", placeholder: "08xxxxxxxxxx" })}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {field("tanggalLahir", "Tanggal Lahir", Calendar, { type: "date" })}
            {field("jenisKelamin", "Jenis Kelamin", Users, { options: ["Laki-laki", "Perempuan"] })}
          </div>

          {field("instagram", "Instagram", AtSign, { placeholder: "username", maxLength: 31 })}
          {field("alamat", "Alamat", MapPin, { textarea: true, placeholder: "Alamat lengkap", maxLength: 255 })}
          {field("bio", "Tentang Saya", FileText, {
            textarea: true,
            maxLength: BIO_MAX,
            placeholder: "Ceritakan singkat tentang dirimu",
          })}

          {editing && (
            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 rounded-full bg-lime-300 px-5 py-2.5 text-sm font-semibold text-[#10150c] transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                <Save className="h-4 w-4" /> {saving ? "Menyimpan..." : "Simpan"}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                disabled={saving}
                className={`flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium transition-colors ${c.ghost}`}
              >
                <X className="h-4 w-4" /> Batal
              </button>
            </div>
          )}
        </form>
      </div>

      <GantiPassword c={c} />
    </div>
  );
}

/* ---------- Ganti kata sandi ---------- */

interface Tokens {
  card: string;
  strong: string;
  soft: string;
  input: string;
  ghost: string;
  success: string;
  error: string;
  errorText: string;
  eye: string;
}

function GantiPassword({ c }: { c: Tokens }) {
  const [lama, setLama] = useState("");
  const [baru, setBaru] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [lihat, setLihat] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (notice?.type !== "success") return;
    const t = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(t);
  }, [notice]);

  const kekuatan = (() => {
    let skor = 0;
    if (baru.length >= 8) skor++;
    if (baru.length >= 12) skor++;
    if (/[a-z]/.test(baru) && /[A-Z]/.test(baru)) skor++;
    if (/\d/.test(baru) && /[^A-Za-z0-9]/.test(baru)) skor++;
    return skor; // 0-4
  })();
  const labelKekuatan = ["Sangat lemah", "Lemah", "Cukup", "Kuat", "Sangat kuat"][kekuatan];
  const warna = ["bg-red-400", "bg-red-400", "bg-amber-400", "bg-lime-400", "bg-lime-500"][kekuatan];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!lama) return setNotice({ type: "error", text: "Kata sandi lama wajib diisi." });
    if (baru.length < 8) return setNotice({ type: "error", text: "Kata sandi baru minimal 8 karakter." });
    if (baru === lama) return setNotice({ type: "error", text: "Kata sandi baru tidak boleh sama dengan yang lama." });
    if (baru !== konfirmasi) return setNotice({ type: "error", text: "Konfirmasi kata sandi tidak sama." });

    setSaving(true);
    setNotice(null);
    try {
      await gantiPassword(lama, baru);
      setLama("");
      setBaru("");
      setKonfirmasi("");
      setNotice({ type: "success", text: "Kata sandi berhasil diganti." });
    } catch (err) {
      setNotice({ type: "error", text: (err as ApiError).message || "Gagal mengganti kata sandi." });
    } finally {
      setSaving(false);
    }
  };

  const inputClass = `w-full rounded-xl border py-2.5 pl-11 pr-12 text-sm focus:outline-none focus:ring-2 ${c.input}`;

  const kolom = (label: string, value: string, set: (v: string) => void, auto: string, ph: string) => (
    <label className="block">
      <span className={`mb-1.5 block text-xs font-medium ${c.soft}`}>{label}</span>
      <span className="relative block">
        <KeyRound className={`pointer-events-none absolute left-4 top-3 h-4 w-4 ${c.soft}`} />
        <input
          type={lihat ? "text" : "password"}
          autoComplete={auto}
          value={value}
          onChange={(e) => set(e.target.value)}
          placeholder={ph}
          className={inputClass}
        />
      </span>
    </label>
  );

  return (
    <div className={`rounded-2xl border p-6 ${c.card}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className={`text-lg font-semibold ${c.strong}`}>Ganti Kata Sandi</h3>
          <p className={`mt-0.5 text-sm ${c.soft}`}>Gunakan kata sandi yang kuat dan tidak dipakai di tempat lain.</p>
        </div>
        <button
          type="button"
          onClick={() => setLihat((v) => !v)}
          aria-pressed={lihat}
          aria-label={lihat ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${c.eye}`}
        >
          {lihat ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>

      {notice && (
        <p
          role={notice.type === "error" ? "alert" : "status"}
          className={`mb-4 rounded-xl px-4 py-2.5 text-sm ${notice.type === "error" ? c.error : c.success}`}
        >
          {notice.text}
        </p>
      )}

      <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
        {kolom("Kata sandi lama", lama, setLama, "current-password", "Masukkan kata sandi saat ini")}
        {kolom("Kata sandi baru", baru, setBaru, "new-password", "Minimal 8 karakter")}

        {baru && (
          <div aria-live="polite">
            <div className="flex gap-1">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={`h-1.5 flex-1 rounded-full ${i < kekuatan ? warna : "bg-slate-300/40"}`}
                />
              ))}
            </div>
            <p className={`mt-1 text-xs ${c.soft}`}>Kekuatan: {labelKekuatan}</p>
          </div>
        )}

        {kolom("Ulangi kata sandi baru", konfirmasi, setKonfirmasi, "new-password", "Ketik ulang kata sandi baru")}

        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 rounded-full bg-lime-300 px-5 py-2.5 text-sm font-semibold text-[#10150c] transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          <KeyRound className="h-4 w-4" /> {saving ? "Menyimpan..." : "Ganti Kata Sandi"}
        </button>
      </form>
    </div>
  );
}