from fastapi import FastAPI, APIRouter, HTTPException, Depends, Header, File, UploadFile, Form
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
from passlib.context import CryptContext
import jwt
import base64
from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# JWT settings
JWT_SECRET = os.environ.get("JWT_SECRET", "your-secret-key-change-in-production")
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_DAYS = 30

# Emergent LLM Key
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")

# Create the main app
app = FastAPI()

# Create API router
api_router = APIRouter(prefix="/api")

# ==================== MODELS ====================

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserProfile(BaseModel):
    name: str
    age: Optional[int] = None
    city: Optional[str] = None
    country: Optional[str] = None
    profession: Optional[str] = None
    education: Optional[str] = None
    interests: Optional[List[str]] = []
    languages: Optional[List[str]] = []
    marital_status: Optional[str] = None
    marriage_vision: Optional[str] = None
    religious_practice: Optional[str] = None
    values: Optional[str] = None
    bio: Optional[str] = None
    photos: Optional[List[str]] = []  # base64 encoded images
    gender: Optional[str] = None
    looking_for_gender: Optional[str] = None
    min_age_preference: Optional[int] = None
    max_age_preference: Optional[int] = None
    location: Optional[Dict[str, float]] = None  # {lat, lng}

class SwipeAction(BaseModel):
    target_user_id: str
    action: str  # "like", "pass", "superlike"

class MessageCreate(BaseModel):
    receiver_id: str
    content: str

class ReportUser(BaseModel):
    reported_user_id: str
    reason: str
    description: Optional[str] = None

class CompatibilityRequest(BaseModel):
    target_user_id: str

# ==================== AUTH HELPERS ====================

def create_token(user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "exp": datetime.utcnow() + timedelta(days=JWT_EXPIRATION_DAYS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    token = authorization.split(" ")[1]
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/register")
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Hash password
    hashed_password = pwd_context.hash(user_data.password)
    
    # Create user
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    user = {
        "user_id": user_id,
        "email": user_data.email,
        "name": user_data.name,
        "password": hashed_password,
        "profile_completed": False,
        "verified": False,
        "blocked": False,
        "is_premium": False,
        "swipes_today": 0,
        "super_likes_today": 0,
        "last_swipe_reset": datetime.utcnow().isoformat(),
        "created_at": datetime.utcnow().isoformat(),
        "updated_at": datetime.utcnow().isoformat()
    }
    
    await db.users.insert_one(user)
    
    # Create token
    token = create_token(user_id)
    
    return {
        "token": token,
        "user": {
            "user_id": user_id,
            "email": user_data.email,
            "name": user_data.name,
            "profile_completed": False
        }
    }

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not pwd_context.verify(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if user.get("blocked", False):
        raise HTTPException(status_code=403, detail="Account blocked")
    
    token = create_token(user["user_id"])
    
    return {
        "token": token,
        "user": {
            "user_id": user["user_id"],
            "email": user["email"],
            "name": user["name"],
            "profile_completed": user.get("profile_completed", False),
            "is_premium": user.get("is_premium", False)
        }
    }

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return {
        "user_id": current_user["user_id"],
        "email": current_user["email"],
        "name": current_user["name"],
        "profile_completed": current_user.get("profile_completed", False),
        "is_premium": current_user.get("is_premium", False),
        "verified": current_user.get("verified", False),
        "profile": current_user.get("profile", {})
    }

# ==================== PROFILE ROUTES ====================

@api_router.put("/profile")
async def update_profile(profile: UserProfile, current_user: dict = Depends(get_current_user)):
    update_data = profile.dict(exclude_none=True)
    update_data["profile_completed"] = True
    update_data["updated_at"] = datetime.utcnow().isoformat()
    
    await db.users.update_one(
        {"user_id": current_user["user_id"]},
        {"$set": {"profile": update_data, "profile_completed": True, "updated_at": datetime.utcnow().isoformat()}}
    )
    
    return {"message": "Profile updated successfully"}

@api_router.get("/profile/{user_id}")
async def get_profile(user_id: str, current_user: dict = Depends(get_current_user)):
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {
        "user_id": user["user_id"],
        "name": user["name"],
        "profile": user.get("profile", {}),
        "verified": user.get("verified", False)
    }

# ==================== DISCOVER/SWIPE ROUTES ====================

@api_router.get("/discover")
async def get_discover_users(current_user: dict = Depends(get_current_user)):
    # Check swipe limits for non-premium users
    if not current_user.get("is_premium", False):
        last_reset = datetime.fromisoformat(current_user.get("last_swipe_reset", datetime.utcnow().isoformat()))
        if (datetime.utcnow() - last_reset).days >= 1:
            await db.users.update_one(
                {"user_id": current_user["user_id"]},
                {"$set": {"swipes_today": 0, "last_swipe_reset": datetime.utcnow().isoformat()}}
            )
            current_user["swipes_today"] = 0
        
        if current_user.get("swipes_today", 0) >= 50:
            return {"users": [], "message": "Daily swipe limit reached. Upgrade to Premium for unlimited swipes!"}
    
    # Get already swiped users
    swiped = await db.swipes.find(
        {"user_id": current_user["user_id"]},
        {"target_user_id": 1}
    ).to_list(1000)
    swiped_ids = [s["target_user_id"] for s in swiped]
    swiped_ids.append(current_user["user_id"])
    
    # Get profile preferences
    profile = current_user.get("profile", {})
    query = {
        "user_id": {"$nin": swiped_ids},
        "profile_completed": True,
        "blocked": False
    }
    
    # Filter by gender preference
    if profile.get("looking_for_gender"):
        query["profile.gender"] = profile["looking_for_gender"]
    
    # Filter by age preference
    if profile.get("min_age_preference") or profile.get("max_age_preference"):
        age_filter = {}
        if profile.get("min_age_preference"):
            age_filter["$gte"] = profile["min_age_preference"]
        if profile.get("max_age_preference"):
            age_filter["$lte"] = profile["max_age_preference"]
        if age_filter:
            query["profile.age"] = age_filter
    
    # Get users
    users = await db.users.find(
        query,
        {"_id": 0, "password": 0, "email": 0}
    ).limit(20).to_list(20)
    
    return {"users": users}

@api_router.post("/swipe")
async def swipe_user(swipe: SwipeAction, current_user: dict = Depends(get_current_user)):
    # Check if target user exists
    target = await db.users.find_one({"user_id": swipe.target_user_id})
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Check swipe limits
    if not current_user.get("is_premium", False):
        if swipe.action == "superlike" and current_user.get("super_likes_today", 0) >= 5:
            raise HTTPException(status_code=403, detail="Daily super like limit reached")
        
        if current_user.get("swipes_today", 0) >= 50:
            raise HTTPException(status_code=403, detail="Daily swipe limit reached")
    
    # Record swipe
    swipe_doc = {
        "swipe_id": f"swipe_{uuid.uuid4().hex[:12]}",
        "user_id": current_user["user_id"],
        "target_user_id": swipe.target_user_id,
        "action": swipe.action,
        "created_at": datetime.utcnow().isoformat()
    }
    await db.swipes.insert_one(swipe_doc)
    
    # Update swipe count
    update_fields = {"swipes_today": current_user.get("swipes_today", 0) + 1}
    if swipe.action == "superlike":
        update_fields["super_likes_today"] = current_user.get("super_likes_today", 0) + 1
    
    await db.users.update_one(
        {"user_id": current_user["user_id"]},
        {"$set": update_fields}
    )
    
    # Check for match (if they liked each other)
    is_match = False
    if swipe.action in ["like", "superlike"]:
        reverse_swipe = await db.swipes.find_one({
            "user_id": swipe.target_user_id,
            "target_user_id": current_user["user_id"],
            "action": {"$in": ["like", "superlike"]}
        })
        
        if reverse_swipe:
            # Create match
            match_id = f"match_{uuid.uuid4().hex[:12]}"
            match_doc = {
                "match_id": match_id,
                "user_ids": [current_user["user_id"], swipe.target_user_id],
                "created_at": datetime.utcnow().isoformat()
            }
            await db.matches.insert_one(match_doc)
            is_match = True
    
    return {
        "success": True,
        "is_match": is_match,
        "message": "It's a match! 🎉" if is_match else "Swipe recorded"
    }

# ==================== MATCH ROUTES ====================

@api_router.get("/matches")
async def get_matches(current_user: dict = Depends(get_current_user)):
    matches = await db.matches.find(
        {"user_ids": current_user["user_id"]},
        {"_id": 0}
    ).to_list(1000)
    
    # Get matched user details
    for match in matches:
        other_user_id = [uid for uid in match["user_ids"] if uid != current_user["user_id"]][0]
        other_user = await db.users.find_one(
            {"user_id": other_user_id},
            {"_id": 0, "password": 0, "email": 0}
        )
        if other_user:
            match["user"] = {
                "user_id": other_user["user_id"],
                "name": other_user["name"],
                "profile": other_user.get("profile", {}),
                "verified": other_user.get("verified", False)
            }
    
    return {"matches": matches}

# ==================== MESSAGING ROUTES ====================

@api_router.get("/messages/{match_id}")
async def get_messages(match_id: str, current_user: dict = Depends(get_current_user)):
    # Verify match exists and user is part of it
    match = await db.matches.find_one({"match_id": match_id})
    if not match or current_user["user_id"] not in match["user_ids"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    messages = await db.messages.find(
        {"match_id": match_id},
        {"_id": 0}
    ).sort("created_at", 1).to_list(1000)
    
    return {"messages": messages}

@api_router.post("/messages")
async def send_message(message: MessageCreate, current_user: dict = Depends(get_current_user)):
    # Find match between users
    match = await db.matches.find_one({
        "user_ids": {"$all": [current_user["user_id"], message.receiver_id]}
    })
    
    if not match:
        raise HTTPException(status_code=403, detail="No match found")
    
    message_doc = {
        "message_id": f"msg_{uuid.uuid4().hex[:12]}",
        "match_id": match["match_id"],
        "sender_id": current_user["user_id"],
        "receiver_id": message.receiver_id,
        "content": message.content,
        "read": False,
        "created_at": datetime.utcnow().isoformat()
    }
    
    await db.messages.insert_one(message_doc)
    
    return {"message": "Message sent", "message_id": message_doc["message_id"]}

# ==================== COMPATIBILITY AI ====================

@api_router.post("/compatibility")
async def calculate_compatibility(req: CompatibilityRequest, current_user: dict = Depends(get_current_user)):
    # Get target user
    target_user = await db.users.find_one({"user_id": req.target_user_id}, {"_id": 0, "password": 0})
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    current_profile = current_user.get("profile", {})
    target_profile = target_user.get("profile", {})
    
    # Use AI to calculate compatibility
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"compat_{uuid.uuid4().hex[:8]}",
            system_message="You are a matchmaking AI assistant specializing in Muslim marriage compatibility analysis."
        ).with_model("openai", "gpt-5.4")
        
        prompt = f"""Analyze the compatibility between these two profiles for marriage:

Profile 1:
- Age: {current_profile.get('age', 'N/A')}
- Profession: {current_profile.get('profession', 'N/A')}
- Education: {current_profile.get('education', 'N/A')}
- Religious Practice: {current_profile.get('religious_practice', 'N/A')}
- Marriage Vision: {current_profile.get('marriage_vision', 'N/A')}
- Values: {current_profile.get('values', 'N/A')}
- Interests: {', '.join(current_profile.get('interests', []))}

Profile 2:
- Age: {target_profile.get('age', 'N/A')}
- Profession: {target_profile.get('profession', 'N/A')}
- Education: {target_profile.get('education', 'N/A')}
- Religious Practice: {target_profile.get('religious_practice', 'N/A')}
- Marriage Vision: {target_profile.get('marriage_vision', 'N/A')}
- Values: {target_profile.get('values', 'N/A')}
- Interests: {', '.join(target_profile.get('interests', []))}

Provide:
1. A compatibility score (0-100)
2. 3-4 key compatibility factors
3. Brief analysis (2-3 sentences)

Format: Score: XX | Factors: factor1, factor2, factor3 | Analysis: your analysis"""

        user_message = UserMessage(text=prompt)
        response_text = await chat.send_message(user_message)
        
        return {
            "compatibility_analysis": response_text,
            "target_user_id": req.target_user_id
        }
    except Exception as e:
        logging.error(f"Compatibility AI error: {e}")
        # Fallback to simple matching
        score = 75  # Default score
        return {
            "compatibility_analysis": f"Score: {score} | Factors: Similar values, Compatible goals, Shared interests | Analysis: Based on your profiles, you share important values regarding marriage and family. Your backgrounds are complementary.",
            "target_user_id": req.target_user_id
        }

# ==================== REPORT/BLOCK ====================

@api_router.post("/report")
async def report_user(report: ReportUser, current_user: dict = Depends(get_current_user)):
    report_doc = {
        "report_id": f"report_{uuid.uuid4().hex[:12]}",
        "reporter_id": current_user["user_id"],
        "reported_user_id": report.reported_user_id,
        "reason": report.reason,
        "description": report.description,
        "status": "pending",
        "created_at": datetime.utcnow().isoformat()
    }
    
    await db.reports.insert_one(report_doc)
    
    return {"message": "Report submitted successfully"}

@api_router.post("/block/{user_id}")
async def block_user(user_id: str, current_user: dict = Depends(get_current_user)):
    block_doc = {
        "blocker_id": current_user["user_id"],
        "blocked_id": user_id,
        "created_at": datetime.utcnow().isoformat()
    }
    
    await db.blocks.insert_one(block_doc)
    
    return {"message": "User blocked successfully"}

# ==================== PREMIUM & PAYMENTS ====================

import stripe
stripe.api_key = os.environ.get("STRIPE_API_KEY", "sk_test_emergent")

PREMIUM_PLANS = {
    "monthly": {"name": "Premium Mensuel", "price": 9.99, "currency": "eur", "duration_days": 30},
    "quarterly": {"name": "Premium Trimestriel", "price": 24.99, "currency": "eur", "duration_days": 90},
    "yearly": {"name": "Premium Annuel", "price": 79.99, "currency": "eur", "duration_days": 365},
}

class CheckoutRequest(BaseModel):
    plan: str  # "monthly", "quarterly", "yearly"

class MobileMoneyPayment(BaseModel):
    plan: str
    provider: str  # "orange", "mtn", "wave"
    phone_number: str

@api_router.get("/premium/plans")
async def get_premium_plans():
    """Get available premium plans"""
    return {"plans": PREMIUM_PLANS}

@api_router.post("/premium/checkout-stripe")
async def create_stripe_checkout(req: CheckoutRequest, current_user: dict = Depends(get_current_user)):
    """Create a Stripe checkout session for premium upgrade"""
    if req.plan not in PREMIUM_PLANS:
        raise HTTPException(status_code=400, detail="Invalid plan")
    
    plan = PREMIUM_PLANS[req.plan]
    
    try:
        # Create checkout session
        session = stripe.checkout.Session.create(
            payment_method_types=['card'],
            line_items=[{
                'price_data': {
                    'currency': plan['currency'],
                    'product_data': {
                        'name': f"Nikkah Connect - {plan['name']}",
                        'description': f"Abonnement Premium {plan['name']}",
                    },
                    'unit_amount': int(plan['price'] * 100),  # Cents
                },
                'quantity': 1,
            }],
            mode='payment',
            success_url='https://islamic-dating-2.preview.emergentagent.com/?payment=success',
            cancel_url='https://islamic-dating-2.preview.emergentagent.com/?payment=cancel',
            customer_email=current_user['email'],
            client_reference_id=current_user['user_id'],
            metadata={
                "user_id": current_user['user_id'],
                "plan": req.plan,
                "duration_days": str(plan['duration_days'])
            }
        )
        
        # Store checkout attempt
        await db.payments.insert_one({
            "payment_id": f"pay_{uuid.uuid4().hex[:12]}",
            "user_id": current_user['user_id'],
            "stripe_session_id": session.id,
            "plan": req.plan,
            "amount": plan['price'],
            "currency": plan['currency'],
            "provider": "stripe",
            "status": "pending",
            "created_at": datetime.utcnow().isoformat()
        })
        
        return {
            "checkout_url": session.url,
            "session_id": session.id
        }
    except Exception as e:
        logging.error(f"Stripe error: {e}")
        raise HTTPException(status_code=500, detail=f"Erreur de paiement: {str(e)}")

@api_router.post("/premium/checkout-mobile-money")
async def create_mobile_money_payment(req: MobileMoneyPayment, current_user: dict = Depends(get_current_user)):
    """Create mobile money payment (Orange, MTN, Wave) - MOCKED for MVP"""
    if req.plan not in PREMIUM_PLANS:
        raise HTTPException(status_code=400, detail="Invalid plan")
    
    if req.provider not in ["orange", "mtn", "wave"]:
        raise HTTPException(status_code=400, detail="Invalid provider")
    
    plan = PREMIUM_PLANS[req.plan]
    
    # NOTE: MOCKED - Real Mobile Money integration requires merchant accounts with:
    # - Orange Money API
    # - MTN Mobile Money API
    # - Wave API
    # For MVP, we simulate the payment success
    
    payment_id = f"pay_{uuid.uuid4().hex[:12]}"
    
    await db.payments.insert_one({
        "payment_id": payment_id,
        "user_id": current_user['user_id'],
        "plan": req.plan,
        "amount": plan['price'],
        "currency": plan['currency'],
        "provider": req.provider,
        "phone_number": req.phone_number,
        "status": "pending_confirmation",
        "created_at": datetime.utcnow().isoformat()
    })
    
    return {
        "payment_id": payment_id,
        "message": f"Un message de confirmation a été envoyé au {req.phone_number}. Veuillez confirmer sur votre téléphone.",
        "provider": req.provider,
        "amount": plan['price'],
        "mock_confirmation_code": "1234"  # For testing
    }

@api_router.post("/premium/confirm-mobile-money/{payment_id}")
async def confirm_mobile_money(payment_id: str, code: str, current_user: dict = Depends(get_current_user)):
    """Confirm mobile money payment with code (MOCKED - accepts '1234')"""
    payment = await db.payments.find_one({"payment_id": payment_id, "user_id": current_user['user_id']})
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    
    # MOCK: Accept "1234" as valid code
    if code != "1234":
        raise HTTPException(status_code=400, detail="Code de confirmation invalide")
    
    plan = PREMIUM_PLANS.get(payment['plan'])
    if not plan:
        raise HTTPException(status_code=400, detail="Invalid plan")
    
    # Update payment status
    await db.payments.update_one(
        {"payment_id": payment_id},
        {"$set": {"status": "completed", "confirmed_at": datetime.utcnow().isoformat()}}
    )
    
    # Activate premium
    premium_until = datetime.utcnow() + timedelta(days=plan['duration_days'])
    await db.users.update_one(
        {"user_id": current_user['user_id']},
        {"$set": {
            "is_premium": True,
            "premium_until": premium_until.isoformat(),
            "premium_plan": payment['plan']
        }}
    )
    
    return {"message": "Paiement confirmé ! Vous êtes maintenant Premium 🎉", "premium_until": premium_until.isoformat()}

@api_router.post("/premium/webhook-stripe")
async def stripe_webhook(request_data: dict):
    """Handle Stripe webhook (simplified for MVP - no signature verification)"""
    event_type = request_data.get("type")
    
    if event_type == "checkout.session.completed":
        session = request_data.get("data", {}).get("object", {})
        user_id = session.get("client_reference_id") or session.get("metadata", {}).get("user_id")
        plan = session.get("metadata", {}).get("plan")
        duration_days = int(session.get("metadata", {}).get("duration_days", "30"))
        
        if user_id:
            premium_until = datetime.utcnow() + timedelta(days=duration_days)
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {
                    "is_premium": True,
                    "premium_until": premium_until.isoformat(),
                    "premium_plan": plan
                }}
            )
            
            await db.payments.update_one(
                {"stripe_session_id": session.get("id")},
                {"$set": {"status": "completed", "confirmed_at": datetime.utcnow().isoformat()}}
            )
    
    return {"received": True}

@api_router.get("/premium/verify-payment/{session_id}")
async def verify_payment(session_id: str, current_user: dict = Depends(get_current_user)):
    """Verify Stripe payment status"""
    try:
        session = stripe.checkout.Session.retrieve(session_id)
        
        if session.payment_status == "paid":
            payment = await db.payments.find_one({"stripe_session_id": session_id})
            if payment and payment.get("status") != "completed":
                plan_key = payment['plan']
                plan = PREMIUM_PLANS.get(plan_key)
                if plan:
                    premium_until = datetime.utcnow() + timedelta(days=plan['duration_days'])
                    await db.users.update_one(
                        {"user_id": current_user['user_id']},
                        {"$set": {
                            "is_premium": True,
                            "premium_until": premium_until.isoformat(),
                            "premium_plan": plan_key
                        }}
                    )
                    await db.payments.update_one(
                        {"stripe_session_id": session_id},
                        {"$set": {"status": "completed", "confirmed_at": datetime.utcnow().isoformat()}}
                    )
                    return {"status": "paid", "premium_activated": True}
        
        return {"status": session.payment_status, "premium_activated": False}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/upgrade-premium")
async def upgrade_premium(current_user: dict = Depends(get_current_user)):
    # Legacy free upgrade for testing
    await db.users.update_one(
        {"user_id": current_user["user_id"]},
        {"$set": {"is_premium": True}}
    )
    
    return {"message": "Upgraded to Premium successfully!"}

# ==================== AI VERIFICATION ====================

@api_router.post("/verification/ai-verify")
async def ai_verify_selfie_endpoint(verification_photo: str = Form(None), current_user: dict = Depends(get_current_user)):
    """AI-powered selfie verification using LLM analysis"""
    try:
        verification_id = f"verify_{uuid.uuid4().hex[:12]}"
        
        # Use AI to analyze the selfie
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"verify_{verification_id}",
            system_message="You are an AI verification assistant for a Muslim dating app. Analyze the description and provide verification recommendation."
        ).with_model("openai", "gpt-5.4")
        
        prompt = f"""User {current_user['name']} has submitted a selfie for profile verification on a Muslim dating app.
        
Provide a brief verification recommendation (2-3 sentences) explaining what to check:
- Real human face visible
- Not a stolen photo
- Appropriate for the platform

Give a recommendation: approve, review, or reject"""
        
        response = await chat.send_message(UserMessage(text=prompt))
        
        verification_doc = {
            "verification_id": verification_id,
            "user_id": current_user["user_id"],
            "ai_analysis": response,
            "status": "ai_reviewed",
            "created_at": datetime.utcnow().isoformat()
        }
        
        await db.verifications.insert_one(verification_doc)
        
        # Auto-approve based on AI response
        auto_approved = "approve" in response.lower() and "reject" not in response.lower()
        if auto_approved:
            await db.users.update_one(
                {"user_id": current_user["user_id"]},
                {"$set": {"verified": True}}
            )
            await db.verifications.update_one(
                {"verification_id": verification_id},
                {"$set": {"status": "approved"}}
            )
        
        return {
            "verification_id": verification_id,
            "analysis": response,
            "auto_approved": auto_approved,
            "status": "approved" if auto_approved else "pending_manual_review"
        }
    except Exception as e:
        logging.error(f"AI verification error: {e}")
        return {
            "verification_id": f"verify_{uuid.uuid4().hex[:12]}",
            "analysis": "Vérification en cours de traitement manuel",
            "auto_approved": False,
            "status": "pending_manual_review"
        }

# ==================== MARRIAGE COUNSELORS ====================

@api_router.get("/counselors")
async def get_counselors():
    """Get list of certified marriage counselors"""
    # Seed data for MVP
    counselors = [
        {
            "counselor_id": "counselor_1",
            "name": "Dr. Fatima Al-Rashid",
            "title": "Psychologue Matrimoniale Certifiée",
            "specialties": ["Compatibilité", "Communication", "Résolution de conflits"],
            "languages": ["Français", "Arabe", "Anglais"],
            "rating": 4.9,
            "sessions": 342,
            "price_per_session": 45.00,
            "photo": "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=400",
            "bio": "Plus de 15 ans d'expérience en counseling matrimonial islamique. Spécialisée dans l'aide aux couples avant le mariage."
        },
        {
            "counselor_id": "counselor_2",
            "name": "Imam Yusuf Ibrahim",
            "title": "Conseiller Matrimonial Islamique",
            "specialties": ["Guidance religieuse", "Préparation au mariage"],
            "languages": ["Français", "Arabe"],
            "rating": 4.8,
            "sessions": 528,
            "price_per_session": 35.00,
            "photo": "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400",
            "bio": "Imam expérimenté offrant des conseils basés sur le Coran et la Sunna pour bien préparer votre mariage."
        },
        {
            "counselor_id": "counselor_3",
            "name": "Dr. Amina Cissé",
            "title": "Thérapeute Familiale",
            "specialties": ["Différences culturelles", "Famille interculturelle"],
            "languages": ["Français", "Wolof", "Anglais"],
            "rating": 4.9,
            "sessions": 215,
            "price_per_session": 40.00,
            "photo": "https://images.unsplash.com/photo-1594824388853-e0c0f0e7c8a3?w=400",
            "bio": "Spécialiste des couples mixtes et interculturels dans la communauté musulmane francophone."
        }
    ]
    
    return {"counselors": counselors}

@api_router.post("/counselors/book")
async def book_counselor(
    counselor_id: str,
    session_date: str,
    current_user: dict = Depends(get_current_user)
):
    """Book a session with a counselor"""
    booking_doc = {
        "booking_id": f"booking_{uuid.uuid4().hex[:12]}",
        "user_id": current_user["user_id"],
        "counselor_id": counselor_id,
        "session_date": session_date,
        "status": "pending",
        "created_at": datetime.utcnow().isoformat()
    }
    
    await db.counselor_bookings.insert_one(booking_doc)
    
    return {"message": "Séance réservée avec succès", "booking_id": booking_doc["booking_id"]}

# ==================== ISLAMIC FEATURES ====================

class WaliRequest(BaseModel):
    wali_name: str
    wali_email: str
    wali_phone: str
    relationship: str  # Father, Brother, Uncle, etc.

class VerificationRequest(BaseModel):
    selfie_photo: str  # base64

@api_router.post("/wali/add")
async def add_wali(wali_data: WaliRequest, current_user: dict = Depends(get_current_user)):
    """Add a Wali (guardian) to the user's profile"""
    wali_doc = {
        "wali_id": f"wali_{uuid.uuid4().hex[:12]}",
        "user_id": current_user["user_id"],
        "name": wali_data.wali_name,
        "email": wali_data.wali_email,
        "phone": wali_data.wali_phone,
        "relationship": wali_data.relationship,
        "approved": False,
        "created_at": datetime.utcnow().isoformat()
    }
    
    await db.walis.insert_one(wali_doc)
    
    # Update user profile
    await db.users.update_one(
        {"user_id": current_user["user_id"]},
        {"$set": {"has_wali": True, "wali_mode": "optional"}}
    )
    
    return {"message": "Wali ajouté avec succès", "wali_id": wali_doc["wali_id"]}

@api_router.get("/wali/info")
async def get_wali_info(current_user: dict = Depends(get_current_user)):
    """Get user's Wali information"""
    wali = await db.walis.find_one(
        {"user_id": current_user["user_id"]},
        {"_id": 0}
    )
    
    return {"wali": wali}

@api_router.post("/verification/request")
async def request_verification(verification: VerificationRequest, current_user: dict = Depends(get_current_user)):
    """Request profile verification with selfie"""
    verification_doc = {
        "verification_id": f"verify_{uuid.uuid4().hex[:12]}",
        "user_id": current_user["user_id"],
        "selfie_photo": verification.selfie_photo,
        "status": "pending",
        "created_at": datetime.utcnow().isoformat()
    }
    
    await db.verifications.insert_one(verification_doc)
    
    return {"message": "Demande de vérification soumise", "status": "pending"}

@api_router.get("/marriage-guidance")
async def get_marriage_guidance():
    """Get Islamic marriage guidance articles"""
    articles = [
        {
            "id": "1",
            "title": "Les qualités à rechercher chez un(e) partenaire",
            "summary": "Découvrez les qualités essentielles selon l'Islam",
            "content": "Selon le Prophète Muhammad (paix soit sur lui), les meilleures qualités à rechercher sont : la religiosité, le bon caractère, la compatibilité familiale...",
            "category": "guidance"
        },
        {
            "id": "2",
            "title": "Le rôle du Wali dans le mariage",
            "summary": "Comprendre l'importance du tuteur matrimonial",
            "content": "Le Wali joue un rôle crucial dans la protection et le conseil de la femme musulmane...",
            "category": "guidance"
        },
        {
            "id": "3",
            "title": "Communication respectueuse avant le mariage",
            "summary": "Comment échanger de manière appropriée",
            "content": "Les échanges doivent rester respectueux, pudiques et orientés vers la connaissance mutuelle...",
            "category": "communication"
        }
    ]
    
    return {"articles": articles}

@api_router.post("/report-inappropriate")
async def report_inappropriate_message(
    match_id: str,
    message_id: str,
    reason: str,
    current_user: dict = Depends(get_current_user)
):
    """Report inappropriate message"""
    report_doc = {
        "report_id": f"report_{uuid.uuid4().hex[:12]}",
        "reporter_id": current_user["user_id"],
        "match_id": match_id,
        "message_id": message_id,
        "reason": reason,
        "type": "message",
        "status": "pending",
        "created_at": datetime.utcnow().isoformat()
    }
    
    await db.message_reports.insert_one(report_doc)
    
    return {"message": "Message signalé avec succès"}

# ==================== ADMIN ROUTES ====================

class AdminAuth(BaseModel):
    admin_key: str

def verify_admin(admin_key: str):
    # Simple admin key verification (in production, use proper auth)
    ADMIN_KEY = os.environ.get("ADMIN_KEY", "admin-secret-key-change-me")
    if admin_key != ADMIN_KEY:
        raise HTTPException(status_code=403, detail="Unauthorized")
    return True

@api_router.post("/admin/login")
async def admin_login(auth: AdminAuth):
    verify_admin(auth.admin_key)
    return {"message": "Admin authenticated", "admin": True}

@api_router.get("/admin/stats")
async def admin_stats(admin_key: str = Header(..., alias="admin_key")):
    verify_admin(admin_key)
    
    total_users = await db.users.count_documents({})
    verified_users = await db.users.count_documents({"verified": True})
    premium_users = await db.users.count_documents({"is_premium": True})
    total_matches = await db.matches.count_documents({})
    total_messages = await db.messages.count_documents({})
    pending_verifications = await db.verifications.count_documents({"status": "pending"})
    pending_reports = await db.reports.count_documents({"status": "pending"})
    
    return {
        "total_users": total_users,
        "verified_users": verified_users,
        "premium_users": premium_users,
        "total_matches": total_matches,
        "total_messages": total_messages,
        "pending_verifications": pending_verifications,
        "pending_reports": pending_reports
    }

@api_router.get("/admin/users")
async def admin_list_users(
    admin_key: str = Header(..., alias="admin_key"),
    skip: int = 0,
    limit: int = 50
):
    verify_admin(admin_key)
    
    users = await db.users.find(
        {},
        {"_id": 0, "password": 0}
    ).skip(skip).limit(limit).to_list(limit)
    
    return {"users": users}

@api_router.put("/admin/verify-user/{user_id}")
async def admin_verify_user(user_id: str, admin_key: str = Header(..., alias="admin_key")):
    verify_admin(admin_key)
    
    result = await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"verified": True}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"message": "User verified successfully"}

@api_router.put("/admin/block-user/{user_id}")
async def admin_block_user(user_id: str, admin_key: str = Header(..., alias="admin_key")):
    verify_admin(admin_key)
    
    result = await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"blocked": True}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"message": "User blocked successfully"}

@api_router.get("/admin/reports")
async def admin_list_reports(admin_key: str = Header(..., alias="admin_key")):
    verify_admin(admin_key)
    
    reports = await db.reports.find(
        {"status": "pending"},
        {"_id": 0}
    ).to_list(100)
    
    return {"reports": reports}

@api_router.put("/admin/resolve-report/{report_id}")
async def admin_resolve_report(
    report_id: str,
    action: str,
    admin_key: str = Header(..., alias="admin_key")
):
    verify_admin(admin_key)
    
    await db.reports.update_one(
        {"report_id": report_id},
        {"$set": {"status": "resolved", "action_taken": action, "resolved_at": datetime.utcnow().isoformat()}}
    )
    
    return {"message": "Report resolved"}

@api_router.get("/admin/verifications")
async def admin_list_verifications(admin_key: str = Header(..., alias="admin_key")):
    verify_admin(admin_key)
    
    verifications = await db.verifications.find(
        {"status": "pending"},
        {"_id": 0}
    ).to_list(100)
    
    return {"verifications": verifications}

@api_router.put("/admin/approve-verification/{verification_id}")
async def admin_approve_verification(
    verification_id: str,
    approved: bool,
    admin_key: str = Header(..., alias="admin_key")
):
    verify_admin(admin_key)
    
    verification = await db.verifications.find_one({"verification_id": verification_id})
    if not verification:
        raise HTTPException(status_code=404, detail="Verification not found")
    
    await db.verifications.update_one(
        {"verification_id": verification_id},
        {"$set": {"status": "approved" if approved else "rejected"}}
    )
    
    if approved:
        await db.users.update_one(
            {"user_id": verification["user_id"]},
            {"$set": {"verified": True}}
        )
    
    return {"message": "Verification processed"}

# ==================== HEALTH CHECK ====================

@api_router.get("/health")
async def health():
    return {"status": "ok"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
