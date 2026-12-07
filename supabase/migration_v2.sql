-- ============================================================================
-- migration_v2.sql — รันต่อจาก schema.sql ใน Supabase SQL Editor (รันซ้ำได้)
-- 1) ตาราง app_settings เก็บโลโก้/ชื่อสถานศึกษา (อ่านได้ก่อน Login, แก้ได้เฉพาะ Admin/Central)
-- 2) แก้ช่องโหว่: ผู้ใช้ทั่วไปแก้ role/level/สิทธิ์ของตัวเองได้
-- 3) แก้ช่องโหว่: ผู้ใช้ทั่วไปอ่านแถวผู้ใช้อื่น (รวม password_hash) ได้
-- ============================================================================

-- 1) app_settings ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read app_settings" ON public.app_settings;
CREATE POLICY "Public read app_settings"
  ON public.app_settings FOR SELECT TO anon, authenticated
  USING (key IN ('school_name', 'school_logo'));

DROP POLICY IF EXISTS "Admin write app_settings" ON public.app_settings;
CREATE POLICY "Admin write app_settings"
  ON public.app_settings FOR ALL TO authenticated
  USING (public.is_sm_admin_or_central())
  WITH CHECK (public.is_sm_admin_or_central() AND key IN ('school_name', 'school_logo'));

INSERT INTO public.app_settings (key, value) VALUES
  ('school_name', ''), ('school_logo', '')
ON CONFLICT (key) DO NOTHING;

-- 2) กันการยกระดับสิทธิ์ตัวเอง ---------------------------------------------------
-- ผู้ใช้ที่ไม่ใช่ Admin/Central แก้ได้เฉพาะ name และ email ของตัวเอง
-- (ฟังก์ชัน SECURITY DEFINER เช่น sm_link_legacy_user ไม่ถูกบล็อก เพราะรันด้วย owner)
CREATE OR REPLACE FUNCTION public.sm_guard_users_update()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') AND NOT public.is_sm_admin_or_central() THEN
    IF NEW.username         IS DISTINCT FROM OLD.username
    OR NEW.auth_user_id     IS DISTINCT FROM OLD.auth_user_id
    OR NEW.password_hash    IS DISTINCT FROM OLD.password_hash
    OR NEW.role             IS DISTINCT FROM OLD.role
    OR NEW.level            IS DISTINCT FROM OLD.level
    OR NEW.area_id          IS DISTINCT FROM OLD.area_id
    OR NEW.require_2fa      IS DISTINCT FROM OLD.require_2fa
    OR NEW.menu_permissions IS DISTINCT FROM OLD.menu_permissions THEN
      RAISE EXCEPTION 'Tiada kebenaran untuk mengubah peranan atau hak akses.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_guard_update ON public.users;
CREATE TRIGGER trg_users_guard_update
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.sm_guard_users_update();

-- 3) จำกัดการอ่านตาราง users: เห็นเฉพาะแถวตัวเอง (Admin/Central เห็นทุกแถว)
DROP POLICY IF EXISTS "Allow users read own profile" ON public.users;
CREATE POLICY "Allow users read own profile"
  ON public.users FOR SELECT TO authenticated
  USING (auth.uid() = auth_user_id OR public.is_sm_admin_or_central());
