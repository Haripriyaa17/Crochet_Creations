# Test Supabase Connection and Chat History Saving
# Run this to diagnose the issue

import asyncio
from supabase import create_client
from datetime import datetime
import os
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv('SUPABASE_URL')
SUPABASE_KEY = os.getenv('SUPABASE_KEY')

print("🔍 Diagnosing Supabase Chat History Issue...\n")

# Test 1: Check credentials
print("Test 1: Checking Supabase Credentials")
print(f"URL: {SUPABASE_URL}")
print(f"Key: {'✓ Present' if SUPABASE_KEY else '✗ Missing'}")
print()

if not SUPABASE_URL or not SUPABASE_KEY:
    print("❌ Supabase credentials missing in .env file")
    exit(1)

# Test 2: Connect to Supabase
print("Test 2: Connecting to Supabase")
try:
    supabase = create_client(SUPABASE_URL, SUPABASE_KEY)
    print("✓ Connected successfully")
except Exception as e:
    print(f"✗ Connection failed: {e}")
    exit(1)
print()

# Test 3: Check if chat_history table exists
print("Test 3: Checking if chat_history table exists")
try:
    result = supabase.table('chat_history').select('*').limit(1).execute()
    print(f"✓ Table exists (found {len(result.data)} rows)")
except Exception as e:
    print(f"✗ Table doesn't exist or error: {e}")
    print("\n⚠️  You need to create the table using chat_history_schema.sql")
    exit(1)
print()

# Test 4: Try to insert a test chat
print("Test 4: Attempting to insert test chat message")
try:
    test_data = {
        'user_id': '00000000-0000-0000-0000-000000000000',  # Test UUID
        'user_message': 'Test message',
        'bot_response': 'Test response',
        'chat_type': 'support',
        'created_at': datetime.now().isoformat()
    }
    
    result = supabase.table('chat_history').insert(test_data).execute()
    
    if result.data:
        print("✓ Insert successful!")
        print(f"   Inserted ID: {result.data[0].get('id')}")
        
        # Clean up test data
        supabase.table('chat_history').delete().eq('user_message', 'Test message').execute()
        print("✓ Test data cleaned up")
    else:
        print("✗ Insert returned no data")
        
except Exception as e:
    print(f"✗ Insert failed: {e}")
    print("\n⚠️  Possible issues:")
    print("   - RLS policies might be blocking inserts")
    print("   - user_id might not match an existing user")
    print("   - Table structure might be incorrect")
print()

# Test 5: Check RLS policies
print("Test 5: Checking RLS (Row Level Security) status")
print("   Go to Supabase Dashboard → Authentication → Policies")
print("   Ensure policies allow INSERT for authenticated users")
print()

# Test 6: Test with actual auth user
print("Test 6: Testing with authenticated user")
print("   To properly test, you need to:")
print("   1. Be logged in on the frontend")
print("   2. User ID must be passed to backend")
print("   3. Check backend logs for 'Saving chat to database'")
print()

print("=" * 60)
print("DIAGNOSIS COMPLETE")
print("=" * 60)