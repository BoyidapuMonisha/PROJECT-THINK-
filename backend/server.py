from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Form
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import PyPDF2
import io
import asyncio

# Configure logging early
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Optional import for Emergent AI integration
try:
    from emergentintegrations.llm.chat import LlmChat, UserMessage  # type: ignore
    EMERGENT_AVAILABLE = True
except ImportError:
    EMERGENT_AVAILABLE = False
    LlmChat = None
    UserMessage = None

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection (lazy loaded)
mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
db_name = os.environ.get('DB_NAME', 'books')

# Initialize client with server selection timeout
try:
    client = AsyncIOMotorClient(mongo_url, serverSelectionTimeoutMS=5000)
    db = client[db_name]
    MONGODB_AVAILABLE = True
except Exception as e:
    logger.warning(f"MongoDB connection warning (non-blocking): {e}")
    client = None
    db = None
    MONGODB_AVAILABLE = False

# In-memory fallback storage for when MongoDB is not available
class InMemoryStorage:
    def __init__(self):
        self.users = {}
        self.assignments = {}
        self.submissions = {}

in_memory = InMemoryStorage()

# If MongoDB isn't available, provide async in-memory collection shims
if not MONGODB_AVAILABLE:
    from types import SimpleNamespace

    class InMemoryCollection:
        def __init__(self, storage: dict):
            self.storage = storage

        async def find_one(self, query, projection=None):
            if not query:
                return None
            if "email" in query:
                return self.storage.get(query["email"])
            if "id" in query:
                for v in self.storage.values():
                    if v.get("id") == query["id"]:
                        return v
            return None

        async def insert_one(self, doc: dict):
            # prefer email as key for users, otherwise id
            key = doc.get("email") or doc.get("id")
            if not key:
                # fallback to generated id
                key = str(uuid.uuid4())
                doc.setdefault("id", key)
            self.storage[key] = doc

        def find(self, query=None, projection=None):
            query = query or {}
            results = []
            for v in self.storage.values():
                match = True
                for k, val in query.items():
                    if isinstance(val, dict):
                        # support $ne and $in
                        if "$ne" in val:
                            if v.get(k) == val["$ne"]:
                                match = False
                                break
                        if "$in" in val:
                            if v.get(k) not in val["$in"]:
                                match = False
                                break
                    else:
                        if v.get(k) != val:
                            match = False
                            break
                if match:
                    results.append(v)

            class Cursor:
                def __init__(self, items):
                    self._items = items

                async def to_list(self, n: int):
                    return self._items[:n]

            return Cursor(results)

        async def update_one(self, filter_q: dict, update: dict):
            item = None
            if "id" in filter_q:
                for v in self.storage.values():
                    if v.get("id") == filter_q["id"]:
                        item = v
                        break
            if item and "$set" in update:
                item.update(update["$set"])

        async def count_documents(self, query: dict):
            items = await self.find(query).to_list(1000)
            return len(items)

    db = SimpleNamespace(
        users=InMemoryCollection(in_memory.users),
        assignments=InMemoryCollection(in_memory.assignments),
        submissions=InMemoryCollection(in_memory.submissions),
    )

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET', 'default-secret-key')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# Upload directory
UPLOAD_DIR = ROOT_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

# ============== MODELS ==============

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str = Field(..., pattern="^(student|instructor)$")

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: str
    name: str
    role: str
    created_at: str

class TokenResponse(BaseModel):
    token: str
    user: UserResponse

class AssignmentCreate(BaseModel):
    title: str
    description: str
    due_date: Optional[str] = None

class AssignmentResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    title: str
    description: str
    instructor_id: str
    instructor_name: Optional[str] = None
    due_date: Optional[str] = None
    created_at: str

class SubmissionCreate(BaseModel):
    assignment_id: str
    content: str

class SubmissionResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    assignment_id: str
    assignment_title: Optional[str] = None
    student_id: str
    student_name: Optional[str] = None
    content: str
    file_name: Optional[str] = None
    status: str
    plagiarism_score: Optional[float] = None
    feedback: Optional[str] = None
    score: Optional[int] = None
    created_at: str
    evaluated_at: Optional[str] = None

class EvaluationResponse(BaseModel):
    submission_id: str
    plagiarism_risk: str
    feedback_summary: str
    score: int

# ============== AUTH HELPERS ==============

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

# ============== DATABASE HELPERS ==============

async def db_find_user(email: str = None, user_id: str = None):
    """Find user by email or id from either MongoDB or in-memory storage"""
    global MONGODB_AVAILABLE, db, client
    if MONGODB_AVAILABLE:
        try:
            if email:
                return await db.users.find_one({"email": email})
            elif user_id:
                return await db.users.find_one({"id": user_id}, {"_id": 0})
        except Exception as e:
            logger.warning(f"MongoDB operation failed, falling back to in-memory: {e}")
            # mark unavailable and fall through to in-memory
            MONGODB_AVAILABLE = False
            client = None
            db = None
    # in-memory fallback
    if email:
        return in_memory.users.get(email)
    elif user_id:
        for u in in_memory.users.values():
            if u["id"] == user_id:
                return u
    return None

async def db_insert_user(user_doc: dict):
    """Insert user document into either MongoDB or in-memory storage"""
    global MONGODB_AVAILABLE, db, client
    if MONGODB_AVAILABLE:
        try:
            await db.users.insert_one(user_doc)
            return
        except Exception as e:
            logger.warning(f"MongoDB insert failed, falling back to in-memory: {e}")
            MONGODB_AVAILABLE = False
            client = None
            db = None
    in_memory.users[user_doc["email"]] = user_doc

async def db_find_assignment(assignment_id: str):
    """Find assignment by id"""
    global MONGODB_AVAILABLE, db, client
    if MONGODB_AVAILABLE:
        try:
            return await db.assignments.find_one({"id": assignment_id}, {"_id": 0})
        except Exception as e:
            logger.warning(f"MongoDB operation failed, falling back to in-memory: {e}")
            MONGODB_AVAILABLE = False
            client = None
            db = None
    return in_memory.assignments.get(assignment_id)

async def db_insert_assignment(assignment_doc: dict):
    """Insert assignment document"""
    global MONGODB_AVAILABLE, db, client
    if MONGODB_AVAILABLE:
        try:
            await db.assignments.insert_one(assignment_doc)
            return
        except Exception as e:
            logger.warning(f"MongoDB insert failed, falling back to in-memory: {e}")
            MONGODB_AVAILABLE = False
            client = None
            db = None
    in_memory.assignments[assignment_doc["id"]] = assignment_doc

async def db_find_submission(submission_id: str):
    """Find submission by id"""
    global MONGODB_AVAILABLE, db, client
    if MONGODB_AVAILABLE:
        try:
            return await db.submissions.find_one({"id": submission_id}, {"_id": 0})
        except Exception as e:
            logger.warning(f"MongoDB operation failed, falling back to in-memory: {e}")
            MONGODB_AVAILABLE = False
            client = None
            db = None
    return in_memory.submissions.get(submission_id)

async def db_insert_submission(submission_doc: dict):
    """Insert submission document"""
    global MONGODB_AVAILABLE, db, client
    if MONGODB_AVAILABLE:
        try:
            await db.submissions.insert_one(submission_doc)
            return
        except Exception as e:
            logger.warning(f"MongoDB insert failed, falling back to in-memory: {e}")
            MONGODB_AVAILABLE = False
            client = None
            db = None
    in_memory.submissions[submission_doc["id"]] = submission_doc

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db_find_user(user_id=payload["user_id"])
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ============== AUTH ROUTES ==============

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Check if user exists
    existing = await db_find_user(email=user_data.email)
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user = {
        "id": str(uuid.uuid4()),
        "email": user_data.email,
        "password_hash": hash_password(user_data.password),
        "name": user_data.name,
        "role": user_data.role,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    # Store user
    await db_insert_user(user)
    
    token = create_token(user["id"], user["role"])
    user_response = UserResponse(
        id=user["id"],
        email=user["email"],
        name=user["name"],
        role=user["role"],
        created_at=user["created_at"]
    )
    return TokenResponse(token=token, user=user_response)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    # Find user
    user = await db_find_user(email=credentials.email)
    
    if not user or not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(user["id"], user["role"])
    user_response = UserResponse(
        id=user["id"],
        email=user["email"],
        name=user["name"],
        role=user["role"],
        created_at=user["created_at"]
    )
    return TokenResponse(token=token, user=user_response)

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=current_user["id"],
        email=current_user["email"],
        name=current_user["name"],
        role=current_user["role"],
        created_at=current_user["created_at"]
    )

# ============== ASSIGNMENT ROUTES ==============

@api_router.post("/assignments", response_model=AssignmentResponse)
async def create_assignment(assignment: AssignmentCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "instructor":
        raise HTTPException(status_code=403, detail="Only instructors can create assignments")
    
    assignment_doc = {
        "id": str(uuid.uuid4()),
        "title": assignment.title,
        "description": assignment.description,
        "instructor_id": current_user["id"],
        "due_date": assignment.due_date,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.assignments.insert_one(assignment_doc)
    
    return AssignmentResponse(
        id=assignment_doc["id"],
        title=assignment_doc["title"],
        description=assignment_doc["description"],
        instructor_id=assignment_doc["instructor_id"],
        instructor_name=current_user["name"],
        due_date=assignment_doc["due_date"],
        created_at=assignment_doc["created_at"]
    )

@api_router.get("/assignments", response_model=List[AssignmentResponse])
async def get_assignments(current_user: dict = Depends(get_current_user)):
    assignments = await db.assignments.find({}, {"_id": 0}).to_list(1000)
    
    # Enrich with instructor names
    result = []
    for a in assignments:
        instructor = await db.users.find_one({"id": a["instructor_id"]}, {"_id": 0})
        result.append(AssignmentResponse(
            id=a["id"],
            title=a["title"],
            description=a["description"],
            instructor_id=a["instructor_id"],
            instructor_name=instructor["name"] if instructor else "Unknown",
            due_date=a.get("due_date"),
            created_at=a["created_at"]
        ))
    return result

@api_router.get("/assignments/{assignment_id}", response_model=AssignmentResponse)
async def get_assignment(assignment_id: str, current_user: dict = Depends(get_current_user)):
    assignment = await db.assignments.find_one({"id": assignment_id}, {"_id": 0})
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    
    instructor = await db.users.find_one({"id": assignment["instructor_id"]}, {"_id": 0})
    return AssignmentResponse(
        id=assignment["id"],
        title=assignment["title"],
        description=assignment["description"],
        instructor_id=assignment["instructor_id"],
        instructor_name=instructor["name"] if instructor else "Unknown",
        due_date=assignment.get("due_date"),
        created_at=assignment["created_at"]
    )

# ============== SUBMISSION ROUTES ==============

@api_router.post("/submissions", response_model=SubmissionResponse)
async def create_submission(
    assignment_id: str = Form(...),
    content: str = Form(""),
    file: Optional[UploadFile] = File(None),
    current_user: dict = Depends(get_current_user)
):
    if current_user["role"] != "student":
        raise HTTPException(status_code=403, detail="Only students can submit assignments")
    
    assignment = await db.assignments.find_one({"id": assignment_id}, {"_id": 0})
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    
    file_name = None
    file_content = content
    
    # Handle PDF upload
    if file and file.filename:
        if not file.filename.lower().endswith('.pdf'):
            raise HTTPException(status_code=400, detail="Only PDF files are allowed")
        
        file_bytes = await file.read()
        file_name = f"{uuid.uuid4()}_{file.filename}"
        file_path = UPLOAD_DIR / file_name
        
        with open(file_path, "wb") as f:
            f.write(file_bytes)
        
        # Extract text from PDF
        try:
            pdf_reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
            pdf_text = ""
            for page in pdf_reader.pages:
                pdf_text += page.extract_text() or ""
            file_content = pdf_text if pdf_text.strip() else content
        except Exception as e:
            logger.error(f"PDF extraction error: {e}")
            file_content = content
    
    if not file_content.strip():
        raise HTTPException(status_code=400, detail="Submission content is required")
    
    submission = {
        "id": str(uuid.uuid4()),
        "assignment_id": assignment_id,
        "student_id": current_user["id"],
        "content": file_content,
        "file_name": file_name,
        "status": "submitted",
        "plagiarism_score": None,
        "feedback": None,
        "score": None,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "evaluated_at": None
    }
    await db.submissions.insert_one(submission)
    
    return SubmissionResponse(
        id=submission["id"],
        assignment_id=submission["assignment_id"],
        assignment_title=assignment["title"],
        student_id=submission["student_id"],
        student_name=current_user["name"],
        content=submission["content"],
        file_name=submission["file_name"],
        status=submission["status"],
        plagiarism_score=submission["plagiarism_score"],
        feedback=submission["feedback"],
        score=submission["score"],
        created_at=submission["created_at"],
        evaluated_at=submission["evaluated_at"]
    )

@api_router.get("/submissions", response_model=List[SubmissionResponse])
async def get_submissions(
    assignment_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if assignment_id:
        query["assignment_id"] = assignment_id
    
    # Students can only see their own submissions
    if current_user["role"] == "student":
        query["student_id"] = current_user["id"]
    
    submissions = await db.submissions.find(query, {"_id": 0}).to_list(1000)
    
    result = []
    for s in submissions:
        assignment = await db.assignments.find_one({"id": s["assignment_id"]}, {"_id": 0})
        student = await db.users.find_one({"id": s["student_id"]}, {"_id": 0})
        result.append(SubmissionResponse(
            id=s["id"],
            assignment_id=s["assignment_id"],
            assignment_title=assignment["title"] if assignment else "Unknown",
            student_id=s["student_id"],
            student_name=student["name"] if student else "Unknown",
            content=s["content"],
            file_name=s.get("file_name"),
            status=s["status"],
            plagiarism_score=s.get("plagiarism_score"),
            feedback=s.get("feedback"),
            score=s.get("score"),
            created_at=s["created_at"],
            evaluated_at=s.get("evaluated_at")
        ))
    return result

@api_router.get("/submissions/{submission_id}", response_model=SubmissionResponse)
async def get_submission(submission_id: str, current_user: dict = Depends(get_current_user)):
    submission = await db.submissions.find_one({"id": submission_id}, {"_id": 0})
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")
    
    # Students can only view their own submissions
    if current_user["role"] == "student" and submission["student_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    assignment = await db.assignments.find_one({"id": submission["assignment_id"]}, {"_id": 0})
    student = await db.users.find_one({"id": submission["student_id"]}, {"_id": 0})
    
    return SubmissionResponse(
        id=submission["id"],
        assignment_id=submission["assignment_id"],
        assignment_title=assignment["title"] if assignment else "Unknown",
        student_id=submission["student_id"],
        student_name=student["name"] if student else "Unknown",
        content=submission["content"],
        file_name=submission.get("file_name"),
        status=submission["status"],
        plagiarism_score=submission.get("plagiarism_score"),
        feedback=submission.get("feedback"),
        score=submission.get("score"),
        created_at=submission["created_at"],
        evaluated_at=submission.get("evaluated_at")
    )

# ============== AI EVALUATION ==============

def calculate_plagiarism_score(new_submission: str, existing_submissions: List[str]) -> float:
    """Calculate plagiarism risk using TF-IDF and cosine similarity"""
    if not existing_submissions:
        return 0.0
    
    all_texts = existing_submissions + [new_submission]
    
    try:
        vectorizer = TfidfVectorizer(stop_words='english', min_df=1)
        tfidf_matrix = vectorizer.fit_transform(all_texts)
        
        new_vector = tfidf_matrix[-1]
        existing_vectors = tfidf_matrix[:-1]
        
        similarities = cosine_similarity(new_vector, existing_vectors)[0]
        max_similarity = max(similarities) if len(similarities) > 0 else 0.0
        
        return round(max_similarity * 100, 1)
    except Exception as e:
        logger.error(f"Plagiarism calculation error: {e}")
        return 0.0

async def generate_ai_feedback(assignment_description: str, submission_content: str) -> tuple:
    """Generate feedback using OpenAI GPT-5.2"""
    try:
        if not EMERGENT_AVAILABLE:
            return "AI feedback unavailable - emergentintegrations package not installed", 70
        
        api_key = os.environ.get('EMERGENT_LLM_KEY')
        if not api_key:
            return "AI feedback unavailable - API key not configured", 70
        
        chat = LlmChat(
            api_key=api_key,
            session_id=str(uuid.uuid4()),
            system_message="""You are an academic assignment evaluator. Analyze student submissions and provide:
1. Constructive feedback highlighting strengths and areas for improvement
2. A score from 0-100 based on the assignment requirements

Be specific, helpful, and encouraging. Focus on content quality, clarity, and how well it addresses the assignment.

Format your response as:
FEEDBACK: [Your detailed feedback here]
SCORE: [numeric score]"""
        ).with_model("openai", "gpt-5.2")
        
        prompt = f"""Assignment: {assignment_description}

Student Submission:
{submission_content[:4000]}

Please evaluate this submission and provide feedback and a score."""
        
        message = UserMessage(text=prompt)
        response = await chat.send_message(message)
        
        # Parse response
        feedback = response
        score = 70
        
        if "FEEDBACK:" in response and "SCORE:" in response:
            parts = response.split("SCORE:")
            feedback = parts[0].replace("FEEDBACK:", "").strip()
            try:
                score_str = parts[1].strip().split()[0]
                score = int(float(score_str))
                score = max(0, min(100, score))
            except (ValueError, IndexError):
                pass
        
        return feedback, score
    except Exception as e:
        logger.error(f"AI feedback error: {e}")
        return f"Unable to generate AI feedback: {str(e)}", 70

@api_router.post("/submissions/{submission_id}/evaluate", response_model=EvaluationResponse)
async def evaluate_submission(submission_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "instructor":
        raise HTTPException(status_code=403, detail="Only instructors can evaluate submissions")
    
    submission = await db.submissions.find_one({"id": submission_id}, {"_id": 0})
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")
    
    assignment = await db.assignments.find_one({"id": submission["assignment_id"]}, {"_id": 0})
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    
    # Get all other submissions for plagiarism check
    other_submissions = await db.submissions.find(
        {"assignment_id": submission["assignment_id"], "id": {"$ne": submission_id}},
        {"_id": 0, "content": 1}
    ).to_list(1000)
    existing_contents = [s["content"] for s in other_submissions]
    
    # Calculate plagiarism score
    plagiarism_score = calculate_plagiarism_score(submission["content"], existing_contents)
    
    # Generate AI feedback
    feedback, score = await generate_ai_feedback(assignment["description"], submission["content"])
    
    # Update submission
    await db.submissions.update_one(
        {"id": submission_id},
        {"$set": {
            "plagiarism_score": plagiarism_score,
            "feedback": feedback,
            "score": score,
            "status": "evaluated",
            "evaluated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    return EvaluationResponse(
        submission_id=submission_id,
        plagiarism_risk=f"{plagiarism_score}%",
        feedback_summary=feedback,
        score=score
    )

# ============== STATS ==============

@api_router.get("/stats/instructor")
async def get_instructor_stats(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "instructor":
        raise HTTPException(status_code=403, detail="Access denied")
    
    total_assignments = await db.assignments.count_documents({"instructor_id": current_user["id"]})
    
    assignments = await db.assignments.find({"instructor_id": current_user["id"]}, {"_id": 0, "id": 1}).to_list(1000)
    assignment_ids = [a["id"] for a in assignments]
    
    total_submissions = await db.submissions.count_documents({"assignment_id": {"$in": assignment_ids}})
    pending_reviews = await db.submissions.count_documents({"assignment_id": {"$in": assignment_ids}, "status": "submitted"})
    evaluated = await db.submissions.count_documents({"assignment_id": {"$in": assignment_ids}, "status": "evaluated"})
    
    return {
        "total_assignments": total_assignments,
        "total_submissions": total_submissions,
        "pending_reviews": pending_reviews,
        "evaluated": evaluated
    }

@api_router.get("/stats/student")
async def get_student_stats(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "student":
        raise HTTPException(status_code=403, detail="Access denied")
    
    total_submissions = await db.submissions.count_documents({"student_id": current_user["id"]})
    evaluated = await db.submissions.count_documents({"student_id": current_user["id"], "status": "evaluated"})
    pending = await db.submissions.count_documents({"student_id": current_user["id"], "status": "submitted"})
    
    # Calculate average score
    evaluated_submissions = await db.submissions.find(
        {"student_id": current_user["id"], "status": "evaluated", "score": {"$ne": None}},
        {"_id": 0, "score": 1}
    ).to_list(1000)
    
    avg_score = 0
    if evaluated_submissions:
        scores = [s["score"] for s in evaluated_submissions if s.get("score") is not None]
        if scores:
            avg_score = round(sum(scores) / len(scores), 1)
    
    return {
        "total_submissions": total_submissions,
        "evaluated": evaluated,
        "pending": pending,
        "average_score": avg_score
    }

# ============== OUTPUT GENERATION ==============

@api_router.get("/output/{submission_id}")
async def get_evaluation_output(submission_id: str, current_user: dict = Depends(get_current_user)):
    """Generate formatted evaluation output for a submission"""
    submission = await db.submissions.find_one({"id": submission_id}, {"_id": 0})
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")
    
    # Check authorization (student can only view own submissions, instructor can view all)
    if current_user["role"] == "student" and submission["student_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    output = {
        "submission_id": submission["id"],
        "plagiarism_risk": f"{submission.get('plagiarism_score', 0)}%",
        "feedback_summary": submission.get("feedback", "Pending evaluation"),
        "score": submission.get("score"),
        "status": submission.get("status", "pending"),
        "student_id": submission.get("student_id"),
        "student_name": submission.get("student_name"),
        "assignment_id": submission.get("assignment_id"),
        "assignment_title": submission.get("assignment_title"),
        "created_at": submission.get("created_at"),
        "evaluated_at": submission.get("evaluated_at")
    }
    
    return output

@api_router.get("/output/batch/{assignment_id}")
async def batch_evaluation_output(assignment_id: str, current_user: dict = Depends(get_current_user)):
    """Generate batch evaluation output for all submissions of an assignment"""
    assignment = await db.assignments.find_one({"id": assignment_id}, {"_id": 0})
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    
    # Check authorization
    if current_user["role"] == "instructor" and assignment["instructor_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    submissions = await db.submissions.find(
        {"assignment_id": assignment_id},
        {"_id": 0}
    ).to_list(1000)
    
    outputs = []
    for submission in submissions:
        output = {
            "submission_id": submission["id"],
            "plagiarism_risk": f"{submission.get('plagiarism_score', 0)}%",
            "feedback_summary": submission.get("feedback", "Pending evaluation"),
            "score": submission.get("score"),
            "status": submission.get("status", "pending"),
            "student_id": submission.get("student_id"),
            "student_name": submission.get("student_name"),
            "created_at": submission.get("created_at"),
            "evaluated_at": submission.get("evaluated_at")
        }
        outputs.append(output)
    
    return {
        "assignment_id": assignment_id,
        "assignment_title": assignment.get("title"),
        "total_submissions": len(outputs),
        "evaluated_count": len([s for s in outputs if s["status"] == "evaluated"]),
        "outputs": outputs,
        "generated_at": datetime.now(timezone.utc).isoformat()
    }

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    if client:
        client.close()


@app.get("/")
async def home():
    return {"message": "Hello"}

class EvaluationOutput(BaseModel):
    submission_id: str
    plagiarism_risk: str
    feedback_summary: str
    score: int


@app.post("/api/generate-output", response_model=EvaluationOutput)
async def generate_output(submission_id: str):
    
    # Dummy logic (replace with real evaluation logic)
    return {
        "submission_id": submission_id,
        "plagiarism_risk": "22%",
        "feedback_summary": "The explanation lacks depth in section 2.",
        "score": 68
    }
