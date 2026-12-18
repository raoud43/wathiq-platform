"""مزوّد للاختبار دون مفتاح (MOCK_LLM=true)."""
from ..services.analysis import Analysis, Definition, Finding, Step


class MockProvider:
    """للاختبار دون مفتاح (MOCK=1). يعيد تحليلًا ثابتًا."""

    name = "mock"
    model = "mock"

    def analyze(self, filename, text, images, pdf):
        roles = ["مقدم الطلب", "الموارد البشرية", "المدير المباشر", "مدير الإدارة"]
        return Analysis(
            title=f"إجراء من ملف {filename}",
            roles=roles,
            steps=[
                Step(name="تقديم طلب الإجازة", duration="يوم", raci=["R", "I", "C", "I"]),
                Step(name="مراجعة الرصيد", duration="", raci=["I", "R", "I", "A"]),
                Step(name="متابعة الطلب", duration="يومان", raci=["I", "R", "A", "A"]),
                Step(name="اعتماد الطلب", duration="يوم", raci=["I", "C", "R", "A"]),
                Step(name="إشعار الموظف", duration="ساعات", raci=["I", "R", "", "A"]),
            ],
            definitions=[Definition(term="الإجازة", definition="انقطاع مصرّح به عن العمل لمدة محددة.")],
            approval_gateway_step=4,
            findings=[
                Finding(kind="duration", severity="medium", step=2, problem="خطوة «مراجعة الرصيد» بلا مدة زمنية.", suggestion="يوم عمل", why="المدة عنصر أساسي في كل خطوة.", term=""),
                Finding(kind="name", severity="medium", step=3, problem="اسم «متابعة الطلب» غير محدد.", suggestion="التحقق من اكتمال بيانات الطلب", why="اسم الخطوة يجب أن يصف فعلًا محددًا.", term=""),
                Finding(kind="definition", severity="low", step=0, problem="مصطلح «الرصيد» مستخدم دون تعريف.", suggestion="عدد أيام الإجازة المتبقية للموظف.", why="كل مصطلح فني يعرَّف.", term="الرصيد"),
                Finding(kind="note", severity="low", step=0, problem="لا توجد مؤشرات أداء.", suggestion="أضف مؤشر زمن إنجاز الطلب.", why="نموذج الفحص يشترط KPIs.", term=""),
            ],
        )
