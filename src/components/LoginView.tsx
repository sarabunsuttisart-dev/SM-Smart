/**
 * ============================================================================
 * src/components/LoginView.tsx — หน้าเข้าสู่ระบบ (Colorful Responsive Split UI)
 * ============================================================================
 * ออกแบบให้รองรับทั้งสมาร์ทโฟนและเดสก์ท็อป:
 * 1. แสดงเฉพาะโลโก้และชื่อ "SM-Smart" ตามที่ผู้ใช้ต้องการ (ไม่มีข้อความอธิบายส่วนเกิน)
 * 2. ใช้โทนสีสันสดใสแบบ Emerald / Teal / Indigo Gradient ทั้งบนพื้นหลังมือถือและแผงเดสก์ท็อป
 * 3. เข้าสู่ระบบด้วย Username และ Password เท่านั้น
 */

import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CircleDollarSign,
  CreditCard,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import {
  cancelLogin2FA,
  loginUser,
  resendLogin2FA,
  setAuthToken,
  setupInitialAdmin,
  verifyLogin2FA,
} from '../services/api';
import type { Branding, UserProfile } from '../types';

interface LoginViewProps {
  setupRequired: boolean;
  onAuthenticated: (user: UserProfile) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
  branding?: Branding;
}

const ORBIT_ICONS = [Users, CreditCard, CircleDollarSign, BarChart3];

/** โลโก้สถานศึกษา (ถ้ายังไม่ได้ตั้งค่าจะใช้ไอคอนหมวกการศึกษาแทน) */
function LogoMark({ branding, className }: { branding?: Branding; className: string }) {
  if (branding?.logoUrl) {
    return <img src={branding.logoUrl} alt={branding.schoolName || 'Logo'} className={`${className} object-contain`} />;
  }
  return <GraduationCap className={className} />;
}

/**
 * หน้าจอ Login ของระบบ SM-Smart ที่แสดงเฉพาะโลโก้ SM-Smart และช่อง Username / Password
 */
export function LoginView({ setupRequired, onAuthenticated, onNotify, branding }: LoginViewProps) {
  const [username, setUsername] = useState(setupRequired ? 'admin' : '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  // ขั้นตอนยืนยันรหัสที่ส่งเข้า Telegram (แอดมินส่วนกลาง)
  const [pending2FAUser, setPending2FAUser] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');

  /**
   * ตรวจสอบข้อมูลและเข้าสู่ระบบด้วย Username และ Password
   */
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setErrorMsg('Sila masukkan username dan password.');
      return;
    }

    if (setupRequired && password.length < 6) {
      setErrorMsg('Password mestilah sekurang-kurangnya 6 aksara.');
      return;
    }

    setLoading(true);
    try {
      if (setupRequired) {
        const res = await setupInitialAdmin({
          username: cleanUser,
          name: 'Pentadbir Pusat',
          email: '',
          password,
        });
        setAuthToken(res.token);
        onNotify('success', 'Berjaya Masuk', `Selamat datang ${res.user.name}`);
        onAuthenticated(res.user);
        return;
      }

      const res = await loginUser(cleanUser, password);
      if (res.require2FA) {
        setPending2FAUser(res.username || cleanUser);
        setOtpCode('');
        onNotify('info', 'Kod Pengesahan', 'Kod 6 digit telah dihantar ke Telegram.');
      } else if (res.user && res.token) {
        setAuthToken(res.token);
        onNotify('success', 'Berjaya Masuk', `Selamat datang ${res.user.name}`);
        onAuthenticated(res.user);
      } else {
        setErrorMsg('Sesi log masuk tidak sah. Sila cuba lagi.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk ke sistem';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }

  /** ตรวจรหัส 6 หลักจาก Telegram */
  async function handleVerify2FA(e: FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (!pending2FAUser) return;
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setErrorMsg('Sila masukkan kod 6 digit.');
      return;
    }
    setLoading(true);
    try {
      const res = await verifyLogin2FA(pending2FAUser, otpCode.trim());
      setAuthToken(res.token);
      onNotify('success', 'Berjaya Masuk', `Selamat datang ${res.user.name}`);
      onAuthenticated(res.user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kod tidak sah';
      setErrorMsg(msg);
      // หมดอายุ/ผิดเกินกำหนด: ให้กลับไปล็อกอินใหม่
      if (msg.includes('log masuk semula')) {
        setPending2FAUser(null);
        setOtpCode('');
        setPassword('');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleResend2FA() {
    if (!pending2FAUser) return;
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await resendLogin2FA(pending2FAUser, password);
      onNotify('info', 'Kod Dihantar', res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghantar kod baharu');
    } finally {
      setLoading(false);
    }
  }

  function handleCancel2FA() {
    cancelLogin2FA();
    setPending2FAUser(null);
    setOtpCode('');
    setPassword('');
    setErrorMsg('');
  }

  const inputBase =
    'w-full pl-11 pr-4 py-3 min-h-[48px] text-sm text-slate-900 border-2 border-slate-200 rounded-xl bg-white/70 outline-none transition-all duration-200';

  return (
    <div className="login-bg relative min-h-screen overflow-hidden grid grid-cols-1 lg:grid-cols-12">
      {/* พื้นหลังเคลื่อนไหว: ลวดลายดาว 8 แฉก + ก้อนแสงลอย */}
      <div aria-hidden="true" className="login-pattern absolute inset-0" />
      <div aria-hidden="true" className="login-blob login-blob-a" />
      <div aria-hidden="true" className="login-blob login-blob-b" />
      <div aria-hidden="true" className="login-blob login-blob-c" />

      {/* ฝั่งซ้าย (เดสก์ท็อป): โลโก้กลางวงโคจรของไอคอนฟีเจอร์ */}
      <section className="relative z-10 hidden lg:flex lg:col-span-6 xl:col-span-7 items-center justify-center p-12">
        <div className="flex flex-col items-center text-center gap-8">
          <div className="relative w-72 h-72 flex items-center justify-center">
            <span className="login-ring login-ring-1" />
            <span className="login-ring login-ring-2" />
            <div className="login-orbit">
              {ORBIT_ICONS.map((Icon, i) => (
                <span
                  key={i}
                  className="login-orbit-item"
                  style={{ ['--angle' as string]: `${i * 90}deg` }}
                >
                  <span className="login-orbit-counter">
                    <Icon className="w-5 h-5 text-white" />
                  </span>
                </span>
              ))}
            </div>
            <div className="login-logo-float relative w-36 h-36 rounded-[2rem] bg-white/95 shadow-2xl shadow-black/20 flex items-center justify-center p-4">
              <LogoMark branding={branding} className="w-full h-full text-emerald-600" />
            </div>
          </div>
          <div className="space-y-2 max-w-md">
            <h2 className="text-4xl xl:text-5xl font-extrabold tracking-tight text-white drop-shadow">
              {branding?.schoolName || 'SM-Smart'}
            </h2>
            {branding?.schoolName && (
              <p className="text-base font-medium text-white/80">SM-Smart</p>
            )}
          </div>
        </div>
      </section>

      {/* ฝั่งขวา และมือถือ: การ์ดเข้าสู่ระบบ */}
      <main className="relative z-10 lg:col-span-6 xl:col-span-5 flex items-center justify-center p-4 sm:p-8 lg:p-12">
        <div className="login-card w-full max-w-md bg-white/90 backdrop-blur-xl rounded-3xl shadow-2xl shadow-black/20 border border-white/70 p-6 sm:p-10 space-y-7">
          {/* โลโก้ + ชื่อ (มือถือเห็นเป็นหัวการ์ด / เดสก์ท็อปเป็นตัวย้ำ) */}
          <div className="flex flex-col items-center text-center gap-3">
            <div className="login-logo-float lg:hidden relative w-20 h-20 rounded-2xl bg-white shadow-lg shadow-emerald-500/20 border border-emerald-100 flex items-center justify-center p-2.5">
              <LogoMark branding={branding} className="w-full h-full text-emerald-600" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight login-title">
              {branding?.schoolName || 'SM-Smart'}
            </h1>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="login-shake flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {pending2FAUser && (
            <form onSubmit={handleVerify2FA} className="space-y-5">
              <div className="flex flex-col items-center text-center gap-2">
                <ShieldCheck className="w-9 h-9 text-teal-600" />
                <p className="text-sm text-slate-600">
                  Masukkan kod 6 digit yang dihantar ke Telegram pentadbir pusat untuk{' '}
                  <span className="font-semibold text-slate-900">{pending2FAUser}</span>
                </p>
              </div>
              <input
                id="login-otp"
                name="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="------"
                className="login-input w-full text-center tracking-[0.5em] font-mono text-xl py-3 min-h-[48px] text-slate-900 border-2 border-slate-200 rounded-xl bg-white/70 outline-none transition-all"
              />
              <button
                type="submit"
                disabled={loading || otpCode.length !== 6}
                className="login-btn w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl text-sm font-bold text-white disabled:opacity-60"
              >
                {loading ? 'Mengesahkan...' : 'Sahkan & Masuk'}
              </button>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => void handleResend2FA()}
                  disabled={loading}
                  className="text-teal-700 hover:underline disabled:opacity-60"
                >
                  Hantar kod semula
                </button>
                <button type="button" onClick={handleCancel2FA} className="text-slate-500 hover:underline">
                  Batal
                </button>
              </div>
            </form>
          )}

          {!pending2FAUser && (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <label htmlFor="login-username" className="block text-sm font-semibold text-slate-700">
                  Username
                </label>
                <div className="relative login-field">
                  <User className="login-field-icon w-4 h-4 text-teal-600 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none transition-transform" />
                  <input
                    id="login-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Username"
                    className={`login-input ${inputBase}`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-password" className="block text-sm font-semibold text-slate-700">
                  Password
                </label>
                <div className="relative login-field">
                  <Lock className="login-field-icon w-4 h-4 text-indigo-600 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none transition-transform" />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={setupRequired ? 'new-password' : 'current-password'}
                    required
                    minLength={setupRequired ? 6 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className={`login-input ${inputBase} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 px-4 flex items-center justify-center text-slate-400 hover:text-indigo-600 focus-visible:outline-none"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tunjuk password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="login-btn w-full min-h-[50px] py-3 px-5 text-white text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 whitespace-nowrap"
              >
                <span>{loading ? 'Memproses...' : 'Log Masuk'}</span>
                {!loading && <ArrowRight className="w-4 h-4 login-btn-arrow" />}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
