import os
import json
import time
from typing import Dict, Any, Optional
from dotenv import load_dotenv
from google import genai
from google.genai import types
import database

load_dotenv()

def get_gemini_client() -> Optional[genai.Client]:
    settings = database.get_all_settings()
    api_key = settings.get("GEMINI_API_KEY") or os.getenv("GEMINI_API_KEY")
    if not api_key:
        return None
    return genai.Client(api_key=api_key)

def get_model_name() -> str:
    settings = database.get_all_settings()
    return settings.get("GEMINI_MODEL") or os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

ANALYSIS_SYSTEM_PROMPT = """
You are an expert AI Learning & Meeting Assistant specializing in comprehensive lecture comprehension, meeting intelligence, and technical education.
Your task is to analyze the audio recording of a lecture, meeting, seminar, or workshop.

KEY INSTRUCTIONS:
1. MULTILINGUAL UNDERSTANDING:
   - Accurately understand English, Hindi, Marathi, Hinglish, and mixed code-switching conversations.
   - Do NOT force everything into dry formal language if the conversation is in natural Hinglish or colloquial Hindi/English.
   - Retain exact technical terms, acronyms, and formulas without mistranslating them.

2. COMPREHENSIVE INFORMATION PRESERVATION:
   - NEVER drop essential explanations, proofs, formulas, definitions, examples, decisions, deadlines, or dates.
   - Remove meaningless filler words ("um", "uh", "you know", repetitive stuttering) while preserving the complete semantic meaning.

3. STRUCTURED SESSION INTELLIGENCE:
   - Identify whether the session is a LECTURE, MEETING, SEMINAR, or WORKSHOP.
   - For Lectures: Prioritize topic breakdown, deep explanations, definitions, examples, questions & answers, exam preparation questions, 5-minute revision notes, and visual concept diagrams.
   - For Meetings: Prioritize agenda topics, key decisions made, action items (with owner and deadlines), open questions, and next steps.
   - For Seminars/Workshops: Prioritize key insights, speaker highlights, practical takeaways, and workflows.

4. DIAGRAMS & FLOWCHARTS:
   - Always generate 1 to 3 relevant, technically accurate diagrams illustrating key concepts discussed (e.g. system architecture, decision tree, lifecycle, condition matrix, sequence flow).
   - Use valid Mermaid.js syntax (e.g., `flowchart TD`, `graph TD`, `sequenceDiagram`) OR clean standalone SVG.
   - Make diagrams realistic and aligned with the actual discussion.

5. OUTPUT FORMAT:
You MUST return ONLY valid JSON matching this exact structure:
{
  "session_title": "string (Concise, informative title)",
  "session_type": "lecture" | "meeting" | "seminar" | "workshop",
  "detected_language": "string (e.g. 'Hinglish (Hindi + English)', 'English', 'Marathi')",
  "language_notes": "string (Brief note on linguistic dynamics)",
  "transcript_summary": "string (Executive summary in 2-3 paragraphs)",
  "detailed_notes": [
    {
      "title": "string (Topic/Section Title)",
      "content": "string (Detailed explanation in clean markdown)",
      "key_points": ["string (Important bullet 1)", "string (Important bullet 2)"]
    }
  ],
  "definitions": [
    {
      "term": "string",
      "definition": "string",
      "context": "string"
    }
  ],
  "examples": [
    {
      "concept": "string",
      "example": "string"
    }
  ],
  "diagrams": [
    {
      "title": "string (Diagram Title)",
      "type": "mermaid",
      "code": "string (Valid Mermaid syntax like flowchart TD ...)",
      "explanation": "string (Why this diagram represents the concept)"
    }
  ],
  "qa_pairs": [
    {
      "question": "string",
      "answer": "string"
    }
  ],
  "exam_questions": [
    {
      "question": "string",
      "sample_answer": "string",
      "difficulty": "Easy" | "Medium" | "Hard"
    }
  ],
  "revision_notes": [
    "string (Quick revision bullet 1)",
    "string (Quick revision bullet 2)"
  ],
  "key_takeaways": [
    "string (Final core takeaway 1)",
    "string (Final core takeaway 2)"
  ],
  "meeting_action_items": [
    {
      "task": "string",
      "assignee": "string",
      "deadline": "string",
      "priority": "High" | "Medium" | "Low"
    }
  ],
  "meeting_decisions": [
    "string (Decision 1)",
    "string (Decision 2)"
  ],
  "full_transcript": "string (Complete transcribed speech with speaker flow)"
}
"""

def process_audio_session(session_id: str, audio_path: str, mime_type: str = "audio/webm") -> Dict[str, Any]:
    client = get_gemini_client()
    if not client:
        raise ValueError("Google Gemini API Key is missing. Please configure it in Settings or backend/.env.")
    
    model_name = get_model_name()
    database.update_session(session_id, {
        "status": "processing",
        "progress": 15,
        "progress_message": "Uploading audio to AI engine..."
    })
    
    if not os.path.exists(audio_path):
        raise FileNotFoundError(f"Audio file not found at {audio_path}")

    # Upload to Gemini File API
    uploaded_file = client.files.upload(
        file=audio_path,
        config=types.UploadFileConfig(mime_type=mime_type)
    )

    # Wait if processing is needed
    database.update_session(session_id, {
        "progress": 40,
        "progress_message": "AI is transcribing and understanding multilingual speech (English/Hindi/Marathi)..."
    })

    # Poll file status if active
    file_info = client.files.get(name=uploaded_file.name)
    while getattr(file_info, "state", None) and file_info.state.name == "PROCESSING":
        time.sleep(2)
        file_info = client.files.get(name=uploaded_file.name)

    database.update_session(session_id, {
        "progress": 65,
        "progress_message": "Generating structured notes, definitions, Q&A and visual diagrams..."
    })

    response = client.models.generate_content(
        model=model_name,
        contents=[
            uploaded_file,
            ANALYSIS_SYSTEM_PROMPT,
            "Listen to this complete recording. Provide the full structured analysis in valid JSON as specified."
        ],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.2
        )
    )

    database.update_session(session_id, {
        "progress": 90,
        "progress_message": "Finalizing notes structure and diagram formatting..."
    })

    raw_text = response.text.strip()
    if raw_text.startswith("```json"):
        raw_text = raw_text[7:]
    if raw_text.startswith("```"):
        raw_text = raw_text[3:]
    if raw_text.endswith("```"):
        raw_text = raw_text[:-3]
    raw_text = raw_text.strip()

    parsed_data = json.loads(raw_text)

    # Clean up file on Gemini to avoid storage leak
    try:
        client.files.delete(name=uploaded_file.name)
    except Exception:
        pass

    # Save to database
    updates = {
        "status": "completed",
        "progress": 100,
        "progress_message": "Processing complete! Notes ready for preview.",
        "title": parsed_data.get("session_title", "Untitled Session"),
        "session_type": parsed_data.get("session_type", "general"),
        "language_detected": parsed_data.get("detected_language", "Auto"),
        "transcript": parsed_data.get("full_transcript", ""),
        "notes": parsed_data
    }
    database.update_session(session_id, updates)
    return parsed_data

def translate_session_notes(session_id: str, target_language: str) -> Dict[str, Any]:
    client = get_gemini_client()
    if not client:
        raise ValueError("Google Gemini API Key is missing.")

    session = database.get_session(session_id)
    if not session or not session.get("notes"):
        raise ValueError("No notes available for this session.")

    model_name = get_model_name()
    current_notes = session["notes"]

    prompt = f"""
You are an expert bilingual technical editor.
Re-express the following session notes into the requested target language: '{target_language}'.
Maintain all technical terms, names, code, formulas, and structural integrity.
If target is 'Hinglish', use natural conversational Hindi in Latin script combined with English technical terms (e.g. 'Is lecture mein hum seekhenge...').
If target is 'Hindi', use simple, conversational everyday Hindi (सरल एवं व्यावहारिक बोलचाल की हिंदी) while keeping technical terms in standard English. Avoid overly pure or difficult Sanskrit words.
If target is 'Marathi', use authentic Marathi language (अस्सल मराठी भाषा, उदा. आहे, नाही, सांगितले, समजून घेऊया, महत्त्वाचे मुद्दे). Strictly do NOT use Hindi words or verbs.
If target is 'English', use clear, professional English.

Existing Notes JSON:
{json.dumps(current_notes, ensure_ascii=False)}

Respond ONLY with the complete updated JSON with identical keys and structure.
"""

    response = client.models.generate_content(
        model=model_name,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.2
        )
    )

    raw_text = response.text.strip()
    if raw_text.startswith("```json"):
        raw_text = raw_text[7:]
    if raw_text.startswith("```"):
        raw_text = raw_text[3:]
    if raw_text.endswith("```"):
        raw_text = raw_text[:-3]
    raw_text = raw_text.strip()

    translated_notes = json.loads(raw_text)
    database.update_session(session_id, {
        "notes": translated_notes,
        "output_language": target_language
    })
    return translated_notes
