import io
import zipfile

from .sample import make_docx


def login(c, email, pw):
    r = c.post("/api/auth/login", json={"email": email, "password": pw})
    assert r.status_code == 200, r.text
    return {"Authorization": "Bearer " + r.json()["token"]}


def test_full_journey(client):
    c = client
    # لا بيانات تجريبية: الدخول الوحيد هو المدير المزروع من البيئة
    assert c.post("/api/auth/login", json={"email": "x@x.com", "password": "12345678"}).status_code == 401
    boss = login(c, "boss@kacare.test", "Boss-pass-123")
    assert c.get("/api/me", headers=boss).json()["role"] == "manager"

    # دعوات
    codes = {}
    for role in ("ambassador", "specialist"):
        r = c.post("/api/invites", json={"role": role, "dept": "الموارد البشرية"}, headers=boss)
        codes[role] = r.json()["code"]
    assert c.post("/api/invites", json={"role": "ambassador"}, headers={"Authorization": "x"}).status_code == 401
    for role, name in (("ambassador", "سفير"), ("specialist", "مختص")):
        r = c.post("/api/auth/register", json={"name": name, "email": f"{role}@k.test", "password": "password123", "invite": codes[role]})
        assert r.status_code == 200, r.text
    # الدعوة تُستهلك
    assert c.post("/api/auth/register", json={"name": "ز", "email": "z@k.test", "password": "password123", "invite": codes["ambassador"]}).status_code == 400
    amb, spec = login(c, "ambassador@k.test", "password123"), login(c, "specialist@k.test", "password123")

    # رفع + تحليل
    assert c.get("/api/activity", headers=amb).json() == []
    r = c.post("/api/procedures", files={"file": ("leave.docx", make_docx(), "application/octet-stream")}, headers=amb)
    assert r.status_code == 200, r.text
    vid = r.json()["version_id"]
    v = c.get(f"/api/versions/{vid}", headers=amb).json()
    assert v["status"] == "ready", v
    recs = v["state"]["recs"]
    assert len(recs) >= 4 and v["check"]["no"] > 0
    assert len(c.get("/api/activity", headers=amb).json()) >= 1
    assert c.get("/api/stats", headers=spec).status_code == 200 and c.get("/api/ambassadors", headers=spec).status_code == 200
    assert c.get("/api/stats", headers=amb).status_code == 403
    # الإرسال ممنوع قبل المعالجة
    assert c.post(f"/api/versions/{vid}/submit", json={}, headers=amb).status_code == 409
    # التخطي يحتاج سببًا
    assert c.post(f"/api/versions/{vid}/recs/0/skip", json={"reason": ""}, headers=amb).status_code == 400
    for i, rc in enumerate(recs):
        if rc["kind"] == "note":
            assert c.post(f"/api/versions/{vid}/recs/{i}/skip", json={"reason": "خارج نطاق هذا الإجراء"}, headers=amb).status_code == 200
        else:
            assert c.post(f"/api/versions/{vid}/recs/{i}/accept", headers=amb).status_code == 200
    v = c.get(f"/api/versions/{vid}", headers=amb).json()
    assert v["check"]["no"] == 0 and v["check"]["can_submit"]
    assert all(s["r"].count("A") == 1 for s in v["state"]["steps"])
    # تعديل خلية يدوي ثم تراجع
    assert c.patch(f"/api/versions/{vid}/raci", json={"si": 0, "ri": 0, "val": "X"}, headers=amb).status_code == 400
    # ملفات
    for marked in (0, 1):
        r = c.get(f"/api/versions/{vid}/doc.docx?marked={marked}", headers=amb)
        assert r.status_code == 200
        z = zipfile.ZipFile(io.BytesIO(r.content))
        xml = z.read("word/document.xml").decode()
        assert ("w:ins " in xml) == bool(marked)
        assert any(n.startswith("word/media/") for n in z.namelist())
    r = c.get(f"/api/versions/{vid}/report.pdf", headers=amb)
    assert r.content[:4] == b"%PDF"
    assert c.get(f"/api/versions/{vid}/diagram.svg", headers=amb).text.startswith("<svg")
    r = c.get(f"/api/versions/{vid}/diagram.vsdx", headers=amb)
    assert r.status_code == 200
    with zipfile.ZipFile(io.BytesIO(r.content)) as z:
        assert "visio/pages/page1.xml" in z.namelist() and "<Shape " in z.read("visio/pages/page1.xml").decode()
    # سفير آخر/غير مسجّل لا يرى
    assert c.get(f"/api/versions/{vid}", headers=spec).status_code == 200  # مختص
    # إرسال
    r = c.post(f"/api/versions/{vid}/submit", json={"attach_vsdx": True}, headers=amb)
    assert r.status_code == 200, r.text
    sid = r.json()["submission_id"]
    assert c.post(f"/api/versions/{vid}/recs/0/undo", headers=amb).status_code == 409  # مجمّد
    # وصل للإدارة
    inbox = c.get("/api/inbox", headers=spec).json()
    assert [x["id"] for x in inbox] == [sid]
    assert c.get("/api/inbox", headers=amb).status_code == 403
    assert any("دليل جديد" in n["text"] for n in c.get("/api/notifications", headers=spec).json())
    # إعادة بسبب
    assert c.post(f"/api/submissions/{sid}/decide", json={"action": "return"}, headers=spec).status_code == 400
    assert c.post(f"/api/submissions/{sid}/decide", json={"action": "return", "note": "أضف مؤشرات الأداء"}, headers=spec).status_code == 200
    assert any("أُعيد" in n["text"] for n in c.get("/api/notifications", headers=amb).json())
    # السفير يعدّل ويعيد الإرسال
    assert c.post(f"/api/versions/{vid}/recs/0/undo", headers=amb).status_code == 200
    assert c.post(f"/api/versions/{vid}/recs/0/accept", headers=amb).status_code == 200
    sid = c.post(f"/api/versions/{vid}/submit", json={}, headers=amb).json()["submission_id"]
    # المختص يوصي، لا يعتمد
    assert c.post(f"/api/submissions/{sid}/decide", json={"action": "approve"}, headers=spec).status_code == 403
    assert c.post(f"/api/submissions/{sid}/decide", json={"action": "recommend", "note": "مطابق"}, headers=spec).status_code == 200
    assert [x["id"] for x in c.get("/api/inbox", headers=boss).json()] == [sid]
    assert c.get("/api/library", headers=amb).json() == []
    assert c.post(f"/api/submissions/{sid}/decide", json={"action": "approve"}, headers=boss).status_code == 200
    lib = c.get("/api/library", headers=amb).json()
    assert len(lib) == 1 and lib[0]["status"] == "approved"
    assert c.get(f"/api/versions/{vid}/doc.docx", headers=amb).status_code == 200
    csv = c.get("/api/archive.csv", headers=boss)
    assert "معتمد" in csv.text
    assert c.get("/api/archive", headers=amb).status_code == 403


def test_rejects_bad_upload(client):
    boss = login(client, "boss@kacare.test", "Boss-pass-123")
    r = client.post("/api/procedures", files={"file": ("a.txt", b"hello", "text/plain")}, headers=boss)
    assert r.status_code == 400
    r = client.post("/api/procedures", files={"file": ("a.docx", b"not a zip", "application/octet-stream")}, headers=boss)
    assert r.status_code == 400

