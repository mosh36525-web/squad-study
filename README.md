# Squad Study — منصة المذاكرة الجماعية

منصة عربية RTL مبنية باستخدام Next.js App Router وTypeScript وTailwind CSS وSupabase.

## المتطلبات
- Node.js 20.9 أو أحدث
- حساب Supabase ومشروع جديد
- (اختياري) مفتاح OpenAI لتفعيل مساعد الذكاء الاصطناعي

## التشغيل محلياً
1. فك ضغط المشروع ثم شغّل `npm install`.
2. انسخ `.env.example` إلى `.env.local`.
3. أضف `NEXT_PUBLIC_SUPABASE_URL` و`NEXT_PUBLIC_SUPABASE_ANON_KEY` من إعدادات مشروع Supabase.
4. افتح Supabase → SQL Editor وشغّل كامل محتوى `supabase/schema.sql`.
5. في Supabase → Authentication → URL Configuration اضبط Site URL إلى عنوانك المحلي `http://localhost:3000`، وأضف روابط الإنتاج بعد النشر.
6. شغّل `npm run dev` ثم افتح `http://localhost:3000`.

## النشر على Vercel
1. ارفع محتويات مجلد المشروع إلى مستودع GitHub.
2. في Vercel اختر Add New → Project ثم استورد المستودع.
3. اترك إعدادات البناء الافتراضية لـ Next.js.
4. أضف Environment Variables التالية في Vercel لكل البيئات المطلوبة:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (أو publishable key)
   - `OPENAI_API_KEY` (اختياري، لتفعيل المساعد)
   - `OPENAI_MODEL` (اختياري، الافتراضي gpt-4o-mini)
5. Deploy.
6. أضف نطاق Vercel إلى Supabase → Authentication → URL Configuration في Site URL وRedirect URLs، مثال: `https://your-project.vercel.app/**`.

## الوظائف
- لوحة تحكم عربية متجاوبة بتصميم داكن Navy/Gold/Teal.
- التسجيل وتسجيل الدخول بالبريد وكلمة المرور عبر Supabase Auth.
- جلسة Pomodoro ومؤقت Stopwatch وحفظ الجلسات.
- مخطط مهام: إضافة، إكمال، حذف، ومواعيد تسليم.
- مجموعات دراسية: استعراض، إنشاء، وانضمام، وغرف نقاش فورية عبر Supabase Realtime.
- لوحة ترتيب من ملفات المستخدمين ونقاط XP.
- تحديث الملف الشخصي وتسجيل الخروج.
- مساعد دراسي عبر Route خادمي؛ لا يكشف مفتاح OpenAI للمتصفح.
- سياسات RLS للجداول الأساسية.

## ملاحظات مهمة قبل الإطلاق
- لا تضع `service_role` أو أي مفتاح سري في متغير يبدأ بـ `NEXT_PUBLIC_`.
- فعّل تأكيد البريد في Supabase حسب رغبتك، واختبر تدفق التسجيل وإعادة تعيين كلمة المرور قبل فتح المنصة للطلاب.
- عدّل نصوص وسياسة الخصوصية وشروط الاستخدام بما يناسب مشروعك.
- XP حالياً يضاف عند حفظ جلسة مذاكرة من الواجهة. في منتج تجاري عام، انقل احتساب النقاط والتحقق من مدة الجلسة إلى دالة قاعدة بيانات/Edge Function موثوقة لمنع التلاعب من العميل.
- المجموعات حالياً توفر إنشاء وانضمام أساسيين؛ الدردشة الفورية، الإشعارات، ومشاركة الملفات تحتاج مزود تخزين/Realtime وتطويراً إضافياً.
- البيانات التجريبية تظهر عند عدم تسجيل الدخول أو عدم إعداد Supabase. البيانات الفعلية لا تُحفظ إلا بعد إعداد مشروع Supabase وتشغيل المخطط.
