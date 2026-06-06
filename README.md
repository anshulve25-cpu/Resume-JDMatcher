# Resume-JDMatcher 🚀

An AI-powered Resume and Job Description Matching platform that helps candidates evaluate resumes against job descriptions using Large Language Models, NLP, and automated resume analysis.

The platform provides resume matching, job description refinement, personalized resume improvement suggestions, and AI-generated insights.

---

# Features ✨

### Resume ↔ Job Description Matching

* Upload Resume PDF
* Paste Job Description
* Generate Match Percentage
* Get AI-Powered Analysis
* Receive Matching Verdict

### Job Description Refinement

* Improve existing JDs
* Make descriptions more professional
* Generate better hiring descriptions

### Resume Improvement Suggestions

* Detect strengths
* Identify skill gaps
* Get personalized suggestions
* Estimate resume-job alignment score

### Additional Features

* PDF Resume Parsing
* Google Drive Resume Support
* Fast API Backend
* JSON-based API Responses
* CORS Enabled for Frontend Integration

---

# Tech Stack 🛠

### Frontend

* React.js
* Vite

### Backend

* FastAPI
* Uvicorn

### AI / LLM

* Groq API
* Llama 3.3 70B
* LangChain

### Libraries

* PyPDF2
* Pydantic
* Python Dotenv
* HTTPX

---

# Project Architecture

```text
Resume-JDMatcher
│
├── frontend/
│
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   └── .env
│
├── README.md
│
└── assets/
```

---

# Installation

Clone Repository

```bash
git clone https://github.com/anshulve25-cpu/Resume-JDMatcher.git
```

Move into project directory

```bash
cd Resume-JDMatcher
```

Create Virtual Environment

```bash
python -m venv venv
```

Activate Environment

Windows:

```bash
venv\Scripts\activate
```

Linux / Mac:

```bash
source venv/bin/activate
```

Install Dependencies

```bash
pip install -r requirements.txt
```

---

# Environment Variables

Create a `.env` file inside backend folder:

```env
GROQ_API_KEY=your_api_key_here
```

---

# Run Backend Server

```bash
python main.py
```

Server starts at:

```text
http://localhost:8000
```

---

# API Endpoints

## Resume Matching

```http
POST /match
```

Inputs:

* Resume PDF Upload
* Job Description
* Optional Google Drive File

Returns:

* Match Percentage
* Verdict
* Analysis

---

## Refine Job Description

```http
POST /refine-jd
```

Returns:

* Improved Job Description

---

## Improve Resume

```http
POST /improve-resume
```

Returns:

* Strengths
* Skill Gaps
* Suggestions
* Match Percentage

---

# How It Works

1. Upload Resume PDF
2. System extracts text
3. LLM analyzes Resume + JD
4. AI generates matching results
5. User receives score and suggestions

---

# Future Improvements

* Authentication System
* Database Integration
* Multi Resume Comparison
* ATS Optimization
* Better Resume Parsing
* Dashboard Analytics

---

# Contributors

**Anshul Verma**

---

# License

This project is intended for educational, research, and development purposes.

⭐ If you like this project, consider giving it a star.
