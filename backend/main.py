"""
AI-Powered Crochet Pattern Generator Backend
FastAPI service with Ollama API (faster than subprocess)
"""

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from supabase import create_client, Client
from dotenv import load_dotenv
import os
from PIL import Image
import io
from transformers import CLIPProcessor, CLIPModel
import torch
import logging
from typing import Optional
from datetime import datetime

# Try to import ollama package (faster method)
try:
    import ollama
    OLLAMA_AVAILABLE = True
    logger = logging.getLogger(__name__)
    logger.info("Using Ollama Python API (fast method)")
except ImportError:
    OLLAMA_AVAILABLE = False
    import subprocess
    logger = logging.getLogger(__name__)
    logger.warning("Ollama package not found, using subprocess (slower). Install with: pip install ollama")

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Load environment variables
load_dotenv()

# Initialize Supabase
SUPABASE_URL = os.getenv('SUPABASE_URL')
SUPABASE_KEY = os.getenv('SUPABASE_KEY')

if not SUPABASE_URL or not SUPABASE_KEY:
    logger.warning("Supabase credentials not found. Some features may not work.")
    supabase = None
else:
    supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Initialize FastAPI
app = FastAPI(
    title="Crochet Pattern Generator & Chatbot API",
    description="AI-powered pattern generation and customer support chatbot",
    version="2.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global variables for models
clip_model = None
clip_processor = None

@app.on_event("startup")
async def startup_event():
    """Load AI models on startup"""
    global clip_model, clip_processor
    
    try:
        logger.info("Loading CLIP model...")
        clip_model = CLIPModel.from_pretrained("openai/clip-vit-base-patch32")
        clip_processor = CLIPProcessor.from_pretrained("openai/clip-vit-base-patch32")
        logger.info("✓ CLIP model loaded successfully")
    except Exception as e:
        logger.error(f"Error loading CLIP model: {e}")
        logger.info("API will work with limited functionality")

@app.get("/")
async def root():
    """Health check endpoint"""
    return {
        "status": "online",
        "service": "Crochet Pattern Generator & Chatbot API",
        "clip_loaded": clip_model is not None,
        "ollama_method": "api" if OLLAMA_AVAILABLE else "subprocess"
    }

@app.get("/health")
async def health_check():
    """Detailed health check"""
    return {
        "status": "healthy",
        "models": {
            "clip": clip_model is not None,
            "ollama": check_ollama_availability()
        },
        "supabase": supabase is not None,
        "ollama_api": OLLAMA_AVAILABLE
    }

def check_ollama_availability() -> bool:
    """Check if Ollama is available"""
    if OLLAMA_AVAILABLE:
        try:
            ollama.list()
            return True
        except Exception:
            return False
    else:
        try:
            import subprocess
            result = subprocess.run(
                ["ollama", "list"],
                capture_output=True,
                text=True,
                timeout=5
            )
            return result.returncode == 0
        except Exception:
            return False

# ==================== CHATBOT ENDPOINTS ====================

@app.post("/chat")
async def chat_endpoint(request: dict):
    """
    Multi-purpose chatbot endpoint
    Handles customer support, care instructions, and custom orders
    """
    try:
        user_message = request.get('message', '')
        chat_type = request.get('type', 'support')
        user_id = request.get('user_id')
        conversation_history = request.get('history', [])
        
        if not user_message:
            raise HTTPException(status_code=400, detail="Message is required")
        
        logger.info(f"Chat request - Type: {chat_type}, Message: {user_message[:50]}...")
        
        # Generate response
        response_text = generate_chat_response(user_message, chat_type, conversation_history)
        
        # Save chat to database if user is logged in
        if user_id and supabase:
            try:
                save_chat_message(user_id, user_message, response_text, chat_type)
                logger.info(f"Chat saved to database for user {user_id[:8]}...")
            except Exception as e:
                logger.error(f"Error saving chat: {e}")
        
        return JSONResponse(content={
            "success": True,
            "response": response_text,
            "type": chat_type,
            "timestamp": datetime.now().isoformat()
        })
        
    except Exception as e:
        logger.error(f"Chat error: {e}")
        raise HTTPException(status_code=500, detail=f"Chat error: {str(e)}")

def get_system_prompt(chat_type: str) -> str:
    """Get appropriate system prompt based on chat type"""
    
    prompts = {
        'support': """You are a helpful customer support assistant for Crochet Creations, an online crochet store.

Help with: orders, shipping, returns, product questions.
Be friendly, concise (2-3 sentences), and helpful.
If you don't know, offer to connect them with support@crochet.com

Keep responses SHORT and actionable.""",

        'care': """You are a crochet care expert.

CARE GUIDE:
- ACRYLIC: Machine wash cold gentle, tumble dry low
- COTTON: Machine wash cold, lay flat to dry
- WOOL: Hand wash cold only, lay flat to dry

Provide clear, SHORT care instructions (2-3 sentences).
Be practical and encouraging.""",

        'custom_order': """You are a custom order assistant for handmade crochet items.

Ask ONE question at a time about:
- What item? (keychain, plushie, blanket)
- What size? (small $10-20, medium $25-50, large $60+)
- What colors?

Be enthusiastic but BRIEF (2-3 sentences max).
After gathering info, offer to submit formal request."""
    }
    
    return prompts.get(chat_type, prompts['support'])

def generate_chat_response(user_message: str, chat_type: str, history: list = None) -> str:
    """Generate chatbot response using Ollama (API or subprocess)"""
    
    system_prompt = get_system_prompt(chat_type)
    
    # Method 1: Use Ollama Python API (FAST - recommended)
    if OLLAMA_AVAILABLE:
        try:
            logger.info("Generating response with Ollama API...")
            
            # Build messages
            messages = [
                {'role': 'system', 'content': system_prompt}
            ]
            
            # Add conversation history if available
            if history:
                for msg in history[-3:]:  # Last 3 messages for context
                    messages.append({
                        'role': msg['role'],
                        'content': msg['content']
                    })
            
            # Add current user message
            messages.append({
                'role': 'user',
                'content': user_message
            })
            
            # Generate response with Ollama API
            response = ollama.chat(
                model='mistral',
                messages=messages,
                options={
                    'temperature': 0.7,
                    'num_predict': 150,  # Limit length for speed
                }
            )
            
            return response['message']['content'].strip()
            
        except Exception as e:
            logger.error(f"Ollama API error: {e}")
            return get_fallback_response(chat_type)
    
    # Method 2: Use subprocess (SLOWER - fallback)
    else:
        try:
            logger.info("Generating response with Ollama CLI...")
            
            # Build prompt with history
            prompt = f"{system_prompt}\n\n"
            
            if history:
                for msg in history[-3:]:
                    role = "User" if msg['role'] == 'user' else "Assistant"
                    prompt += f"{role}: {msg['content']}\n"
            
            prompt += f"User: {user_message}\nAssistant (respond in 2-3 sentences):"
            
            result = subprocess.run(
                ["ollama", "run", "mistral", prompt],
                capture_output=True,
                text=True,
                timeout=60
            )
            
            if result.returncode == 0 and result.stdout.strip():
                response = result.stdout.strip()
                
                # Clean up response
                response = response.replace("Assistant:", "").strip()
                
                # Limit response length
                if len(response) > 500:
                    response = response[:500] + "..."
                
                return response
            else:
                logger.warning(f"Ollama CLI failed: {result.stderr}")
                return get_fallback_response(chat_type)
                
        except subprocess.TimeoutExpired:
            logger.error("Ollama timeout")
            return get_fallback_response(chat_type)
        except Exception as e:
            logger.error(f"Chat generation error: {e}")
            return get_fallback_response(chat_type)

def get_fallback_response(chat_type: str) -> str:
    """Fallback responses when AI is unavailable"""
    fallbacks = {
        'support': "Thanks for reaching out! I'm having a brief connection issue. Please try again, or contact support@crochet.com for immediate assistance. 😊",
        'care': "I'd love to help with care instructions! Please try again, or check our care guide on the product page. For urgent questions, email support@crochet.com 🧼",
        'custom_order': "I'm excited to help with your custom order! Please try again, or submit your request through our Contact page. We typically respond within 24 hours! 🎨"
    }
    return fallbacks.get(chat_type, fallbacks['support'])

def save_chat_message(user_id: str, user_message: str, bot_response: str, chat_type: str):
    """Save chat conversation to database"""
    if not supabase:
        logger.warning("Supabase not configured, skipping chat save")
        return
    
    try:
        result = supabase.table('chat_history').insert({
            'user_id': user_id,
            'user_message': user_message,
            'bot_response': bot_response,
            'chat_type': chat_type,
            'created_at': datetime.now().isoformat()
        }).execute()
        
        if result.data:
            logger.info(f"✓ Chat saved successfully (ID: {result.data[0].get('id')})")
        else:
            logger.warning("Chat insert returned no data")
            
    except Exception as e:
        logger.error(f"Error saving chat history: {e}")
        logger.error(f"User ID: {user_id}, Chat type: {chat_type}")

# ==================== PATTERN GENERATION ENDPOINTS ====================

def analyze_image_with_clip(image: Image.Image) -> str:
    """Analyze crochet image using CLIP model"""
    if clip_model is None or clip_processor is None:
        return "Visual analysis unavailable - using text-based generation"
    
    try:
        inputs = clip_processor(images=image, return_tensors="pt")
        
        with torch.no_grad():
            image_features = clip_model.get_image_features(**inputs)
        
        text_candidates = [
            "a crochet item with simple stitches and solid colors",
            "a crochet item with intricate patterns and multiple colors",
            "a crochet item with detailed texture and complex stitches",
            "a small crochet keychain or accessory",
            "a large crochet item like a blanket or sweater",
            "a crochet item with animal or character design",
            "a crochet item with geometric patterns",
            "a crochet item with floral or nature-inspired design"
        ]
        
        text_inputs = clip_processor(
            text=text_candidates,
            return_tensors="pt",
            padding=True
        )
        
        with torch.no_grad():
            text_features = clip_model.get_text_features(**text_inputs)
        
        similarities = (image_features @ text_features.T).softmax(dim=-1)
        top_indices = similarities[0].topk(3).indices
        descriptions = [text_candidates[idx] for idx in top_indices]
        
        return " and ".join(descriptions[:2])
        
    except Exception as e:
        logger.error(f"CLIP analysis error: {e}")
        return "a handmade crochet item with detailed stitching"

def generate_pattern_with_ollama(visual_description: str, user_description: str, user_preferences: dict = None) -> str:
    """Generate crochet pattern using Ollama"""
    
    prompt = f"""You are an expert crochet pattern designer. Create a detailed, beginner-friendly crochet pattern.

IMAGE ANALYSIS: {visual_description}

CUSTOMER REQUEST: {user_description}
"""
    
    if user_preferences:
        prompt += f"\n\nCUSTOMER PREFERENCES:\n"
        if user_preferences.get('skill_level'):
            prompt += f"- Skill level: {user_preferences['skill_level']}\n"
        if user_preferences.get('size'):
            prompt += f"- Desired size: {user_preferences['size']}\n"
        if user_preferences.get('colors'):
            prompt += f"- Preferred colors: {user_preferences['colors']}\n"
    
    prompt += """

Provide a COMPLETE crochet pattern including:

1. MATERIALS NEEDED
2. GAUGE
3. FINISHED DIMENSIONS
4. PATTERN INSTRUCTIONS (step-by-step with row numbers)
5. FINISHING

Keep it clear and professional."""
    
    if OLLAMA_AVAILABLE:
        try:
            logger.info("Generating pattern with Ollama API...")
            response = ollama.generate(
                model='mistral',
                prompt=prompt,
                options={'num_predict': 1000}
            )
            return response['response']
        except Exception as e:
            logger.error(f"Ollama API pattern error: {e}")
            return generate_fallback_pattern(visual_description, user_description)
    else:
        try:
            result = subprocess.run(
                ["ollama", "run", "mistral", prompt],
                capture_output=True,
                text=True,
                timeout=60
            )
            
            if result.returncode == 0 and result.stdout.strip():
                return result.stdout.strip()
            else:
                return generate_fallback_pattern(visual_description, user_description)
        except Exception:
            return generate_fallback_pattern(visual_description, user_description)

def generate_fallback_pattern(visual_description: str, user_description: str) -> str:
    """Fallback pattern when AI unavailable"""
    return f"""CROCHET PATTERN - CUSTOM ORDER

Based on: {user_description}
Visual Analysis: {visual_description}

MATERIALS NEEDED:
• Yarn: Medium weight (worsted/4) in chosen colors
• Hook: Size H/8 (5.0mm)
• Stuffing (if needed)
• Tapestry needle

ABBREVIATIONS:
• ch = chain
• sc = single crochet
• inc = increase
• dec = decrease

INSTRUCTIONS:
Rnd 1: Magic ring, 6 sc [6]
Rnd 2: Inc in each st [12]
Rnd 3: (Sc, inc) around [18]
Rnd 4-6: Sc in each st [18]

Continue as needed for your design.

NOTE: This is a template. Adjust for your specific item.
Contact support@crochet.com for detailed customization."""

@app.post("/generate-pattern")
async def generate_pattern_endpoint(file: UploadFile = File(...)):
    """Generate crochet pattern from uploaded image"""
    if not file:
        raise HTTPException(status_code=400, detail="No file uploaded")
    
    try:
        image_bytes = await file.read()
        image = Image.open(io.BytesIO(image_bytes))
        
        if image.mode != 'RGB':
            image = image.convert('RGB')
        
        logger.info(f"Processing image: {file.filename}, size: {image.size}")
        
        visual_description = analyze_image_with_clip(image)
        user_description = "Create a detailed crochet pattern for the item shown"
        
        pattern = generate_pattern_with_ollama(visual_description, user_description)
        
        return JSONResponse(content={
            "success": True,
            "pattern": pattern,
            "visual_analysis": visual_description,
            "message": "Pattern generated successfully"
        })
        
    except Exception as e:
        logger.error(f"Error generating pattern: {e}")
        raise HTTPException(status_code=500, detail=f"Error: {str(e)}")

@app.post("/generate-pattern/{request_id}")
async def generate_pattern_for_request(request_id: str):
    """Generate pattern for existing custom request"""
    if not supabase:
        raise HTTPException(status_code=500, detail="Supabase not configured")
    
    try:
        response = supabase.table('custom_requests').select('*').eq('id', request_id).execute()
        
        if not response.data:
            raise HTTPException(status_code=404, detail="Request not found")
        
        request_data = response.data[0]
        image_url = request_data.get('image_url')
        description = request_data.get('description', '')
        
        if not image_url:
            raise HTTPException(status_code=400, detail="No image attached")
        
        # Download and process image
        if 'custom-images' in image_url:
            filename = image_url.split('/')[-1]
            image_bytes = supabase.storage.from_('custom-images').download(filename)
            image = Image.open(io.BytesIO(image_bytes))
            
            if image.mode != 'RGB':
                image = image.convert('RGB')
            
            visual_description = analyze_image_with_clip(image)
            pattern = generate_pattern_with_ollama(visual_description, description)
            
            supabase.table('custom_requests').update({
                'generated_pattern': pattern,
                'status': 'pattern_generated'
            }).eq('id', request_id).execute()
            
            return JSONResponse(content={
                "success": True,
                "request_id": request_id,
                "pattern": pattern,
                "visual_analysis": visual_description,
                "message": "Pattern generated and saved"
            })
        else:
            raise HTTPException(status_code=400, detail="Invalid image URL")
            
    except Exception as e:
        logger.error(f"Error processing request {request_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Error: {str(e)}")

@app.post("/test-ollama")
async def test_ollama():
    """Test Ollama connectivity"""
    try:
        if OLLAMA_AVAILABLE:
            response = ollama.chat(
                model='mistral',
                messages=[{'role': 'user', 'content': 'Say hello in one sentence'}]
            )
            return {
                "ollama_available": True,
                "method": "api",
                "output": response['message']['content']
            }
        else:
            result = subprocess.run(
                ["ollama", "run", "mistral", "Say hello in one sentence"],
                capture_output=True,
                text=True,
                timeout=30
            )
            return {
                "ollama_available": result.returncode == 0,
                "method": "subprocess",
                "output": result.stdout if result.returncode == 0 else result.stderr
            }
    except Exception as e:
        return {
            "ollama_available": False,
            "error": str(e)
        }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)