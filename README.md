# Activate and run the backend main.py 
Desktop/crochet/backend/
python3 -m venv venv
source venv/bin/activate
/Desktop/crochet/backend$ python -m uvicorn main:app --reload

# To install mistral and set up ollama
Desktop/crochet/
curl -fsSL https://ollama.com/install.sh | sh
ollama pull mistral

# Just for checking requirements installation
python -c "from supabase import create_client; print('OK')"
pip check => No broken requirements found





