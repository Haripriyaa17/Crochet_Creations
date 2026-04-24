from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from supabase import create_client
from dotenv import load_dotenv
import os
from PIL import Image
import io
import subprocess
from transformers import CLIPProcessor, CLIPModel
import torch

load_dotenv()
supabase = create_client(os.getenv('SUPABASE_URL'), os.getenv('SUPABASE_KEY'))

app = FastAPI()

# CORS for frontend
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# Load CLIP once
clip_model = CLIPModel.from_pretrained("openai/clip-vit-base-patch32")
clip_processor = CLIPProcessor.from_pretrained("openai/clip-vit-base-patch32")

@app.post("/generate-pattern/{request_id}")
async def generate_pattern(request_id: str):
    # Fetch request from Supabase
    response = supabase.table('custom_requests').select('*').eq('id', request_id).single().execute()
    if not response.data:
        return {"error": "Request not found"}

    image_path = response.data['image_url']
    desc = response.data['description']

    # Download image from Storage
    download = supabase.storage.from_('custom-images').download(image_path)
    image_bytes = io.BytesIO(download)
    image = Image.open(image_bytes)

    # CLIP: Generate visual description
    inputs = clip_processor(images=image, return_tensors="pt")
    with torch.no_grad():
        features = clip_model.get_image_features(**inputs)
    # Simple feature-to-text (or use more advanced; here mock a prompt)
    visual_prompt = "A crochet item with intricate stitches, pastel colors, bunny shape"  # Replace with real CLIP text gen if needed

    # Full prompt for Ollama
    full_prompt = f"""
    Based on this image description: {visual_prompt}
    And user description: {desc}
    Generate a step-by-step crochet pattern. Include:
    - Materials (yarn type, hook size)
    - Stitches (chain, single crochet, etc.)
    - Rows/repeats
    - Assembly instructions
    Make it beginner-friendly and elegant.
    """

    # Call Ollama (Mistral)
    result = subprocess.run(
        ["ollama", "run", "mistral", full_prompt],
        capture_output=True,
        text=True
    )
    pattern = result.stdout.strip()

    # Save back to Supabase
    supabase.table('custom_requests').update({'generated_pattern': pattern}).eq('id', request_id).execute()

    return {"pattern": pattern}