import os
from typing import Dict, Any, List
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether, HRFlowable, Image as RLImage
)
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import database

# Register Unicode Font for Hindi, Marathi, and multilingual rendering
UNICODE_FONT = "Helvetica"
UNICODE_FONT_BOLD = "Helvetica-Bold"

NIRMALA_PATH = r"C:\Windows\Fonts\Nirmala.ttc"
if os.path.exists(NIRMALA_PATH):
    try:
        pdfmetrics.registerFont(TTFont("Nirmala", NIRMALA_PATH, subfontIndex=0))
        UNICODE_FONT = "Nirmala"
        UNICODE_FONT_BOLD = "Nirmala"
    except Exception as e:
        print(f"Warning: Failed to register Nirmala font: {e}")

class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super().showPage()
        super().save()

    def draw_page_decorations(self, page_count):
        self.saveState()
        self.setFont(UNICODE_FONT, 8)
        self.setFillColor(colors.HexColor("#64748B"))
        
        # Header line (pages 2+)
        if self._pageNumber > 1:
            self.drawString(54, 750, "AI Learning & Meeting Assistant - Unified Intelligent Content Document")
            self.setStrokeColor(colors.HexColor("#CBD5E1"))
            self.setLineWidth(0.5)
            self.line(54, 742, 558, 742)

        # Footer
        footer_text = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(558, 36, footer_text)
        self.drawString(54, 36, "Unified Content Understanding - 100% Offline Intelligence")
        self.setStrokeColor(colors.HexColor("#CBD5E1"))
        self.setLineWidth(0.5)
        self.line(54, 48, 558, 48)
        self.restoreState()

def clean_text(text: Any) -> str:
    if text is None:
        return ""
    text_str = str(text)
    text_str = text_str.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    return text_str

def generate_session_pdf(session_id: str, force_regenerate: bool = False) -> str:
    session = database.get_session(session_id)
    if not session:
        raise ValueError(f"Session {session_id} not found")

    notes = session.get("notes") or {}
    pdf_dir = os.path.join(os.path.dirname(__file__), "storage", "pdfs")
    os.makedirs(pdf_dir, exist_ok=True)
    pdf_path = os.path.join(pdf_dir, f"{session_id}.pdf")

    # Return cached PDF if already generated and force_regenerate is False
    if not force_regenerate and os.path.exists(pdf_path) and os.path.getsize(pdf_path) > 1024:
        database.update_session(session_id, {"pdf_path": pdf_path})
        return pdf_path

    doc = SimpleDocTemplate(
        pdf_path,
        pagesize=letter,
        leftMargin=54,
        rightMargin=54,
        topMargin=54,
        bottomMargin=54
    )

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName=UNICODE_FONT_BOLD,
        fontSize=18,
        leading=22,
        textColor=colors.HexColor("#0F172A")
    )
    
    subtitle_style = ParagraphStyle(
        'DocSubTitle',
        parent=styles['Normal'],
        fontName=UNICODE_FONT_BOLD,
        fontSize=11.5,
        leading=15,
        textColor=colors.HexColor("#1E40AF"),
        spaceBefore=10,
        spaceAfter=4
    )

    h3_style = ParagraphStyle(
        'DocH3',
        parent=styles['Normal'],
        fontName=UNICODE_FONT_BOLD,
        fontSize=10,
        leading=13.5,
        textColor=colors.HexColor("#1E293B"),
        spaceBefore=7,
        spaceAfter=3
    )

    body_style = ParagraphStyle(
        'DocBody',
        parent=styles['Normal'],
        fontName=UNICODE_FONT,
        fontSize=9,
        leading=13.5,
        textColor=colors.HexColor("#334155")
    )

    bullet_style = ParagraphStyle(
        'DocBullet',
        parent=styles['Normal'],
        fontName=UNICODE_FONT,
        fontSize=8.5,
        leading=12.5,
        textColor=colors.HexColor("#1E293B"),
        leftIndent=12,
        spaceBefore=2
    )

    transcript_style = ParagraphStyle(
        'DocTranscript',
        parent=styles['Normal'],
        fontName=UNICODE_FONT,
        fontSize=8,
        leading=11,
        textColor=colors.HexColor("#475569")
    )

    code_style = ParagraphStyle(
        'DocCode',
        parent=styles['Normal'],
        fontName='Courier',
        fontSize=7.5,
        leading=10.5,
        textColor=colors.HexColor("#0F172A")
    )

    badge_style = ParagraphStyle(
        'DocBadge',
        parent=styles['Normal'],
        fontName=UNICODE_FONT_BOLD,
        fontSize=8,
        leading=10,
        textColor=colors.HexColor("#1E3A8A")
    )

    elements = []

    # 1. Main Document Header Banner
    title_text = notes.get("session_title") or session.get("title") or "Session Notes"
    elements.append(Paragraph(clean_text(title_text), title_style))
    elements.append(Spacer(1, 6))

    # Classification Badge & Meta Table
    classification = notes.get("classification") or {}
    category_name = classification.get("category", session.get("session_type", "General")).replace("_", " ").title()
    category_rationale = classification.get("rationale", "")

    duration_min = round(session.get("duration_seconds", 0) / 60, 1)
    meta_data = [
        [
            Paragraph(f"<b>Content Type:</b> {clean_text(category_name)}", body_style),
            Paragraph(f"<b>Date:</b> {clean_text(session.get('created_at', '')[:10])}", body_style),
        ],
        [
            Paragraph(f"<b>Duration:</b> {duration_min} min", body_style),
            Paragraph(f"<b>Language Detected:</b> {clean_text(session.get('language_detected', 'Auto'))}", body_style)
        ]
    ]
    meta_table = Table(meta_data, colWidths=[250, 250])
    meta_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
        ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
    ]))
    elements.append(meta_table)

    if category_rationale:
        elements.append(Spacer(1, 4))
        elements.append(Paragraph(f"<i>Classification Context: {clean_text(category_rationale)}</i>", transcript_style))
    
    elements.append(Spacer(1, 10))

    # 2. Executive Summary / Overview
    summary = notes.get("transcript_summary")
    if summary:
        elements.append(Paragraph("Executive Overview", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#2563EB"), spaceAfter=5))
        elements.append(Paragraph(clean_text(summary), body_style))
        elements.append(Spacer(1, 10))

    # 2b. Visual Keyframe Evidence (If Screen Recording or Video)
    keyframes = notes.get("visual_keyframes") or session.get("keyframes") or []
    if isinstance(keyframes, list) and keyframes:
        valid_kfs = [kf for kf in keyframes if kf.get("frame_path") and os.path.exists(kf.get("frame_path", ""))][:4]
        if valid_kfs:
            elements.append(Paragraph("Visual Evidence &amp; On-Screen Observations", subtitle_style))
            elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#0891B2"), spaceAfter=5))
            
            kf_rows = []
            for kf in valid_kfs:
                f_path = kf.get("frame_path")
                try:
                    img_flowable = RLImage(f_path, width=140, height=78)
                except Exception:
                    img_flowable = Paragraph("<i>[Thumbnail Preview]</i>", body_style)

                desc_text = f"<b>[{kf.get('timestamp_formatted', '00:00')}] {clean_text(kf.get('scene_type', 'Visual Frame'))}</b><br/>"
                desc_text += f"{clean_text(kf.get('visual_observation', ''))}"
                if kf.get("ocr_text"):
                    desc_text += f"<br/><font color='#475569'><b>On-Screen Text:</b> <i>{clean_text(kf.get('ocr_text')[:120])}...</i></font>"

                kf_rows.append([img_flowable, Paragraph(desc_text, body_style)])

            kf_table = Table(kf_rows, colWidths=[150, 350])
            kf_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
                ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                ('TOPPADDING', (0, 0), (-1, -1), 5),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
                ('LEFTPADDING', (0, 0), (-1, -1), 6),
                ('RIGHTPADDING', (0, 0), (-1, -1), 6),
            ]))
            elements.append(kf_table)
            elements.append(Spacer(1, 10))

    # 3. Meeting Highlights (Decisions, Action Items, Timeline)
    action_items = notes.get("meeting_action_items")
    decisions = notes.get("meeting_decisions")
    responsibilities = notes.get("responsibilities")
    deadlines = notes.get("deadlines")

    if action_items or decisions or responsibilities or deadlines:
        elements.append(Paragraph("Meeting Decisions &amp; Action Plan", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#0D9488"), spaceAfter=5))

        if decisions:
            elements.append(Paragraph("<b>Agreed Decisions:</b>", h3_style))
            for dec in decisions:
                elements.append(Paragraph(f"• {clean_text(dec)}", bullet_style))
            elements.append(Spacer(1, 6))

        if action_items and isinstance(action_items, list):
            elements.append(Paragraph("<b>Action Items:</b>", h3_style))
            act_rows = [[
                Paragraph("<b>Task</b>", body_style),
                Paragraph("<b>Assignee</b>", body_style),
                Paragraph("<b>Deadline</b>", body_style),
                Paragraph("<b>Priority</b>", body_style)
            ]]
            for item in action_items:
                if isinstance(item, dict):
                    act_rows.append([
                        Paragraph(clean_text(item.get("task", "")), body_style),
                        Paragraph(clean_text(item.get("assignee", "Unspecified")), body_style),
                        Paragraph(clean_text(item.get("deadline", "Unspecified")), body_style),
                        Paragraph(clean_text(item.get("priority", "Normal")), body_style)
                    ])
            act_table = Table(act_rows, colWidths=[200, 100, 100, 100])
            act_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#CCFBF1")),
                ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#5EEAD4")),
                ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#99F6E4")),
                ('TOPPADDING', (0, 0), (-1, -1), 4),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
                ('LEFTPADDING', (0, 0), (-1, -1), 6),
                ('RIGHTPADDING', (0, 0), (-1, -1), 6),
            ]))
            elements.append(act_table)
            elements.append(Spacer(1, 8))

        if responsibilities and isinstance(responsibilities, list):
            resp_rows = [[Paragraph("<b>Person</b>", body_style), Paragraph("<b>Role / Responsibility</b>", body_style)]]
            for r in responsibilities:
                if isinstance(r, dict):
                    resp_rows.append([
                        Paragraph(f"• <b>{clean_text(r.get('person', ''))}</b>", body_style),
                        Paragraph(clean_text(r.get("role_or_responsibility") or r.get("responsibility", "")), body_style)
                    ])
            if len(resp_rows) > 1:
                elements.append(Paragraph("<b>Assigned Responsibilities:</b>", h3_style))
                resp_table = Table(resp_rows, colWidths=[160, 340])
                resp_table.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#F1F5F9")),
                    ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                    ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                    ('TOPPADDING', (0, 0), (-1, -1), 3),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
                    ('LEFTPADDING', (0, 0), (-1, -1), 6),
                    ('RIGHTPADDING', (0, 0), (-1, -1), 6),
                ]))
                elements.append(resp_table)
                elements.append(Spacer(1, 8))

    # 4. Detailed Notes & Explanations
    detailed_notes = notes.get("detailed_notes")
    if detailed_notes and isinstance(detailed_notes, list):
        elements.append(Paragraph("Topic-Wise Explanations &amp; Core Content", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#2563EB"), spaceAfter=5))
        
        for section in detailed_notes:
            sec_title = section.get("title", "Section")
            sec_content = section.get("content", "")
            key_pts = section.get("key_points", [])

            elements.append(Paragraph(clean_text(sec_title), h3_style))
            if sec_content:
                elements.append(Paragraph(clean_text(sec_content), body_style))
                elements.append(Spacer(1, 3))
            for pt in key_pts:
                elements.append(Paragraph(f"• {clean_text(pt)}", bullet_style))
            elements.append(Spacer(1, 6))

    # 4b. Comparison Tables (If present)
    comp_tables = notes.get("comparison_tables")
    if comp_tables and isinstance(comp_tables, list):
        for ct in comp_tables:
            title = ct.get("title", "Comparison Table")
            headers = ct.get("headers", [])
            rows = ct.get("rows", [])
            if headers and rows:
                elements.append(Paragraph(clean_text(title), h3_style))
                table_content = [[Paragraph(f"<b>{clean_text(h)}</b>", body_style) for h in headers]]
                for r in rows:
                    table_content.append([Paragraph(clean_text(cell), body_style) for cell in r])
                
                col_w = int(500 / max(len(headers), 1))
                t_comp = Table(table_content, colWidths=[col_w] * len(headers))
                t_comp.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#EFF6FF")),
                    ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#93C5FD")),
                    ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#BFDBFE")),
                    ('TOPPADDING', (0, 0), (-1, -1), 4),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
                    ('LEFTPADDING', (0, 0), (-1, -1), 6),
                    ('RIGHTPADDING', (0, 0), (-1, -1), 6),
                ]))
                elements.append(t_comp)
                elements.append(Spacer(1, 8))

    # 4c. Advantages and Disadvantages
    adv_dis = notes.get("advantages_and_disadvantages")
    if adv_dis and isinstance(adv_dis, list):
        for ad in adv_dis:
            c_name = ad.get("concept", "Concept Analysis")
            advs = ad.get("advantages", [])
            diss = ad.get("disadvantages", [])
            
            elements.append(Paragraph(f"<b>Comparative Tradeoffs: {clean_text(c_name)}</b>", h3_style))
            adv_text = "<br/>".join([f"✔ {clean_text(a)}" for a in advs]) or "None noted"
            dis_text = "<br/>".join([f"✖ {clean_text(d)}" for d in diss]) or "None noted"
            
            ad_rows = [
                [Paragraph("<b>Advantages</b>", body_style), Paragraph("<b>Disadvantages</b>", body_style)],
                [Paragraph(adv_text, body_style), Paragraph(dis_text, body_style)]
            ]
            ad_table = Table(ad_rows, colWidths=[250, 250])
            ad_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (0, 0), colors.HexColor("#DCFCE7")),
                ('BACKGROUND', (1, 0), (1, 0), colors.HexColor("#FEE2E2")),
                ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ('TOPPADDING', (0, 0), (-1, -1), 4),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
                ('LEFTPADDING', (0, 0), (-1, -1), 6),
                ('RIGHTPADDING', (0, 0), (-1, -1), 6),
            ]))
            elements.append(ad_table)
            elements.append(Spacer(1, 8))

    # 5. Definitions & Terminology
    definitions = notes.get("definitions")
    if definitions and isinstance(definitions, list):
        elements.append(Paragraph("Definitions &amp; Core Concepts", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#6366F1"), spaceAfter=5))

        def_rows = [
            [Paragraph("<b>Term</b>", body_style), Paragraph("<b>Formal Definition &amp; Context</b>", body_style)]
        ]
        for d in definitions:
            term = d.get("term", "")
            definition = d.get("definition", "")
            context = d.get("context", "")
            desc = definition
            if context:
                desc += f"<br/><font color='#64748B'><i>Context: {clean_text(context)}</i></font>"
            def_rows.append([
                Paragraph(f"<b>{clean_text(term)}</b>", body_style),
                Paragraph(clean_text(desc), body_style)
            ])
        def_table = Table(def_rows, colWidths=[150, 350])
        def_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#EDE9FE")),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#C4B5FD")),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E0E7FF")),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            ('LEFTPADDING', (0, 0), (-1, -1), 6),
            ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ]))
        elements.append(def_table)
        elements.append(Spacer(1, 10))

    # 6. Visual Diagrams & Concept Flowcharts
    diagrams = notes.get("diagrams")
    if diagrams and isinstance(diagrams, list):
        elements.append(Paragraph("Conceptual Diagrams &amp; Flowcharts (Mermaid)", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#F59E0B"), spaceAfter=5))
        for diag in diagrams:
            d_title = diag.get("title", "Concept Flowchart")
            d_exp = diag.get("explanation", "")
            d_code = diag.get("code", "")
            elements.append(Paragraph(f"<b>{clean_text(d_title)}</b>", h3_style))
            if d_exp:
                elements.append(Paragraph(f"<i>{clean_text(d_exp)}</i>", body_style))
                elements.append(Spacer(1, 3))
            if d_code:
                code_table = Table([[Paragraph(clean_text(d_code).replace("\n", "<br/>"), code_style)]], colWidths=[500])
                code_table.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
                    ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                    ('TOPPADDING', (0, 0), (-1, -1), 5),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
                    ('LEFTPADDING', (0, 0), (-1, -1), 8),
                    ('RIGHTPADDING', (0, 0), (-1, -1), 8),
                ]))
                elements.append(code_table)
            elements.append(Spacer(1, 6))

    # 7. Exam & Interview Preparation Questions (6-7 Mark Answers)
    exam_questions = notes.get("exam_questions")
    if exam_questions and isinstance(exam_questions, list):
        elements.append(Paragraph("Exam &amp; Interview Questions (University 6-7 Mark Standard)", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#EC4899"), spaceAfter=5))
        for eq in exam_questions:
            eq_q = eq.get("question", "")
            eq_ans = eq.get("sample_answer", "")
            eq_diff = eq.get("difficulty") or eq.get("marks", "6-7 Marks")
            elements.append(Paragraph(f"<b>[{eq_diff}] {clean_text(eq_q)}</b>", body_style))
            if eq_ans:
                elements.append(Paragraph(f"<i>Model Answer:</i> {clean_text(eq_ans)}", bullet_style))
            for mp in eq.get("marking_points", []):
                elements.append(Paragraph(f"<font color='#9D174D'>• <b>Marking Point:</b> {clean_text(mp)}</font>", bullet_style))
            elements.append(Spacer(1, 6))

    # 8. Quick 5-Minute Revision Notes
    rev_notes = notes.get("revision_notes")
    if rev_notes and isinstance(rev_notes, list):
        elements.append(Paragraph("Quick 5-Minute Revision Points", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#06B6D4"), spaceAfter=5))
        for pt in rev_notes:
            elements.append(Paragraph(f"⚡ {clean_text(pt)}", bullet_style))
        elements.append(Spacer(1, 8))

    # 9. Key Takeaways
    takeaways = notes.get("key_takeaways")
    if takeaways and isinstance(takeaways, list):
        elements.append(Paragraph("Core Strategic Takeaways", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#14B8A6"), spaceAfter=5))
        for t in takeaways:
            elements.append(Paragraph(f"✔ {clean_text(t)}", bullet_style))
        elements.append(Spacer(1, 8))

    # 10. Timestamped Transcript
    full_transcript = session.get("transcript") or notes.get("full_transcript")
    if full_transcript:
        elements.append(Spacer(1, 8))
        elements.append(Paragraph("Verbatim Session Transcript (Timestamped)", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#94A3B8"), spaceAfter=5))
        
        lines = [l.strip() for l in full_transcript.split("\n") if l.strip()]
        for l in lines[:120]:
            elements.append(Paragraph(clean_text(l), transcript_style))
            elements.append(Spacer(1, 2))
        if len(lines) > 120:
            elements.append(Paragraph("<i>[Transcript truncated for PDF brevity...]</i>", transcript_style))

    doc.build(elements, canvasmaker=NumberedCanvas)

    database.update_session(session_id, {"pdf_path": pdf_path})
    return pdf_path
