/**
 * ============================================================================
 * src/components/MobileNav.tsx — เมนูสำหรับสมาร์ทโฟน (แสดงเฉพาะจอ < md)
 * ============================================================================
 * 1. HomeView   : หน้าแรก — การ์ดต้อนรับ + ไอคอนเมนูตามสิทธิ์ที่ผู้ดูแลระบบตั้งค่าไว้
 * 2. MobileNav  : แท็บล่าง 5 ช่อง (หน้าแรก / แดชบอร์ด / เมนูทั้งหมด / กระเป๋าเงิน / ตั้งค่าส่วนตัว)
 *                 + Bottom Sheet "เมนูทั้งหมด" แสดงไอคอนทุกเมนูที่ผู้ใช้มีสิทธิ์
 * ป้ายข้อความทั้งหมดอยู่ใน LABELS ด้านล่าง แก้ภาษาได้ที่เดียว
 * ============================================================================
 */

import { useEffect, useState, type ComponentType } from 'react';
import { GraduationCap, Home, LayoutDashboard, LayoutGrid, LogOut, Settings, Wallet, X } from 'lucide-react';
import type { Branding, UserProfile } from '../types';

export interface NavItem {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  iconColor: string;
  activeBg: string;
}

const LABELS = {
  home: 'หน้าแรก',
  dashboard: 'แดชบอร์ด',
  all: 'เมนูทั้งหมด',
  wallet: 'กระเป๋าเงิน',
  profile: 'ตั้งค่าส่วนตัว',
  settings: 'ตั้งค่าระบบ',
  logout: 'ออกจากระบบ',
  welcome: 'สวัสดี',
  yourMenus: 'เมนูของคุณ',
  close: 'ปิด',
};

const SETTINGS_ITEM: NavItem = {
  id: 'settings',
  label: LABELS.settings,
  icon: Settings,
  iconColor: 'text-indigo-500',
  activeBg: 'from-indigo-500 to-violet-500',
};

function IconTile({ item, onClick, active }: { item: NavItem; onClick: () => void; active?: boolean }) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-2 py-3 active:scale-90 transition-transform focus:outline-none"
    >
      <span
        className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm border ${
          active
            ? `bg-gradient-to-br ${item.activeBg} text-white border-transparent`
            : `bg-white border-slate-100 ${item.iconColor}`
        }`}
      >
        <Icon className="w-7 h-7" />
      </span>
      <span className="text-[11px] font-semibold text-slate-700 text-center leading-tight line-clamp-2 px-1">
        {item.label}
      </span>
    </button>
  );
}

/** หน้าแรกบนมือถือ */
export function HomeView({
  currentUser,
  branding,
  items,
  onNavigate,
}: {
  currentUser: UserProfile;
  branding: Branding;
  items: NavItem[];
  onNavigate: (id: string) => void;
}) {
  const tiles = [...items, SETTINGS_ITEM];
  return (
    <div className="space-y-5 md:hidden">
      <div className="rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-indigo-600 p-5 text-white shadow-lg">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center p-2 shrink-0 shadow-md">
            {branding.logoUrl ? (
              <img src={branding.logoUrl} alt="" className="w-full h-full object-contain" />
            ) : (
              <GraduationCap className="w-9 h-9 text-emerald-600" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs text-white/80">{LABELS.welcome}</p>
            <p className="text-lg font-extrabold leading-tight truncate">{currentUser.name}</p>
            <p className="text-xs text-white/80 truncate">
              {branding.schoolName || 'SM-Smart'} · {currentUser.role}
            </p>
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-sm font-bold text-slate-900 mb-1">{LABELS.yourMenus}</h2>
        <div className="grid grid-cols-3 gap-x-2 bg-white/70 rounded-2xl border border-slate-100 px-2 py-1">
          {tiles.map((item) => (
            <IconTile key={item.id} item={item} onClick={() => onNavigate(item.id)} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** แท็บล่าง + Bottom Sheet เมนูทั้งหมด */
export function MobileNav({
  items,
  activePage,
  onNavigate,
  onLogout,
}: {
  items: NavItem[];
  activePage: string;
  onNavigate: (id: string) => void;
  onLogout: () => void;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const hasFinance = items.some((i) => i.id === 'finance');

  // ปิด Sheet เมื่อเปลี่ยนหน้า
  useEffect(() => setSheetOpen(false), [activePage]);

  const go = (id: string) => {
    setSheetOpen(false);
    onNavigate(id);
  };

  const tab = (id: string, label: string, Icon: NavItem['icon'], color: string) => {
    const active = activePage === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => go(id)}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        className="relative flex-1 flex flex-col items-center gap-0.5 pt-2.5 pb-1.5 active:scale-90 transition-transform focus:outline-none"
      >
        {active && <span className={`absolute top-0 h-[3px] w-8 rounded-full bg-gradient-to-r ${color}`} />}
        <span
          className={`flex items-center justify-center w-11 h-8 rounded-2xl transition-all duration-300 ${
            active ? `bg-gradient-to-br ${color} text-white shadow-lg -translate-y-1` : 'text-slate-500'
          }`}
        >
          <Icon className={`w-5 h-5 ${active ? 'animate-tab-pop' : ''}`} />
        </span>
        <span className={`text-[10px] leading-tight font-semibold ${active ? 'text-slate-900' : 'text-slate-500'}`}>
          {label}
        </span>
      </button>
    );
  };

  return (
    <>
      {sheetOpen && (
        <div className="no-print md:hidden fixed inset-0 z-40 flex items-end" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label={LABELS.close}
            onClick={() => setSheetOpen(false)}
            className="absolute inset-0 bg-slate-900/50 animate-fade-in"
          />
          <div className="relative w-full bg-white rounded-t-3xl shadow-2xl animate-sheet-up px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[80vh] overflow-y-auto">
            <div className="mx-auto w-10 h-1 rounded-full bg-slate-300 mb-3" />
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-base font-bold text-slate-900">{LABELS.all}</h2>
              <button type="button" onClick={() => setSheetOpen(false)} className="p-2 text-slate-500" aria-label={LABELS.close}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-x-1">
              {[...items, SETTINGS_ITEM].map((item) => (
                <IconTile key={item.id} item={item} active={activePage === item.id} onClick={() => go(item.id)} />
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setSheetOpen(false);
                onLogout();
              }}
              className="mt-3 w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-rose-600 bg-rose-50"
            >
              <LogOut className="w-4 h-4" />
              {LABELS.logout}
            </button>
          </div>
        </div>
      )}

      <nav
        aria-label="Navigasi Bawah"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex items-stretch justify-around px-1">
          {tab('home', LABELS.home, Home, 'from-emerald-500 to-teal-500')}
          {tab('main', LABELS.dashboard, LayoutDashboard, 'from-blue-500 to-cyan-500')}

          {/* ปุ่มกลาง: เมนูทั้งหมด */}
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label={LABELS.all}
            aria-expanded={sheetOpen}
            className="flex-1 flex flex-col items-center gap-0.5 pb-1.5 active:scale-90 transition-transform focus:outline-none"
          >
            <span className="-mt-5 w-14 h-14 rounded-full bg-gradient-to-br from-emerald-500 via-teal-600 to-indigo-600 text-white shadow-lg shadow-teal-600/40 ring-4 ring-white flex items-center justify-center">
              <LayoutGrid className="w-6 h-6" />
            </span>
            <span className="text-[10px] leading-tight font-semibold text-slate-700">{LABELS.all}</span>
          </button>

          {hasFinance && tab('finance', LABELS.wallet, Wallet, 'from-lime-500 to-green-500')}
          {tab('settings', LABELS.profile, Settings, 'from-indigo-500 to-violet-500')}
        </div>
      </nav>
    </>
  );
}
