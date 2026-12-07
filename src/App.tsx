/**
 * ============================================================================
 * src/App.tsx — คอมโพเนนต์หลักของแอปพลิเคชัน SM-Smart
 * ============================================================================
 * แทนที่ Index.html ของ Google Apps Script โดยทำหน้าที่:
 * 1. ตรวจสอบสถานะการตั้งค่าผู้ดูแลระบบเริ่มต้น (`fetchAuthStatus`)
 * 2. จัดการสถานะผู้ใช้ปัจจุบัน (Session อยู่ใน Memory ผ่าน `api.ts`)
 * 3. คำนวณสิทธิ์เมนูรายแท็บตาม Role และสิทธิ์เฉพาะบุคคล (`menuPermissions`)
 * 4. เดสก์ท็อป: เมนูอยู่บน Top Bar / มือถือ: Bottom Tab Bar แบบแอปโทรศัพท์
 * 5. สลับหน้าจอระหว่าง Dashboard, Penduduk, ID Card, Kelompok, Kewangan, Laporan และ Tetapan
 *
 * หมายเหตุ: ต้องเพิ่ม keyframes/animation (tab-pop, tab-wiggle) ใน src/index.css
 * ============================================================================
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  CircleDollarSign,
  CreditCard,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
} from 'lucide-react';
import { HomeView, MobileNav } from './components/MobileNav';
import { ConfirmModal } from './components/ConfirmModal';
import { DashboardView } from './components/DashboardView';
import { FinanceView } from './components/FinanceView';
import { IDCardView } from './components/IDCardView';
import { LoginView } from './components/LoginView';
import { PopGroupView } from './components/PopGroupView';
import { PopRegistrationView } from './components/PopRegistrationView';
import { ReportView } from './components/ReportView';
import { SettingsView } from './components/SettingsView';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { fetchBranding, fetchMenuPermissions, fetchAuthStatus, setAuthToken } from './services/api';
import type {
  Branding,
  DashboardData,
  DashboardNotification,
  DashboardTab,
  MenuPermissions,
  UserProfile,
} from './types';

type AppPage = DashboardTab | 'settings' | 'home';

/** ตรวจว่าเป็นหน้าจอมือถือ (ต่ำกว่า breakpoint md = 768px) */
function useIsMobile(): boolean {
  const query = '(max-width: 767px)';
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return mobile;
}

const EMPTY_BRANDING: Branding = { schoolName: '', logoUrl: '' };

export default function App() {
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [activePage, setActivePage] = useState<AppPage>('main');
  const [branding, setBranding] = useState<Branding>(EMPTY_BRANDING);
  const isMobile = useIsMobile();
  const brandTitle = branding.schoolName || 'SM-Smart';

  // สิทธิ์เมนูตาม Role และรายการแจ้งเตือนสำหรับ Bell Dropdown
  const [rolePermissions, setRolePermissions] = useState<Record<string, MenuPermissions>>({});
  const [notifications, setNotifications] = useState<DashboardNotification[]>([]);
  const [readNotiIds, setReadNotiIds] = useState<Set<string>>(new Set());
  const [notiDropdownOpen, setNotiDropdownOpen] = useState(false);

  // ยืนยันออกจากระบบ (แทน window.confirm / Swal)
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  // ระบบ Toast Notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastSeqRef = useRef(1);

  /**
   * แสดงการแจ้งเตือนแบบลอยมุมขวาบน และซ่อนอัตโนมัติใน 4 วินาที
   */
  const notify = useCallback(
    (type: 'success' | 'error' | 'info', title: string, description?: string) => {
      const id = toastSeqRef.current++;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    [],
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  /**
   * ตรวจสอบสถานะการติดตั้งครั้งแรก (First-Run Admin Setup) เมื่อเปิดแอป
   */
  useEffect(() => {
    let active = true;
    fetchAuthStatus()
      .then((res) => {
        if (active) setSetupRequired(Boolean(res.setupRequired));
      })
      .catch(() => {
        // กรณีเชื่อมต่อชั่วคราวไม่ได้ ให้เข้าหน้า Login ตามปกติ
      })
      .finally(() => {
        if (active) setCheckingSetup(false);
      });
    return () => {
      active = false;
    };
  }, []);

  /** โหลดโลโก้/ชื่อสถานศึกษา (เปิดอ่านได้ก่อน Login) หลังรู้โหมดการเชื่อมต่อแล้ว */
  useEffect(() => {
    if (checkingSetup) return;
    void fetchBranding().then(setBranding);
  }, [checkingSetup]);

  /** อัปเดตชื่อแท็บและไอคอนเบราว์เซอร์ตามโลโก้สถานศึกษา */
  useEffect(() => {
    document.title = brandTitle;
    if (!branding.logoUrl) return;
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.type = 'image/png';
    link.href = branding.logoUrl;
  }, [branding, brandTitle]);

  /**
   * เมื่อ Login สำเร็จ ให้โหลดตารางสิทธิ์ Role จาก Backend
   */
  const handleAuthenticated = useCallback(async (user: UserProfile) => {
    setCurrentUser(user);
    setSetupRequired(false);
    setActivePage(window.matchMedia('(max-width: 767px)').matches ? 'home' : 'main');
    try {
      const perms = await fetchMenuPermissions();
      setRolePermissions(perms || {});
    } catch {
      // ใช้ menuPermissions จากโปรไฟล์ผู้ใช้เป็นค่าเริ่มต้น
    }
  }, []);

  /**
   * รับข้อมูลแจ้งเตือนล่าสุดเมื่อ Dashboard โหลดข้อมูลเสร็จ
   */
  const handleDashboardDataLoaded = useCallback((data: DashboardData) => {
    setNotifications(data.notifications || []);
  }, []);

  /**
   * คำนวณสิทธิ์การแสดงเมนูแต่ละแท็บของผู้ใช้ปัจจุบัน
   */
  const effectivePermissions: MenuPermissions = useMemo(() => {
    if (!currentUser) {
      return { population: false, idcard: false, grouping: false, finance: false, report: false };
    }
    if (currentUser.role === 'Admin') {
      return { population: true, idcard: true, grouping: true, finance: true, report: true };
    }
    const roleDefault = rolePermissions[currentUser.role];
    const userPerm = currentUser.menuPermissions;
    return {
      population: userPerm?.population ?? roleDefault?.population ?? false,
      idcard: userPerm?.idcard ?? roleDefault?.idcard ?? false,
      grouping: userPerm?.grouping ?? roleDefault?.grouping ?? false,
      finance: userPerm?.finance ?? roleDefault?.finance ?? false,
      report: userPerm?.report ?? roleDefault?.report ?? true,
    };
  }, [currentUser, rolePermissions]);

  /**
   * ออกจากระบบและล้าง Bearer Token ใน Memory
   */
  function handleConfirmLogout() {
    setAuthToken(null);
    setCurrentUser(null);
    setNotifications([]);
    setNotiDropdownOpen(false);
    setLogoutModalOpen(false);
    setActivePage('main');
    notify('info', 'Log Keluar', 'Anda telah berjaya log keluar daripada sistem');
  }

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readNotiIds.has(n.id)).length,
    [notifications, readNotiIds],
  );

  function toggleNotifications() {
    setNotiDropdownOpen((prev) => {
      const next = !prev;
      if (next && notifications.length > 0) {
        setReadNotiIds(new Set(notifications.map((n) => n.id)));
      }
      return next;
    });
  }

  /**
   * รายการแท็บ พร้อมสีประจำแท็บ (ใช้ Tailwind class แบบเต็ม ไม่ต่อสตริง)
   */
  const navTabs = useMemo(() => {
    const allTabs: Array<{
      id: DashboardTab;
      label: string;
      icon: typeof LayoutDashboard;
      visible: boolean;
      iconColor: string;
      activeBg: string;
    }> = [
      {
        id: 'main',
        label: 'Dashboard',
        icon: LayoutDashboard,
        visible: true,
        iconColor: 'text-emerald-500',
        activeBg: 'from-emerald-500 to-teal-500',
      },
      {
        id: 'population',
        label: 'Penduduk',
        icon: Users,
        visible: effectivePermissions.population,
        iconColor: 'text-blue-500',
        activeBg: 'from-blue-500 to-cyan-500',
      },
      {
        id: 'idcard',
        label: 'ID Card',
        icon: CreditCard,
        visible: effectivePermissions.idcard,
        iconColor: 'text-violet-500',
        activeBg: 'from-violet-500 to-fuchsia-500',
      },
      {
        id: 'grouping',
        label: 'Kelompok',
        icon: FolderKanban,
        visible: effectivePermissions.grouping,
        iconColor: 'text-amber-500',
        activeBg: 'from-amber-500 to-orange-500',
      },
      {
        id: 'finance',
        label: 'Kewangan',
        icon: CircleDollarSign,
        visible: effectivePermissions.finance,
        iconColor: 'text-lime-600',
        activeBg: 'from-lime-500 to-green-500',
      },
      {
        id: 'report',
        label: 'Laporan',
        icon: BarChart3,
        visible: effectivePermissions.report,
        iconColor: 'text-rose-500',
        activeBg: 'from-rose-500 to-pink-500',
      },
    ];
    return allTabs.filter((t) => t.visible);
  }, [effectivePermissions]);

  // กรณีกำลังตรวจสอบสถานะเริ่มต้น
  if (checkingSetup) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500">Memuatkan sistem...</div>
      </div>
    );
  }

  // กรณียังไม่ได้เข้าสู่ระบบ
  if (!currentUser) {
    return (
      <>
        <LoginView
          setupRequired={setupRequired}
          onAuthenticated={(u) => void handleAuthenticated(u)}
          onNotify={notify}
          branding={branding}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/35 to-indigo-50/40 text-slate-900 flex flex-col">
      {/* แถบนำทางหลัก 3 โซน (ซ่อนเมื่อพิมพ์ PDF) */}
      <header className="no-print sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="h-1 bg-gradient-to-r from-emerald-500 via-blue-600 to-purple-600" />
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* โซนซ้าย: แบรนด์ */}
          <button
            type="button"
            onClick={() => setActivePage('main')}
            className="flex items-center gap-2.5 shrink-0 text-left focus:outline-none group"
            aria-label={brandTitle}
            title={brandTitle}
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 via-teal-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform overflow-hidden">
              {branding.logoUrl ? (
                <img src={branding.logoUrl} alt="" className="w-full h-full object-contain bg-white p-0.5" />
              ) : (
                <GraduationCap className="w-5 h-5" />
              )}
            </div>
            <div className="whitespace-nowrap min-w-0">
              <div className="text-sm font-extrabold bg-gradient-to-r from-emerald-700 via-blue-700 to-indigo-700 bg-clip-text text-transparent leading-tight max-w-[10rem] sm:max-w-[16rem] truncate">
                {brandTitle}
              </div>
              <div className="hidden sm:block text-[11px] font-medium text-slate-500 leading-tight">SM-Smart</div>
            </div>
          </button>

          {/* โซนกลาง: เมนูนำทางหลัก (เฉพาะเดสก์ท็อป — มือถือใช้ Bottom Tab Bar) */}
          <nav
            aria-label="Navigasi Utama"
            className="hidden md:flex items-center gap-1 overflow-x-auto py-1"
          >
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActivePage(tab.id)}
                  aria-label={tab.label}
                  title={tab.label}
                  className={`group inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    isActive
                      ? `bg-gradient-to-r ${tab.activeBg} text-white shadow-sm`
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 group-hover:animate-tab-wiggle ${
                      isActive ? '' : tab.iconColor
                    }`}
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* โซนขวา: กระดิ่งแจ้งเตือน, ข้อมูลผู้ใช้, ตั้งค่า และออกจากระบบ */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* กระดิ่งแจ้งเตือน */}
            <div className="relative">
              <button
                type="button"
                onClick={toggleNotifications}
                className="relative p-2.5 sm:p-2 text-slate-600 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                aria-label="Pemberitahuan"
                title="Pemberitahuan"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-600 text-white text-[9px] font-mono font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notiDropdownOpen && (
                <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] max-w-xs sm:w-80 bg-white border border-slate-200 rounded-xl shadow-lg p-3 z-40 space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold text-slate-900">Pemberitahuan Terkini</span>
                    <button
                      type="button"
                      onClick={() => setNotiDropdownOpen(false)}
                      className="text-[11px] text-slate-500 hover:text-slate-800"
                    >
                      Tutup
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4">
                      Tiada pemberitahuan baharu
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className="p-2.5 rounded-lg bg-gradient-to-r from-blue-50/70 to-emerald-50/70 border border-blue-100 text-xs text-slate-700 leading-relaxed"
                        >
                          {n.text}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ข้อมูลผู้ใช้ (Zero-Pill Typography) */}
            <div className="hidden lg:block text-right pr-2.5 border-r border-slate-200 whitespace-nowrap">
              <div className="text-xs font-bold text-slate-900 leading-tight">
                {currentUser.name}
              </div>
              <div className="text-[11px] font-medium text-emerald-700 leading-tight">
                {currentUser.role} · {currentUser.level}
                {currentUser.areaId ? ` (${currentUser.areaId})` : ''}
              </div>
            </div>

            {/* ปุ่มตั้งค่าระบบ */}
            <button
              type="button"
              onClick={() => setActivePage('settings')}
              title="Tetapan Sistem"
              aria-label="Tetapan Sistem"
              className={`hidden md:inline-flex p-2.5 sm:p-2 rounded-lg transition-all shrink-0 ${
                activePage === 'settings'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-indigo-700 hover:bg-indigo-50'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* ปุ่มออกจากระบบ */}
            <button
              type="button"
              onClick={() => setLogoutModalOpen(true)}
              title="Log Keluar"
              aria-label="Log Keluar"
              className="hidden md:inline-flex p-2.5 sm:p-2 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* เนื้อหาหลักของแต่ละหน้า (เว้นล่างบนมือถือให้พ้น Bottom Tab Bar) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-28 md:pb-6">
        {activePage === 'home' && isMobile && (
          <HomeView
            currentUser={currentUser}
            branding={branding}
            items={navTabs}
            onNavigate={(id) => setActivePage(id as AppPage)}
          />
        )}

        {(activePage === 'main' || (activePage === 'home' && !isMobile)) && (
          <DashboardView
            currentUser={currentUser}
            onNavigateTab={(tab) => setActivePage(tab)}
            onDataLoaded={handleDashboardDataLoaded}
            onNotify={notify}
          />
        )}

        {activePage === 'population' && effectivePermissions.population && (
          <PopRegistrationView onNotify={notify} />
        )}

        {activePage === 'idcard' && effectivePermissions.idcard && (
          <IDCardView onNotify={notify} />
        )}

        {activePage === 'grouping' && effectivePermissions.grouping && (
          <PopGroupView currentUser={currentUser} onNotify={notify} />
        )}

        {activePage === 'finance' && effectivePermissions.finance && (
          <FinanceView currentUser={currentUser} onNotify={notify} />
        )}

        {activePage === 'report' && effectivePermissions.report && (
          <ReportView currentUser={currentUser} onNotify={notify} />
        )}

        {activePage === 'settings' && (
          <SettingsView
            currentUser={currentUser}
            onUserUpdated={(updated) => setCurrentUser(updated)}
            onPermissionsUpdated={(perms) => setRolePermissions(perms)}
            onBrandingUpdated={setBranding}
            onBackToDashboard={() => setActivePage('main')}
            onNotify={notify}
          />
        )}
      </main>

      {/* Bottom Tab Bar + เมนูทั้งหมด สำหรับมือถือ */}
      <MobileNav
        items={navTabs}
        activePage={activePage}
        onNavigate={(id) => setActivePage(id as AppPage)}
        onLogout={() => setLogoutModalOpen(true)}
      />

      {/* Modal ยืนยันการออกจากระบบ */}
      <ConfirmModal
        open={logoutModalOpen}
        title="Log Keluar Daripada Sistem?"
        message="Sesi anda akan ditamatkan serta-merta. Adakah anda mahu meneruskan?"
        confirmLabel="Ya, Log Keluar"
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutModalOpen(false)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
