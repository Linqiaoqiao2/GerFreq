#!/usr/bin/env python3
"""
Simple script to test if the API is running correctly
"""
import requests
import sys

API_BASE = "http://localhost:8000/api"

def test_api():
    print("Testing GerFreq API...")
    print("=" * 50)
    
    # Test 1: Root endpoint
    print("\n1. Testing root endpoint...")
    try:
        response = requests.get("http://localhost:8000/")
        print(f"   Status: {response.status_code}")
        print(f"   Response: {response.json()}")
    except requests.exceptions.ConnectionError:
        print("   ❌ ERROR: Cannot connect to backend!")
        print("   Make sure the backend is running:")
        print("   cd backend && python3 -m uvicorn main:app --reload")
        return False
    except Exception as e:
        print(f"   ❌ ERROR: {e}")
        return False
    
    # Test 2: Get words
    print("\n2. Testing /api/words endpoint...")
    try:
        response = requests.get(f"{API_BASE}/words")
        print(f"   Status: {response.status_code}")
        words = response.json()
        print(f"   Found {len(words)} words")
        if len(words) > 0:
            print(f"   Sample words: {list(words.keys())[:5]}")
    except Exception as e:
        print(f"   ❌ ERROR: {e}")
        return False
    
    # Test 3: Word frequency (single)
    print("\n3. Testing /api/wordfreq/{word} endpoint...")
    try:
        response = requests.get(f"{API_BASE}/wordfreq/Haus?lang=de")
        print(f"   Status: {response.status_code}")
        data = response.json()
        print(f"   Word: {data.get('word')}")
        print(f"   Frequency: {data.get('frequency_per_million')}/million")
        print(f"   Category: {data.get('category')}")
    except Exception as e:
        print(f"   ❌ ERROR: {e}")
        return False
    
    # Test 4: Word frequency (batch)
    print("\n4. Testing /api/wordfreq/batch endpoint...")
    try:
        test_words = ["Haus", "Katze", "Hund"]
        response = requests.get(
            f"{API_BASE}/wordfreq/batch",
            params={"words": ",".join(test_words), "lang": "de"}
        )
        print(f"   Status: {response.status_code}")
        data = response.json()
        print(f"   Processed {data.get('count')} words")
        for result in data.get('results', [])[:3]:
            print(f"   - {result.get('word')}: {result.get('frequency_per_million')}/million")
    except Exception as e:
        print(f"   ❌ ERROR: {e}")
        return False
    
    print("\n" + "=" * 50)
    print("✅ All tests passed! API is working correctly.")
    return True

if __name__ == "__main__":
    success = test_api()
    sys.exit(0 if success else 1)

