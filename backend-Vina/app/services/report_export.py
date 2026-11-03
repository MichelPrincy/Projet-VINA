"""Exports des rapports validés : contenu source exact, sans nouvel appel IA."""
from io import BytesIO
import json
from xml.sax.saxutils import escape


def blocks(job):
    yield "title", job.output["titre"]
    yield "text", f"VINA / ALTIORA — {job.report_state} — Référence {job.id}"
    for section in job.output["sections"]:
        yield "text", section["texte"]
        yield "source", "Sources : " + ", ".join(section["sources"])
    yield "heading", "Limites"
    for text in job.output["limites"]:
        yield "text", text
    yield "heading", "Données sources figées"
    for ref, record in job.context["sources"].items():
        yield "heading", ref
        for key, value in record.items():
            yield "text", f"{key} : {json.dumps(value, ensure_ascii=False)}"


def docx_bytes(job):
    from docx import Document
    from docx.shared import Pt, RGBColor
    doc = Document()
    style = doc.styles["Normal"]
    style.font.name, style.font.size = "Calibri", Pt(11)
    style.font.color.rgb = RGBColor.from_string("16243B")
    for kind, text in blocks(job):
        if kind == "title":
            doc.add_heading(text, 0)
        elif kind == "heading":
            doc.add_heading(text, 2)
        else:
            doc.add_paragraph(text)
    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()


def pdf_bytes(job):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
    styles = getSampleStyleSheet()
    for style in styles.byName.values():
        style.textColor = colors.HexColor("#16243B")
        style.wordWrap = "CJK"  # longues URL/valeurs de source sans débordement
    story = []
    for kind, text in blocks(job):
        style = "Title" if kind == "title" else "Heading2" if kind == "heading" else "BodyText"
        story.extend([Paragraph(escape(text).replace("\n", "<br/>"), styles[style]), Spacer(1, 8)])
    buf = BytesIO()
    SimpleDocTemplate(buf, pagesize=A4, leftMargin=45, rightMargin=45,
                      topMargin=45, bottomMargin=45).build(story)
    return buf.getvalue()
