<<<<<<< LOCAL (Your changes)
# DMOR CONTROL — Master Control Center

واجهة إدارة ومركز تحكم رئيسي لمنظومة **DMOR LAND** (تطبيق + موقع + رسائل + وسائط + مفاجآت + ذكريات).

الشعار: **The Master Control Center**
الشعير: **One Control. One Connected World.**

## البنية

```
src/
├── core/          # i18n (ar/tr), dom primitives, api/data layer, auth, storage, activity, realtime
├── components/    # layout (sidebar/topbar shell) + ui (cards, stats, tables, modals, toasts)
├── pages/         # 20 صفحة: dashboard, live, messages, notifications, content, media,
│                  # music, video, romantic, surprise, memories, website, appmanager,
│                  # calendar, design, analytics, storage, activitylogs, security, settings
└── main.js        # entry: auth gate + router
supabase/migrations/001_dmor_control_setup.sql
```

## التقنيات

- Vite + JavaScript (ES modules)
- Supabase (Auth + PostgREST + Realtime + Storage)
- لا إطار عمل (framework) — plain DOM

## المتغيرات

انسخ `.env.example` إلى `.env` (مُستثنى من git):

```
VITE_SUPABASE_URL=https://mduojcfwovuzytouyrfp.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_6DPuCjX84JvEb3z9eoaf3g_iytZFlPi
```

لا تضع أي Secret key أو `service_role` في الواجهة.

## التشغيل

```bash
npm install
npm run dev
```

ملاحظة: في بيئات لا تستطيع تشغيل esbuild (مثل بعض الحاويات)، استخدم:
```bash
npm run dev -- --configLoader native
```
(أو أضف `--configLoader native` إلى سكربت dev.)

## بناء

```bash
npm run build
```

## تطبيق الـ migration

انسخ `supabase/migrations/001_dmor_control_setup.sql` إلى **Supabase Dashboard → SQL Editor** وقم بتشغيله مرة واحدة.

يضيف:
- أعمدة `messages` الجديدة (conversation_id, sender, body, is_read, admin_note, archived) لدعم المحادثات المتعددة والردود.
- أعمدة `content_items` (category, type, artist, link, audio_url, video_url, description, publish_at, memory_date, event_date, reminder, is_favorite).
- أعمدة `media_assets` (media_type, size_bytes, folder, description, tags).
- أعمدة `notifications` (status, scheduled_at).
- أعمدة `digital_letters` (type).
- ملف التخزين الخاص `dmor-media` (bucket) مع سياسات RLS (admin only).
- جدول Realtime لـ `messages`.

## الأمن والصلاحيات

- واجهة الدخول: بريد إلكتروني وكلمة مرور (Sign in / Sign up / استعادة كلمة المرور).
- الصلاحيات: `profiles.role = 'admin'` + `is_approved = true`. RLS هو التنفيذ الفعلي؛ واجهة `isAdmin()` مجرد مرشح.
- لا يمكن لأي مستخدم عادي فتح لوحة الإدارة.

## ما تم

- فحص كامل للـ 13 جدولاً وسياسات RLS وStorage (تم التواصل مع Supabase).
- بنية جديدة مقسمة إلى core / components / pages.
- 20 صفحة إدارة.
- نظام محادثات (Message Center) مع الردود المتتابعة وRealtime (عبر الـ migration).
- استوديو الوسائط (رفع/معاينة/تنظيم/أرشفة).
- استوديو الموسيقى والفيديو والرسائل الرقمية والمفاجآت والذكريات.
- مركز الإشعارات (in-app + scheduled) وإدارة device tokens.
- تقويم المناسبات.
- استوديو التصميم (ألوان/خطوط/معاينة هواتف).
- لوحة قيادة بإحصائيات حقيقية من قاعدة البيانات.
- سجل النشاطات.
- مركز الأمان (فحص RLS فعلياً عبر محاولة قراءة جداول محمية).

## ما لم يتم بعد

- تطبيق الـ Edge Function `send-notification` (للإشعارات الفعلية على الأجهزة) — يجب نشره من Supabase.
- إنشاء حسابات مدير (يتم من Supabase Auth → Users).
- تطبيق الـ migration (يحتاج SQL Editor).
- اختبار التفاعل الفعلي مع قاعدة البيانات (يحتاج تسجيل دخول admin).

## ملاحظات

- اللغة: العربية والتركية، مع دعم RTL و LTR.
- الوضع: ليلي/نهاري (يتم الحفظ في localStorage).
- كل العمليات تمر بـ Loading / Success / Error / Empty State.

=======

>>>>>>> REMOTE (Changes from GitHub)
