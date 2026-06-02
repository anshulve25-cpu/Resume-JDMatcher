import io
import os
import uvicorn
import json
import re
from fastapi import FastAPI, Form, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from langchain_core.prompts import PromptTemplate
from langchain_groq import ChatGroq
from pydantic import BaseModel
from PyPDF2 import PdfReader
from dotenv import load_dotenv
from typing import Optional

# Load environment variables
load_dotenv()

# -------------------- FastAPI Setup --------------------
app = FastAPI()

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://resume-jd-matcher.vercel.app",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------- Keys & LLM Setup --------------------
api_key = os.getenv("GROQ_API_KEY")
if not api_key:
    raise RuntimeError("Required GROQ_API_KEY environment variable is missing. Please add GROQ_API_KEY=your_key to server/.env")

llm = ChatGroq(model="llama-3.3-70b-versatile", temperature=0, api_key=api_key)

# -------------------- Prompt Templates --------------------
match_prompt_template = """
You are an expert resume screening bot.
Your task is to analyze a candidate's resume and determine the match percentage with the provided job description.
Provide the match percentage, a simple verdict, and a list of key matching skills or qualifications.

Resume:
{resume_text}

Job Description:
{job_description}

IMPORTANT: Respond ONLY with a valid JSON object. No markdown, no code fences, no extra text.
The JSON must have exactly these keys:
- match_percentage (integer between 0 and 100)
- verdict (string)
- analysis (string)

Example: {{"match_percentage": 75, "verdict": "Good Match", "analysis": "The candidate has relevant skills..."}}
"""

refine_jd_prompt_template = """
You are an expert at creating and refining job descriptions.
Your task is to refine the provided job description to make it more professional, appealing, and effective for attracting candidates.
Consider the following refinement goals: {goals}.

Original Job Description:
{job_description}

IMPORTANT: Respond ONLY with a valid JSON object. No markdown, no code fences, no extra text.
The JSON must have exactly this key:
- refined_jd (string)

Example: {{"refined_jd": "We are looking for..."}}
"""

improve_resume_prompt_template = """
You are an expert career coach and resume writer.
Your task is to analyze a resume against a job description and provide actionable advice to improve the resume.
Highlight the resume's strengths, identify key gaps, and suggest specific improvements tailored to the target job description.
Also, calculate an estimated match percentage (0-100) that reflects how well the resume aligns with the job description.

Resume:
{resume_text}

Job Description:
{job_description}

IMPORTANT: Respond ONLY with a valid JSON object. No markdown, no code fences, no extra text.
The JSON must have exactly these keys:
- strengths (string)
- gaps (string)
- suggestions (string)
- match_percentage (integer between 0 and 100)

Example: {{"strengths": "Strong Python skills...", "gaps": "Missing cloud experience...", "suggestions": "Add AWS certifications...", "match_percentage": 65}}
"""

# -------------------- LLM Chains --------------------
llm_match_chain = PromptTemplate.from_template(match_prompt_template) | llm
llm_refine_chain = PromptTemplate.from_template(refine_jd_prompt_template) | llm
llm_improve_resume_chain = PromptTemplate.from_template(improve_resume_prompt_template) | llm

# -------------------- Pydantic Models --------------------
class MatchResult(BaseModel):
    match_percentage: int
    verdict: str
    analysis: str
    user_email: str
    drive_link: Optional[str] = None

class RefinedJDResult(BaseModel):
    refined_jd: str

class ImproveResumeResult(BaseModel):
    strengths: str
    gaps: str
    suggestions: str
    match_percentage: int

# -------------------- PDF Extraction --------------------
async def extract_text_from_pdf(pdf_bytes: bytes) -> str:
    try:
        pdf_buffer = io.BytesIO(pdf_bytes)
        reader = PdfReader(pdf_buffer)
        text = ""
        for page in reader.pages:
            extracted = page.extract_text()
            if extracted:
                text += extracted
        if not text.strip():
            raise HTTPException(status_code=400, detail="Could not extract text from the PDF. Make sure it is not a scanned image-only PDF.")
        return text
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to read the PDF: {str(e)}")

# -------------------- Helper: Parse LLM JSON --------------------
def parse_llm_json_response(response_text: str) -> dict:
    # Strip markdown code fences if present
    cleaned = re.sub(r"```(?:json)?\s*", "", response_text).strip()
    cleaned = cleaned.rstrip("```").strip()

    # Try direct parse first
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    # Try to find a JSON object inside the text
    match = re.search(r'\{.*\}', cleaned, re.DOTALL)
    if match:
        try:
            return json.loads(match.group())
        except json.JSONDecodeError:
            pass

    raise HTTPException(
        status_code=500,
        detail=f"LLM returned an invalid JSON format. Raw response: {response_text[:300]}"
    )

# -------------------- Health Check --------------------
@app.get("/")
def health():
    return {"message": "FastAPI backend is running ✅"}

# -------------------- Dummy User --------------------
DUMMY_USER = {"email": "testuser@example.com"}

# -------------------- Match Resume --------------------
@app.post("/match", response_model=MatchResult)
async def match_resume(
    job_description: str = Form(...),
    resume: UploadFile = File(None),
    drive_file_id: str = Form(None),
    token: str = Form(None),
):
    if resume and resume.filename:
        file_bytes = await resume.read()
        drive_link = None
    elif drive_file_id and token:
        # Google Drive download via user OAuth token
        try:
            import httpx
            headers = {"Authorization": f"Bearer {token}"}
            async with httpx.AsyncClient() as client:
                resp = await client.get(
                    f"https://www.googleapis.com/drive/v3/files/{drive_file_id}?alt=media",
                    headers=headers,
                    follow_redirects=True,
                )
            if resp.status_code != 200:
                raise HTTPException(status_code=400, detail=f"Failed to download file from Drive: {resp.text[:200]}")
            file_bytes = resp.content
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Drive download failed: {str(e)}")
        drive_link = f"https://drive.google.com/file/d/{drive_file_id}/view"
    else:
        raise HTTPException(status_code=400, detail="Either upload a PDF file or provide a Drive file ID with token.")

    resume_text = await extract_text_from_pdf(file_bytes)
    chain_input = {"resume_text": resume_text, "job_description": job_description}
    llm_response = await llm_match_chain.ainvoke(chain_input)
    response_data = parse_llm_json_response(llm_response.content)

    # Ensure required fields exist
    response_data.setdefault("match_percentage", 0)
    response_data.setdefault("verdict", "No verdict")
    response_data.setdefault("analysis", "No analysis provided.")

    # Coerce types
    try:
        response_data["match_percentage"] = int(response_data["match_percentage"])
    except (ValueError, TypeError):
        response_data["match_percentage"] = 0

    response_data["user_email"] = DUMMY_USER["email"]
    response_data["drive_link"] = drive_link

    return response_data

# -------------------- Refine JD --------------------
@app.post("/refine-jd", response_model=RefinedJDResult)
async def refine_job_description(
    job_description: str = Form(...),
    goals: str = Form(None),
):
    if not goals:
        goals = "Make it more professional, clear, and attractive to qualified candidates."

    chain_input = {"job_description": job_description, "goals": goals}
    llm_response = await llm_refine_chain.ainvoke(chain_input)
    response_data = parse_llm_json_response(llm_response.content)

    response_data.setdefault("refined_jd", "No refined job description returned.")
    return response_data

# -------------------- Improve Resume --------------------
@app.post("/improve-resume", response_model=ImproveResumeResult)
async def improve_resume(
    job_description: str = Form(...),
    resume: UploadFile = File(None),
    drive_file_id: str = Form(None),
    token: str = Form(None),
):
    if resume and resume.filename:
        file_bytes = await resume.read()
    elif drive_file_id and token:
        try:
            import httpx
            headers = {"Authorization": f"Bearer {token}"}
            async with httpx.AsyncClient() as client:
                resp = await client.get(
                    f"https://www.googleapis.com/drive/v3/files/{drive_file_id}?alt=media",
                    headers=headers,
                    follow_redirects=True,
                )
            if resp.status_code != 200:
                raise HTTPException(status_code=400, detail=f"Failed to download file from Drive: {resp.text[:200]}")
            file_bytes = resp.content
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Drive download failed: {str(e)}")
    else:
        raise HTTPException(status_code=400, detail="Either upload a PDF file or provide a Drive file ID with token.")

    resume_text = await extract_text_from_pdf(file_bytes)
    chain_input = {"resume_text": resume_text, "job_description": job_description}
    llm_response = await llm_improve_resume_chain.ainvoke(chain_input)
    response_data = parse_llm_json_response(llm_response.content)

    # Ensure all required fields exist with correct types
    response_data.setdefault("strengths", "No strengths provided.")
    response_data.setdefault("gaps", "No gaps provided.")
    response_data.setdefault("suggestions", "No suggestions provided.")

    try:
        response_data["match_percentage"] = int(response_data.get("match_percentage", 0))
    except (ValueError, TypeError):
        response_data["match_percentage"] = 0

    return response_data

# -------------------- Run Server --------------------
if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    # FIX: module name must match the filename (main.py -> "main:app")
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)