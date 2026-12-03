"""Tests for recommendation endpoints of the AI Service."""
import json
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


class TestRecommendation:
    """Test suite for recommendation-related endpoints."""

    def test_health_check(self, client):
        """GET /health should return service status."""
        response = client.get('/health')
        assert response.status_code == 200
        data = response.json()
        assert 'status' in data
        assert data['status'] == 'healthy'

    def test_recommendations_returns_list(self, client):
        """POST /recommendations should return a list of recommendations."""
        response = client.post('/recommendations', json={'limit': 4})
        assert response.status_code == 200
        data = response.json()
        assert 'recommendations' in data
        assert isinstance(data['recommendations'], list)

    def test_recommendations_accepts_user_id(self, client):
        """POST /recommendations should accept optional user_id parameter."""
        response = client.post('/recommendations', json={'user_id': 1, 'limit': 4})
        assert response.status_code == 200

    def test_recommendations_handles_invalid_limit(self, client):
        """POST /recommendations should handle invalid limit gracefully."""
        response = client.post('/recommendations', json={'limit': -1})
        # FastAPI validates and may return 422 for invalid input
        assert response.status_code in (200, 422)

    def test_sentiment_analysis_returns_prediction(self, client):
        """POST /sentiment should return sentiment prediction."""
        payload = {'text': 'This product is amazing! I love it.'}
        response = client.post('/sentiment', json=payload)
        assert response.status_code == 200
        data = response.json()
        assert 'sentiment' in data
        assert 'score' in data

    def test_sentiment_analysis_empty_text(self, client):
        """POST /sentiment with empty text should return 200 with neutral."""
        payload = {'text': ''}
        response = client.post('/sentiment', json=payload)
        assert response.status_code == 200
        data = response.json()
        assert 'sentiment' in data

    def test_pricing_returns_prediction(self, client):
        """POST /pricing should return predicted price."""
        payload = {
            'prod_id': 1,
            'base_price': 99.99,
            'market_factors': {'competitor_price': 95.0, 'demand_level': 0.5}
        }
        response = client.post('/pricing', json=payload)
        assert response.status_code == 200
        data = response.json()
        assert 'suggested_price' in data
        assert 'confidence' in data
        assert 'factors_considered' in data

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

    def test_trending_products(self, client):
        """GET /trending should return trending products."""
        response = client.get('/trending?limit=5')
        assert response.status_code == 200
        data = response.json()
        assert 'recommendations' in data
        assert isinstance(data['recommendations'], list)