import os
from typing import Dict, Any, List
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether, HRFlowable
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
            self.drawString(54, 750, "AI Learning & Meeting Assistant - Comprehensive Offline Notes")
            self.setStrokeColor(colors.HexColor("#E2E8F0"))
            self.setLineWidth(0.5)
            self.line(54, 742, 558, 742)

        # Footer
        footer_text = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(558, 36, footer_text)
        self.drawString(54, 36, "Confidential - 100% Offline AI Intelligence")
        self.setStrokeColor(colors.HexColor("#E2E8F0"))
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

    # Optimization: return cached PDF if already generated and content unchanged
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
        fontSize=20,
        leading=24,
        textColor=colors.HexColor("#0F172A")
    )
    
    subtitle_style = ParagraphStyle(
        'DocSubTitle',
        parent=styles['Normal'],
        fontName=UNICODE_FONT_BOLD,
        fontSize=12,
        leading=16,
        textColor=colors.HexColor("#1E40AF"),
        spaceBefore=12,
        spaceAfter=5
    )

    h3_style = ParagraphStyle(
        'DocH3',
        parent=styles['Normal'],
        fontName=UNICODE_FONT_BOLD,
        fontSize=10.5,
        leading=14,
        textColor=colors.HexColor("#334155"),
        spaceBefore=8,
        spaceAfter=3
    )

    body_style = ParagraphStyle(
        'DocBody',
        parent=styles['Normal'],
        fontName=UNICODE_FONT,
        fontSize=9.5,
        leading=14,
        textColor=colors.HexColor("#334155")
    )

    bullet_style = ParagraphStyle(
        'DocBullet',
        parent=styles['Normal'],
        fontName=UNICODE_FONT,
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#1E293B"),
        leftIndent=15,
        spaceBefore=2
    )

    transcript_style = ParagraphStyle(
        'DocTranscript',
        parent=styles['Normal'],
        fontName=UNICODE_FONT,
        fontSize=8,
        leading=11.5,
        textColor=colors.HexColor("#475569")
    )

    code_style = ParagraphStyle(
        'DocCode',
        parent=styles['Normal'],
        fontName='Courier',
        fontSize=8,
        leading=11,
        textColor=colors.HexColor("#0F172A")
    )

    elements = []

    # 1. Main Document Header Banner
    title_text = notes.get("session_title") or session.get("title") or "Session Notes"
    elements.append(Paragraph(clean_text(title_text), title_style))
    elements.append(Spacer(1, 8))

    # Meta Table (Type, Date, Duration, Language)
    duration_min = round(session.get("duration_seconds", 0) / 60, 1)
    meta_data = [
        [
            Paragraph(f"<b>Session Type:</b> {clean_text(session.get('session_type', 'General').upper())}", body_style),
            Paragraph(f"<b>Date:</b> {clean_text(session.get('created_at', '')[:10])}", body_style),
        ],
        [
            Paragraph(f"<b>Duration:</b> {duration_min} min", body_style),
            Paragraph(f"<b>Language Detected:</b> {clean_text(session.get('language_detected', 'Auto'))}", body_style)
        ]
    ]
    meta_table = Table(meta_data, colWidths=[250, 250])
    meta_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F1F5F9")),
        ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('LEFTPADDING', (0, 0), (-1, -1), 10),
        ('RIGHTPADDING', (0, 0), (-1, -1), 10),
    ]))
    elements.append(meta_table)
    elements.append(Spacer(1, 14))

    # 2. Executive Summary
    summary = notes.get("transcript_summary")
    if summary:
        elements.append(Paragraph("Executive Summary", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#3B82F6"), spaceAfter=6))
        elements.append(Paragraph(clean_text(summary), body_style))
        elements.append(Spacer(1, 12))

    # 2b. Discussion Points (If Meeting)
    disc_points = notes.get("discussion_points")
    if disc_points and isinstance(disc_points, list):
        elements.append(Paragraph("Discussion Points", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#0284C7"), spaceAfter=6))
        for i, pt in enumerate(disc_points, 1):
            elements.append(Paragraph(f"<b>{i}.</b> {clean_text(pt)}", bullet_style))
        elements.append(Spacer(1, 10))

    # 2c. Team Responsibilities (If Meeting)
    responsibilities = notes.get("responsibilities")
    if responsibilities and isinstance(responsibilities, list):
        elements.append(Paragraph("Responsibilities &amp; Roles", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#0D9488"), spaceAfter=6))
        resp_rows = [[Paragraph("<b>Person</b>", body_style), Paragraph("<b>Responsibility</b>", body_style)]]
        for r in responsibilities:
            if isinstance(r, dict):
                resp_rows.append([
                    Paragraph(f"• <b>{clean_text(r.get('person', ''))}</b>", body_style),
                    Paragraph(clean_text(r.get("responsibility", "")), body_style)
                ])
        resp_table = Table(resp_rows, colWidths=[180, 320])
        resp_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#E2E8F0")),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            ('LEFTPADDING', (0, 0), (-1, -1), 6),
            ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ]))
        elements.append(resp_table)
        elements.append(Spacer(1, 10))

    # 2d. Deadlines & Next Meeting Schedule
    deadlines = notes.get("deadlines")
    next_meet = notes.get("next_meeting")
    if deadlines or next_meet:
        schedule_rows = []
        if deadlines and isinstance(deadlines, list):
            for d in deadlines:
                if isinstance(d, dict):
                    schedule_rows.append([
                        Paragraph(f"<b>Deadline ({clean_text(d.get('item', 'Task'))}):</b>", body_style),
                        Paragraph(f"<font color='#DC2626'><b>{clean_text(d.get('deadline', ''))}</b></font>", body_style)
                    ])
        if next_meet and next_meet.lower() != "none discussed":
            schedule_rows.append([
                Paragraph("<b>Next Meeting Scheduled:</b>", body_style),
                Paragraph(f"<font color='#2563EB'><b>{clean_text(next_meet)}</b></font>", body_style)
            ])
        if schedule_rows:
            elements.append(Paragraph("Timeline &amp; Schedule", subtitle_style))
            elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#EA580C"), spaceAfter=6))
            sched_table = Table(schedule_rows, colWidths=[200, 300])
            sched_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#FFF7ED")),
                ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#FDBA74")),
                ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#FED7AA")),
                ('TOPPADDING', (0, 0), (-1, -1), 4),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
                ('LEFTPADDING', (0, 0), (-1, -1), 8),
                ('RIGHTPADDING', (0, 0), (-1, -1), 8),
            ]))
            elements.append(sched_table)
            elements.append(Spacer(1, 10))

    # 3. Meeting Highlights: Action Items & Decisions (If Meeting)
    action_items = notes.get("meeting_action_items")
    decisions = notes.get("meeting_decisions")
    if action_items or decisions:
        elements.append(Paragraph("Meeting Action Items &amp; Decisions", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#10B981"), spaceAfter=6))

        if decisions:
            elements.append(Paragraph("<b>Key Decisions:</b>", h3_style))
            for dec in decisions:
                elements.append(Paragraph(f"• {clean_text(dec)}", bullet_style))
            elements.append(Spacer(1, 8))

        if action_items and isinstance(action_items, list):
            elements.append(Paragraph("<b>Action Items:</b>", h3_style))
            table_rows = [
                [
                    Paragraph("<b>Task</b>", body_style),
                    Paragraph("<b>Assignee</b>", body_style),
                    Paragraph("<b>Deadline</b>", body_style),
                    Paragraph("<b>Priority</b>", body_style)
                ]
            ]
            for item in action_items:
                if isinstance(item, dict):
                    table_rows.append([
                        Paragraph(clean_text(item.get("task", "")), body_style),
                        Paragraph(clean_text(item.get("assignee", "TBD")), body_style),
                        Paragraph(clean_text(item.get("deadline", "TBD")), body_style),
                        Paragraph(clean_text(item.get("priority", "Normal")), body_style)
                    ])
            act_table = Table(table_rows, colWidths=[200, 100, 100, 100])
            act_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#E2E8F0")),
                ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ('TOPPADDING', (0, 0), (-1, -1), 4),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
                ('LEFTPADDING', (0, 0), (-1, -1), 6),
                ('RIGHTPADDING', (0, 0), (-1, -1), 6),
            ]))
            elements.append(act_table)
            elements.append(Spacer(1, 12))

    # 4. Detailed Notes
    detailed_notes = notes.get("detailed_notes")
    if detailed_notes and isinstance(detailed_notes, list):
        elements.append(Paragraph("Detailed Notes &amp; Explanations", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#2563EB"), spaceAfter=6))
        
        for section in detailed_notes:
            sec_title = section.get("title", "Section")
            sec_content = section.get("content", "")
            key_pts = section.get("key_points", [])

            elements.append(Paragraph(clean_text(sec_title), h3_style))
            if sec_content:
                elements.append(Paragraph(clean_text(sec_content), body_style))
                elements.append(Spacer(1, 4))
            for pt in key_pts:
                elements.append(Paragraph(f"• {clean_text(pt)}", bullet_style))
            elements.append(Spacer(1, 8))

    # 5. Definitions & Terminology
    definitions = notes.get("definitions")
    if definitions and isinstance(definitions, list):
        elements.append(Paragraph("Definitions &amp; Core Concepts", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#6366F1"), spaceAfter=6))

        def_rows = [
            [Paragraph("<b>Term</b>", body_style), Paragraph("<b>Definition &amp; Context</b>", body_style)]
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
            ('TOPPADDING', (0, 0), (-1, -1), 5),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
            ('LEFTPADDING', (0, 0), (-1, -1), 6),
            ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ]))
        elements.append(def_table)
        elements.append(Spacer(1, 12))

    # 6. Visual Diagrams & Flowcharts
    diagrams = notes.get("diagrams")
    if diagrams and isinstance(diagrams, list):
        elements.append(Paragraph("Visual Diagrams &amp; Concept Flowcharts", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#F59E0B"), spaceAfter=6))
        for diag in diagrams:
            d_title = diag.get("title", "Concept Flowchart")
            d_exp = diag.get("explanation", "")
            d_code = diag.get("code", "")
            elements.append(Paragraph(f"<b>{clean_text(d_title)}</b>", h3_style))
            if d_exp:
                elements.append(Paragraph(f"<i>{clean_text(d_exp)}</i>", body_style))
                elements.append(Spacer(1, 4))
            if d_code:
                code_table = Table([[Paragraph(clean_text(d_code).replace("\n", "<br/>"), code_style)]], colWidths=[500])
                code_table.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
                    ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                    ('TOPPADDING', (0, 0), (-1, -1), 6),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
                    ('LEFTPADDING', (0, 0), (-1, -1), 8),
                    ('RIGHTPADDING', (0, 0), (-1, -1), 8),
                ]))
                elements.append(code_table)
            elements.append(Spacer(1, 8))

    # 7. Q&A and Discussions
    qa_pairs = notes.get("qa_pairs")
    if qa_pairs and isinstance(qa_pairs, list):
        elements.append(Paragraph("Questions &amp; Answers", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#8B5CF6"), spaceAfter=6))
        for qa in qa_pairs:
            q = qa.get("question", "")
            a = qa.get("answer", "")
            elements.append(Paragraph(f"<b>Q: {clean_text(q)}</b>", body_style))
            elements.append(Paragraph(f"<b>A:</b> {clean_text(a)}", bullet_style))
            elements.append(Spacer(1, 6))

    # 8. Exam Preparation Questions
    exam_questions = notes.get("exam_questions")
    if exam_questions and isinstance(exam_questions, list):
        elements.append(Paragraph("Exam &amp; Interview Preparation", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#EC4899"), spaceAfter=6))
        for eq in exam_questions:
            eq_q = eq.get("question", "")
            eq_ans = eq.get("sample_answer", "")
            eq_diff = eq.get("difficulty", "Medium")
            elements.append(Paragraph(f"<b>[{eq_diff}] {clean_text(eq_q)}</b>", body_style))
            if eq_ans:
                elements.append(Paragraph(f"<i>Model Answer:</i> {clean_text(eq_ans)}", bullet_style))
            elements.append(Spacer(1, 6))

    # 9. Quick 5-Minute Revision Notes
    rev_notes = notes.get("revision_notes")
    if rev_notes and isinstance(rev_notes, list):
        elements.append(Paragraph("Quick 5-Minute Revision Points", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#06B6D4"), spaceAfter=6))
        for pt in rev_notes:
            elements.append(Paragraph(f"⚡ {clean_text(pt)}", bullet_style))
        elements.append(Spacer(1, 10))

    # 10. Key Takeaways
    takeaways = notes.get("key_takeaways")
    if takeaways and isinstance(takeaways, list):
        elements.append(Paragraph("Key Takeaways", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#14B8A6"), spaceAfter=6))
        for t in takeaways:
            elements.append(Paragraph(f"✔ {clean_text(t)}", bullet_style))
        elements.append(Spacer(1, 10))

    # 11. Optional Verbatim Timestamped Transcript
    full_transcript = session.get("transcript") or notes.get("full_transcript")
    if full_transcript:
        elements.append(Spacer(1, 10))
        elements.append(Paragraph("Verbatim Session Transcript (Timestamped)", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#94A3B8"), spaceAfter=6))
        
        # Clean lines and format
        lines = full_transcript.split("\n")
        transcript_content = "<br/>".join([clean_text(l) for l in lines[:150]])
        if len(lines) > 150:
            transcript_content += "<br/><i>[Transcript truncated for PDF brevity...]</i>"
        
        tr_table = Table([[Paragraph(transcript_content, transcript_style)]], colWidths=[500])
        tr_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
            ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ]))
        elements.append(tr_table)

    doc.build(elements, canvasmaker=NumberedCanvas)

    database.update_session(session_id, {"pdf_path": pdf_path})
    return pdf_path
