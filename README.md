# وثّق (Wathiq) — المساعد الذكي للإجراءات

منصة لسفراء التميز لرفع أدلة الإجراءات (Word) ليراجعها المراجع الذكي، ثم يرسلها السفير لإدارة التميز لتُراجَع وتُعتمد.

**الرحلة:** دعوة ← تسجيل ← رفع الدليل ← تحليل (Gemini) ← قبول التوصيات أو تخطيها بسبب ← ملف Word محدّث (نظيف) ونسخة بتتبع التغييرات ← تقرير جاهزية PDF ← إرسال لإدارة التميز ← مختص: إعادة أو توصية ← المدير: اعتماد نهائي ← مكتبة الإجراءات والأرشيف.

## البنية
- `backend/` FastAPI + SQLAlchemy (PostgreSQL على Supabase، وSQLite محليًا).
- `frontend/` React + TypeScript + Vite + Tailwind (RTL).
- `Dockerfile` يبني الواجهة ويقدّمها من الخادم نفسه (خدمة واحدة).

## النشر على Render
1. اربط المستودع، واختر **New → Blueprint** (يقرأ `render.yaml`) أو Web Service بنوع Docker.
2. أضف المتغيرات في Environment (لا ترسلها لأحد ولا تضعها في الكود):
   | المتغير | القيمة |
   |---|---|
   | `DATABASE_URL` | رابط Supabase **Session pooler** (Project Settings → Database → Connection string → Session pooler) |
   | `GEMINI_API_KEY` | مفتاح Google AI Studio |
   | `ADMIN_EMAIL` / `ADMIN_PASSWORD` | حساب المدير الأول (يُنشأ تلقائيًا عند أول تشغيل) |
   | `SECRET_KEY` | يُولَّد تلقائيًا في `render.yaml` |
3. بعد النشر: ادخل بحساب المدير ← «الفريق والدعوات» ← أنشئ رموز دعوة للسفراء والمختصين.

الجداول تُنشأ تلقائيًا بالبادئة `wq_` مع تفعيل RLS، فلا يعرض Supabase Data API أي شيء منها.

## التشغيل محليًا
```bash
cd backend && pip install -r requirements-dev.txt
cp ../.env.example .env   # عدّل القيم
uvicorn app.main:app --reload --port 8000
cd ../frontend && npm install && npm run dev   # http://localhost:5173
```
## الاختبارات
`cd backend && pytest` يختبر الرحلة كاملة بقاعدة SQLite ومزوّد ذكاء تجريبي.

## المرحلة الثانية
ملف Visio (.vsdx) مولَّد من القالب، الواجهة الإنجليزية، مزوّد HUMAIN، التكامل مع AD.
