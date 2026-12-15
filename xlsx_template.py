"""A plain register workbook with the cell layout exportXlsx() in src/app.src.js fills in."""
import base64, io, zipfile
from xml.sax.saxutils import escape

NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'


def col(n):
    s = ""
    while n:
        n, m = divmod(n - 1, 26)
        s = chr(65 + m) + s
    return s


def sheet(cells):
    rows = {}
    for (r, c), v in cells.items():
        rows.setdefault(r, {})[c] = v

    def cell(r, c, v):
        ref = f'<c r="{col(c)}{r}"'
        if v is None:
            return ref + "/>"
        if isinstance(v, str) and v.startswith("="):
            return f"{ref}><f>{escape(v[1:])}</f></c>"
        if isinstance(v, str):
            return f'{ref} t="inlineStr"><is><t>{escape(v)}</t></is></c>'
        return f"{ref}><v>{v}</v></c>"

    body = "".join(f'<row r="{r}">' + "".join(cell(r, c, rows[r][c]) for c in sorted(rows[r])) + "</row>" for r in sorted(rows))
    return (f'{HEAD}<worksheet {NS}><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews>'
            f'<cols><col min="2" max="2" width="44" customWidth="1"/><col min="3" max="40" width="15" customWidth="1"/></cols><sheetData>{body}</sheetData></worksheet>')


def make(reg, cfg):
    cls, off, progs = reg["cls"], reg["off"], reg["progs"]
    first, last = progs[0]["r"], progs[-1]["r"]
    a = {(4, 3): "اسم المدرسة", (4, 4): "__SCHOOL__", (5, 8): "الإدارة التعليمية", (5, 9): cfg["department"],
         (7, 3): "رائد النشاط", (7, 4): cfg["coordinator"], (7, 11): "عدد الطلاب", (7, 12): 0, (8, 3): "عدد أولياء الأمور", (8, 4): 0,
         (13, 2): "البرنامج", (off + first - 1, 2): "البرنامج"}
    for k, c in enumerate(cls):
        a[13, 4 + k] = c
        a[off + first - 2, 4 + 4 * k] = c
        for i, t in enumerate(("نُفّذ", "المشاركون", "شراكة مجتمعية", "ملاحظات")):
            a[off + first - 1, 4 + 4 * k + i] = t
    for p in progs:
        a[p["r"], 2] = a[p["r"] + off, 2] = p["n"]
        for k in range(len(cls)):
            a[p["r"], 4 + k] = 0
            for i in range(4):
                a[p["r"] + off, 4 + 4 * k + i] = None
    b = {(1, 2): "الفصل", (1, 3): "البرامج", (1, 4): "المشاركون"}
    for k, c in enumerate(cls):
        x, y = col(4 + k), col(5 + 4 * k)
        b[2 + k, 2] = c
        b[2 + k, 3] = f"=SUM(البرامج!{x}{first}:{x}{last})"
        b[2 + k, 4] = f"=SUM(البرامج!{y}{first + off}:{y}{last + off})"
    ws = "application/vnd.openxmlformats-officedocument.spreadsheetml."
    files = {
        "[Content_Types].xml": f'{HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="{ws}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="{ws}worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="{ws}worksheet+xml"/></Types>',
        "_rels/.rels": f'{HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="{REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>',
        "xl/workbook.xml": f'{HEAD}<workbook {NS} xmlns:r="{REL}"><sheets><sheet name="البرامج" sheetId="1" r:id="rId1"/><sheet name="إحصائيات البرامج" sheetId="2" r:id="rId2"/></sheets><calcPr calcId="0" fullCalcOnLoad="1"/></workbook>',
        "xl/_rels/workbook.xml.rels": f'{HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="{REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="{REL}/worksheet" Target="worksheets/sheet2.xml"/></Relationships>',
        "xl/worksheets/sheet1.xml": sheet(a),
        "xl/worksheets/sheet2.xml": sheet(b),
    }
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for n, x in files.items():
            z.writestr(zipfile.ZipInfo(n), x.encode("utf-8"), zipfile.ZIP_DEFLATED)
    return base64.b64encode(buf.getvalue()).decode()
