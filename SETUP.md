# AFS Timesheet ts-v2
1. ارفع الملفات (index.html, manifest.json, sw.js, icon-192.png, icon-512.png) إلى GitHub Pages.
2. في Google Cloud → Credentials → نفس Client ID المستخدم في AFS Family: أضف عنوان الموقع الجديد في Authorized JavaScript origins (إن كان عنواناً مختلفاً).
3. السوبر أدمن: سجّل الدخول بحساب Google → الإعدادات → «اختيار مجلد الباك اب». يُنشأ ملف AFS_Timesheet.json في المجلد ويُشارَك تلقائياً مع بريد كل موظف مضاف.
4. أضف الموظفين (الاسم الكامل + الهاتف + Gmail إلزامية). يدخل كل موظف ببريده فقط.
5. المزامنة كل 20 ثانية. وضع «بدون مزامنة» يعمل على جهاز واحد للتجربة.
