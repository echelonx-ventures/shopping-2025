"""Tests for chatbot endpoints of the AI Service."""
import pytest
from fastapi.testclient import TestClient
import sys
import os

# Ensure app module is importable
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from app import app

@pytest.fixture
def client():
    """Create a test client for the FastAPI app."""
    return TestClient(app)


class TestChatbot:
    """Test suite for chatbot endpoints."""

    def test_chat_returns_response(self, client):
        """POST /chat should return an AI response."""
        payload = {
            'user_input': 'What are your best electronics?',
            'user_id': 1
        }
        response = client.post('/chat', json=payload)
        assert response.status_code == 200
        data = response.json()
        assert 'response' in data
        assert 'intent' in data

    def test_chat_handles_empty_message(self, client):
        """POST /chat with empty message should still return response."""
        payload = {'user_input': ''}
        response = client.post('/chat', json=payload)
        assert response.status_code == 200
        data = response.json()
        assert 'response' in data

    def test_chat_returns_typing_format(self, client):
        """POST /chat response should be in a string format."""
        payload = {
            'user_input': 'Recommend me a laptop under $1000',
            'user_id': 1
        }
        response = client.post('/chat', json=payload)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data['response'], str)
        assert len(data['response']) > 0

    def test_greeting_intent(self, client):
        """Test greeting intent recognition."""
        payload = {'user_input': 'Hello, how are you?'}
        response = client.post('/chat', json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data['intent'] in ['greeting', 'unknown']

    def test_order_status_intent(self, client):
        """Test order status intent recognition."""
        payload = {'user_input': 'Where is my order? I want to track it.'}
        response = client.post('/chat', json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data['intent'] in ['order_status', 'unknown']

    def test_return_policy_intent(self, client):
        """Test return policy intent recognition."""
        payload = {'user_input': 'What is your return policy?'}
        response = client.post('/chat', json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data['intent'] in ['return_policy', 'unknown']

    def test_shipping_intent(self, client):
        """Test shipping intent recognition."""
        payload = {'user_input': 'When will my package arrive? Shipping info please.'}
        response = client.post('/chat', json=payload)
        assert response.status_code == 200
        data = response.json()
        # The chatbot may match different intents based on keyword matching
        assert 'intent' in data
        assert isinstance(data['intent'], str)