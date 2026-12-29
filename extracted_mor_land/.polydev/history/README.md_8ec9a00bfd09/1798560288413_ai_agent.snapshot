# DMOR LAND — Starter V1

واجهة أولية للموقع الرسمي ولوحة DMOR CONTROL، مرتبطة بـ Supabase Auth وقاعدة البيانات الحالية.

## المتطلبات
- Node.js 20.19+ أو 22.12+
- مشروع Supabase الذي أُنشئ مسبقاً

## التشغيل
1. فك ضغط المشروع.
2. افتح مجلد `dmor-land-v1` في محرر الأكواد.
3. انسخ `.env.example` وسمّ النسخة `.env`.
4. ضع Project URL وPublishable key من إعدادات Supabase داخل `.env`.
5. افتح الطرفية ونفّذ:
   ```bash
   npm install
   npm run dev
   ```

## البناء
```bash
npm run build
```
ينتج الموقع داخل مجلد `dist`.

## ملاحظات أمنية
- استخدم Publishable key فقط في الواجهة.
- لا تضع `service_role` أو أي Secret key في ملفات الموقع أو GitHub.
- لوحة الإدارة تعتمد على `profiles.role = 'admin'` وعلى سياسات RLS في قاعدة البيانات.
- هذه نسخة تأسيسية؛ لم تُضف بعد وظائف رفع الوسائط والإشعارات وFCM وإدارة كل أنواع المحتوى.
- يجب اختبار تسجيل الدخول واستعادة كلمة المرور على مشروع Supabase قبل النشر.
