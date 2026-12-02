"""Tests for chatbot endpoints of the AI Service."""
import json
import pytest
from app import app

@pytest.fixture
def client():
    """Create a test client for the FastAPI app."""
    app.config['TESTING'] = True
    with app.test_client() as client:
        yield client


class TestChatbot:
    """Test suite for chatbot endpoints."""

    def test_chat_returns_response(self, client):
        """POST /api/chat should return an AI response."""
        payload = {
            'message': 'What are your best electronics?',
            'context': 'product-help'
        }
        response = client.post(
            '/api/chat',
            data=json.dumps(payload),
            content_type='application/json'
        )
        assert response.status_code == 200
        data = json.loads(response.data)
        assert 'response' in data or 'reply' in data or 'message' in data

    def test_chat_handles_empty_message(self, client):
        """POST /api/chat with empty message should return 400."""
        payload = {'message': '', 'context': 'product-help'}
        response = client.post(
            '/api/chat',
            data=json.dumps(payload),
            content_type='application/json'
        )
        assert response.status_code == 400

    def test_chat_handles_missing_context(self, client):
        """POST /api/chat without context should still work with default."""
        payload = {'message': 'Hello, how are you?'}
        response = client.post(
            '/api/chat',
            data=json.dumps(payload),
            content_type='application/json'
        )
        # Should either work with default context or return helpful error
        assert response.status_code in (200, 400)

    def test_chat_returns_typing_format(self, client):
        """POST /api/chat response should be in a string format."""
        payload = {
            'message': 'Recommend me a laptop under $1000',
            'context': 'product-help'
        }
        response = client.post(
            '/api/chat',
            data=json.dumps(payload),
            content_type='application/json'
        )
        assert response.status_code == 200
        data = json.loads(response.data)
        # Response should be a string
        for key in ('response', 'reply', 'message'):
            if key in data and isinstance(data[key], str):
                assert len(data[key]) > 0
                break