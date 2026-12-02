"""Tests for recommendation endpoints of the AI Service."""
import json
import pytest
from app import app

@pytest.fixture
def client():
    """Create a test client for the FastAPI app."""
    app.config['TESTING'] = True
    with app.test_client() as client:
        yield client


class TestRecommendation:
    """Test suite for recommendation-related endpoints."""

    def test_health_check(self, client):
        """GET /health should return service status."""
        response = client.get('/health')
        assert response.status_code == 200
        data = json.loads(response.data)
        assert 'status' in data

    def test_recommendations_returns_list(self, client):
        """GET /api/recommendations should return a list of recommendations."""
        response = client.get('/api/recommendations?limit=4')
        assert response.status_code == 200
        data = json.loads(response.data)
        assert 'recommendations' in data
        assert isinstance(data['recommendations'], list)

    def test_recommendations_accepts_user_id(self, client):
        """GET /api/recommendations should accept optional user_id parameter."""
        response = client.get('/api/recommendations?user_id=1&limit=4')
        assert response.status_code == 200

    def test_recommendations_handles_invalid_limit(self, client):
        """GET /api/recommendations should handle invalid limit gracefully."""
        response = client.get('/api/recommendations?limit=-1')
        # Should either return 200 with default limit or 400
        assert response.status_code in (200, 400)

    def test_sentiment_analysis_returns_prediction(self, client):
        """POST /api/sentiment should return sentiment prediction."""
        payload = {'text': 'This product is amazing! I love it.'}
        response = client.post(
            '/api/sentiment',
            data=json.dumps(payload),
            content_type='application/json'
        )
        assert response.status_code == 200
        data = json.loads(response.data)
        assert 'sentiment' in data or 'label' in data or 'prediction' in data

    def test_sentiment_analysis_empty_text(self, client):
        """POST /api/sentiment with empty text should return 400."""
        payload = {'text': ''}
        response = client.post(
            '/api/sentiment',
            data=json.dumps(payload),
            content_type='application/json'
        )
        assert response.status_code == 400

    def test_pricing_returns_prediction(self, client):
        """POST /api/pricing should return predicted price."""
        payload = {
            'category_id': 1,
            'features': {'brand': 'Apple', 'memory': '128GB'}
        }
        response = client.post(
            '/api/pricing',
            data=json.dumps(payload),
            content_type='application/json'
        )
        assert response.status_code == 200
        data = json.loads(response.data)
        assert 'predicted_price' in data or 'price' in data