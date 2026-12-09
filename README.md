# AFS Timesheet v4.2 - خادم Apps Script (v5)

البيانات محفوظة في ملف واحد على Google Drive الخاص بالمطوّر. التطبيق يتصل بخادم Apps Script يعمل بحساب المطوّر،
فلا يحتاج الموظفون إلى مشاركة الملف ولا إلى API Key. الخادم يتحقق من هوية كل مستخدم وصلاحياته قبل أي حفظ.

## 1) نشر الخادم (مرة واحدة - من حساب ali.fadhil.alsarraf@gmail.com)
1. افتح https://script.google.com > New project. سمّه: AFS Timesheet API
2. احذف محتوى Code.gs والصق محتوى الملف Code.gs المرفق. احفظ.
3. من القائمة أعلى المحرر اختر الدالة setup > Run.
   - ستظهر نافذة صلاحيات > Review permissions > اختر حسابك
   - إذا ظهرت "Google hasn't verified this app": Advanced > Go to AFS Timesheet API (unsafe) > Allow
     (هذا طبيعي لأنه سكربتك الشخصي)
   - في Execution log يظهر: "تم إنشاء ملف البيانات"
4. Deploy > New deployment > رمز الترس > Web app
   - Execute as: **Me**
   - Who has access: **Anyone**   (ضروري؛ التحقق من الهوية يتم داخل الكود)
   - Deploy > انسخ **Web app URL** (ينتهي بـ /exec)

## 2) ربط التطبيق
- الأسهل: ضع الرابط في الثابت SCRIPT_URL_DEFAULT داخل index.html ثم ارفع الملفات، فيعمل لكل الموظفين مباشرة.
- أو: سجّل الدخول في التطبيق > «إدخال رابط الخادم» > الصق الرابط (يُحفظ على هذا الجهاز فقط).

## 3) الموظفون
- المطوّر: الإعدادات > الأشخاص > إضافة (بريد Gmail والبيانات).
- ما دام تطبيق OAuth في وضع Testing: أضف بريد كل موظف في Google Auth Platform > Audience > Test users.
- الموظف يفتح التطبيق ويسجّل الدخول بـ Gmail فقط.

## تحديث كود الخادم لاحقاً (مع الحفاظ على الرابط نفسه)
Deploy > Manage deployments > ✏️ > Version: New version > Deploy.
(إنشاء New deployment يُنتج رابطاً جديداً.)

## ملاحظات
- لا تحذف ملف AFS_Timesheet_Data.json من Drive ولا تشاركه.
- الخادم يرفض أي تعديل خارج الصلاحية (مثلاً موظف يعتمد شهره، أو يعدّل شهراً مُرسَلاً).
- التحقق من كفاية الرصيد عند الموافقة على الإجازة يتم في التطبيق وليس في الخادم.
- قواعد الحساب كما في v3 (الساعات الإضافية من الأشهر المعتمدة فقط، 8 ساعات = يوم تعويضي).

## v4.2
- الخادم v5: يجب تحديث كود Code.gs ثم Deploy > Manage deployments > ✏️ > New version (الرابط لا يتغير).
- عند كل إصدار جديد للتطبيق: غيّر APP_VERSION في index.html و version.json بالقيمة نفسها، فيظهر للمستخدمين شريط «تحديث الآن».
- الملفات المرفوعة إلى GitHub: index.html, manifest.json, sw.js, version.json, icon.svg, icon-192.png, icon-512.png, apple-touch-icon.png
