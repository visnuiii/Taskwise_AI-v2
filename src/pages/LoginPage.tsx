import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { BrandLogo } from '../components/BrandLogo';

interface LoginPageProps {
  onShowToast: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

type AuthMode = 'login' | 'register' | 'forgot';

function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi tidak cocok. Periksa kembali kredensial akunmu.';
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk atau gunakan Lupa kata sandi.';
    case 'auth/weak-password':
      return 'Kata sandi minimal 6 karakter agar akun tetap aman.';
    case 'auth/invalid-email':
      return 'Format email tidak valid. Contoh: nama@mahasiswa.ac.id.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba kembali.';
    case 'auth/popup-closed-by-user':
      return 'Jendela masuk Google ditutup sebelum proses selesai.';
    case 'auth/popup-blocked':
      return 'Popup masuk Google diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.';
    case 'auth/network-request-failed':
      return 'Koneksi jaringan bermasalah. Periksa koneksi internetmu lalu coba kembali.';
    case 'auth/operation-not-allowed':
      return 'Login Email/Password belum diaktifkan di Firebase Console. Aktifkan di Authentication → Sign-in method, atau masuk menggunakan Google.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Gagal memproses autentikasi. Silakan coba kembali.';
  }
}

export function LoginPage({ onShowToast }: LoginPageProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setGoogleSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onShowToast('Berhasil masuk dengan akun Google.', 'success');
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    const cleanPass = password;

    setErrorMsg('');
    setInfoMsg('');

    if (mode === 'forgot') {
      if (!cleanEmail) {
        setErrorMsg('Masukkan email terdaftar untuk mengirim tautan reset kata sandi.');
        return;
      }
      setSubmitting(true);
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        const msg = `Tautan reset kata sandi telah dikirim ke ${cleanEmail}. Periksa inbox atau folder spam.`;
        setInfoMsg(msg);
        onShowToast('Email reset kata sandi berhasil dikirim.', 'info');
        setMode('login');
      } catch (err) {
        setErrorMsg(mapAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!cleanEmail || !cleanPass) {
      setErrorMsg('Email dan kata sandi wajib diisi.');
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setErrorMsg('Nama lengkap mahasiswa wajib diisi.');
        return;
      }
      if (cleanPass.length < 6) {
        setErrorMsg('Kata sandi minimal 6 karakter.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        const credential = await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          cleanPass
        );
        await updateProfile(credential.user, { displayName: name.trim() });
        await sendEmailVerification(credential.user);
        onShowToast(
          'Akun berhasil dibuat. Periksa emailmu untuk verifikasi akun.',
          'success'
        );
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, cleanPass);
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const isBusy = submitting || googleSubmitting;

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background text-on-surface">
      {/* Left Section: Brand & Product Preview */}
      <section className="lg:col-span-7 bg-background-secondary border-b lg:border-b-0 lg:border-r border-border p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-xl">
        <div className="max-w-xl mx-auto lg:mx-0 w-full flex flex-col gap-gutter-xl">
          {/* Brand */}
          <BrandLogo size="md" />

          {/* Hero Headline */}
          <div className="flex flex-col gap-gutter-md">
            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface text-balance">
              Prioritaskan tugas. Kendalikan produktivitas.
            </h1>
            <p className="font-body text-body-md text-on-surface-secondary text-pretty max-w-lg">
              Kelola seluruh tugas kuliah secara pribadi dan aman dengan metode pengambilan keputusan
              multi-kriteria <strong className="text-on-surface font-medium">SMART</strong> serta
              analisis <strong className="text-ai-violet-text font-medium">Google Gemini AI</strong>.
            </p>
          </div>

          {/* Product Preview Card */}
          <div className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm border-b border-border pb-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="w-2.5 h-2.5 rounded-full bg-critical" />
                <span className="font-label text-label-sm text-on-surface">
                  Contoh Antrean Prioritas SMART
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-ai-violet-tint border border-ai-violet/30 text-ai-violet-text font-label text-label-sm">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  auto_awesome
                </span>
                Gemini AI Aktif
              </span>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <div className="bg-surface-elevated border border-crimson/40 rounded p-3 flex items-center justify-between gap-gutter-sm">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-title text-title-sm text-on-surface truncate">
                    Laporan Akhir &amp; Demo Proyek Web
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-secondary">
                    IF501 • Besok, 23:59 WIB
                  </span>
                </div>
                <div className="flex items-center gap-gutter-sm shrink-0">
                  <span className="px-2 py-0.5 rounded-sm bg-critical-tint text-critical font-label text-label-sm">
                    Kritis
                  </span>
                  <span className="font-mono text-mono-lg text-critical tabular-nums">92.5</span>
                </div>
              </div>

              <div className="bg-background-secondary border border-border rounded p-3 flex items-center justify-between gap-gutter-sm">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-title text-title-sm text-on-surface truncate">
                    Lab Eksploitasi &amp; Laporan Kerentanan
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-secondary">
                    IF502 • 2 hari lagi
                  </span>
                </div>
                <div className="flex items-center gap-gutter-sm shrink-0">
                  <span className="px-2 py-0.5 rounded-sm bg-high-tint text-high font-label text-label-sm">
                    Tinggi
                  </span>
                  <span className="font-mono text-mono-lg text-high tabular-nums">67.5</span>
                </div>
              </div>

              <div className="bg-background-secondary border border-border rounded p-3 flex items-center justify-between gap-gutter-sm">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-title text-title-sm text-on-surface truncate">
                    Presentasi Kelompok Algoritma Pencarian
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-secondary">
                    IF503 • 5 hari lagi
                  </span>
                </div>
                <div className="flex items-center gap-gutter-sm shrink-0">
                  <span className="px-2 py-0.5 rounded-sm bg-high-tint text-high font-label text-label-sm">
                    Tinggi
                  </span>
                  <span className="font-mono text-mono-lg text-high tabular-nums">52.5</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Three Compact Feature Highlights */}
        <div className="max-w-xl mx-auto lg:mx-0 w-full grid grid-cols-1 sm:grid-cols-3 gap-gutter-md pt-gutter-md border-t border-border">
          <div className="flex items-start gap-2.5">
            <span
              className="material-symbols-outlined text-[20px] text-crimson shrink-0 mt-0.5"
              aria-hidden="true"
            >
              shield_person
            </span>
            <div>
              <p className="font-title text-title-sm text-on-surface">Isolasi Akun Aman</p>
              <p className="font-body text-body-sm text-on-surface-secondary">
                Data terpisah per akun pengguna.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <span
              className="material-symbols-outlined text-[20px] text-ai-violet-text shrink-0 mt-0.5"
              aria-hidden="true"
            >
              auto_awesome
            </span>
            <div>
              <p className="font-title text-title-sm text-on-surface">AI Task Assistant</p>
              <p className="font-body text-body-sm text-on-surface-secondary">
                Pecah tugas jadi subtugas.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <span
              className="material-symbols-outlined text-[20px] text-success shrink-0 mt-0.5"
              aria-hidden="true"
            >
              analytics
            </span>
            <div>
              <p className="font-title text-title-sm text-on-surface">SMART Multi-Kriteria</p>
              <p className="font-body text-body-sm text-on-surface-secondary">
                Bobot objektif 5 kriteria (1–5).
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Right Section: Real Firebase Auth Card */}
      <main className="lg:col-span-5 flex items-center justify-center p-gutter-lg lg:p-gutter-xl">
        <div className="tw-enter w-full max-w-md bg-surface border border-border rounded-md p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg">
          <header className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-lg text-on-surface">
              {mode === 'login'
                ? 'Masuk ke Akun'
                : mode === 'register'
                  ? 'Daftar Akun Baru'
                  : 'Pulihkan Kata Sandi'}
            </h2>
            <p className="font-body text-body-sm text-on-surface-secondary">
              {mode === 'login'
                ? 'Masuk untuk mengakses tugas dan mata kuliah milikmu.'
                : mode === 'register'
                  ? 'Buat akun pribadi dengan ruang data kosong yang terisolasi.'
                  : 'Masukkan email yang terdaftar untuk menerima tautan reset kata sandi.'}
            </p>
          </header>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded bg-critical-tint border border-critical/40 flex items-start gap-2.5 tw-scale-in"
            >
              <span
                className="material-symbols-outlined text-[18px] text-critical shrink-0 mt-0.5"
                aria-hidden="true"
              >
                error
              </span>
              <p className="font-body text-body-sm text-on-surface">{errorMsg}</p>
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="p-3 rounded bg-success-tint border border-success/40 flex items-start gap-2.5 tw-scale-in"
            >
              <span
                className="material-symbols-outlined text-[18px] text-success shrink-0 mt-0.5"
                aria-hidden="true"
              >
                mark_email_read
              </span>
              <p className="font-body text-body-sm text-on-surface">{infoMsg}</p>
            </div>
          )}

          {mode !== 'forgot' && (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleGoogleSignIn}
                className="w-full inline-flex items-center justify-center gap-2.5 px-gutter-md py-2.5 rounded bg-surface-elevated hover:bg-border/60 active:scale-[0.98] disabled:opacity-70 border border-border text-on-surface font-label text-label-md font-medium transition-all duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
              >
                {googleSubmitting ? (
                  <span
                    className="material-symbols-outlined text-[18px] tw-spin"
                    aria-hidden="true"
                  >
                    progress_activity
                  </span>
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
                    />
                    <path
                      fill="#34A853"
                      d="M3.7 7.4l3.2 2.3C7.8 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 8.3 2.5 5.1 4.5 3.7 7.4z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M12 21.5c2.5 0 4.6-.8 6.2-2.3l-2.9-2.4c-.8.6-1.9 1.1-3.3 1.1-2.5 0-4.7-1.7-5.4-4l-3.2 2.5c1.5 3 4.8 5.1 8.6 5.1z"
                    />
                    <path
                      fill="#4285F4"
                      d="M21.1 12.3c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.2 1.1-.9 2-1.8 2.6l2.9 2.4c1.7-1.6 2.5-4 2.5-7.3z"
                    />
                  </svg>
                )}
                <span>
                  {googleSubmitting ? 'Menghubungkan Google...' : 'Lanjutkan dengan Google'}
                </span>
              </button>

              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="font-label text-[11px] uppercase tracking-wider text-on-surface-muted">
                  atau dengan email
                </span>
                <div className="h-px flex-1 bg-border" />
              </div>
            </>
          )}

          <form className="flex flex-col gap-gutter-md" onSubmit={handleSubmit}>
            {mode === 'register' && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface-secondary">
                  Nama Lengkap
                </span>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined text-[18px] text-on-surface-muted absolute left-3 pointer-events-none"
                    aria-hidden="true"
                  >
                    person
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama lengkap mahasiswa"
                    autoComplete="name"
                    required
                    className="w-full pl-10 pr-3.5 py-2.5 rounded bg-background-secondary border border-border text-on-surface placeholder-on-surface-muted font-body text-body-md focus:border-crimson focus:ring-1 focus:ring-crimson focus:outline-none transition-all duration-state-change"
                  />
                </div>
              </label>
            )}

            {/* Email */}
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Email Mahasiswa
              </span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined text-[18px] text-on-surface-muted absolute left-3 pointer-events-none"
                  aria-hidden="true"
                >
                  mail
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@mahasiswa.ac.id"
                  autoComplete="email"
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 rounded bg-background-secondary border border-border text-on-surface placeholder-on-surface-muted font-body text-body-md focus:border-crimson focus:ring-1 focus:ring-crimson focus:outline-none transition-all duration-state-change"
                />
              </div>
            </label>

            {/* Password */}
            {mode !== 'forgot' && (
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="password-input"
                    className="font-label text-label-sm text-on-surface-secondary"
                  >
                    Kata Sandi
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                      className="font-label text-label-sm text-crimson-text hover:underline transition-colors duration-state-change"
                    >
                      Lupa kata sandi?
                    </button>
                  )}
                </div>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined text-[18px] text-on-surface-muted absolute left-3 pointer-events-none"
                    aria-hidden="true"
                  >
                    lock
                  </span>
                  <input
                    id="password-input"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'register' ? 'Minimal 6 karakter' : 'Masukkan kata sandi'
                    }
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    required
                    className="w-full pl-10 pr-10 py-2.5 rounded bg-background-secondary border border-border text-on-surface placeholder-on-surface-muted font-body text-body-md focus:border-crimson focus:ring-1 focus:ring-crimson focus:outline-none transition-all duration-state-change"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="Tampilkan atau sembunyikan kata sandi"
                    className="absolute right-2.5 p-1 text-on-surface-muted hover:text-on-surface active:scale-90 transition-all duration-state-change"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isBusy}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-crimson hover:bg-crimson-hover active:scale-[0.98] disabled:opacity-75 text-background font-label text-label-lg font-semibold transition-all duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              {submitting ? (
                <>
                  <span
                    className="material-symbols-outlined text-[18px] tw-spin"
                    aria-hidden="true"
                  >
                    progress_activity
                  </span>
                  <span>Memproses...</span>
                </>
              ) : (
                <>
                  <span>
                    {mode === 'login'
                      ? 'Masuk ke TaskWise AI'
                      : mode === 'register'
                        ? 'Daftar Akun'
                        : 'Kirim Tautan Reset'}
                  </span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </>
              )}
            </button>
          </form>

          {/* Switch Mode Link */}
          <p className="text-center font-body text-body-sm text-on-surface-secondary">
            {mode === 'login' ? (
              <>
                Belum punya akun?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="text-crimson-text font-medium hover:underline"
                >
                  Daftar sekarang
                </button>
              </>
            ) : (
              <>
                Sudah punya akun?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="text-crimson-text font-medium hover:underline"
                >
                  Kembali masuk
                </button>
              </>
            )}
          </p>
        </div>
      </main>
    </div>
  );
}
