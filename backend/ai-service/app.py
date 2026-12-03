# AI/ML Service for AI-Powered E-Commerce Platform
# Built with Python and FastAPI

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Optional
import pandas as pd
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.decomposition import TruncatedSVD
import json
import random
import os
import logging
from datetime import datetime, timedelta
from contextlib import asynccontextmanager

# Import provider infrastructure
from providers import (
    initialize_service_providers,
    get_required_provider,
    shutdown_service_providers,
    health_check_all,
    MySQLProvider
)

# Create FastAPI app with lifespan for initialization/shutdown
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("[AI Service] Starting service initialization...")
    try:
        await initialize_service_providers(
            service_name="ai-service",
            required_providers=["mysql"],
            custom_configs={
                "mysql": {
                    "host": os.getenv("DB_HOST", "localhost"),
                    "port": int(os.getenv("DB_PORT", "3306")),
                    "user": os.getenv("DB_USER", "root"),
                    "password": os.getenv("DB_PASSWORD", ""),
                    "database": os.getenv("DB_NAME", "ecommerce_platform"),
                    "connection_limit": int(os.getenv("DB_CONNECTION_LIMIT", "10")),
                    "timezone": os.getenv("DB_TIMEZONE", "UTC"),
                    "ssl": os.getenv("DB_SSL", "false").lower() == "true",
                }
            }
        )
        logger.info("[AI Service] Service initialized successfully")
    except Exception as e:
        logger.error(f"[AI Service] Failed to initialize service: {e}")
        # In test environment, allow startup without DB
        if os.getenv("NODE_ENV") == "test" or os.getenv("PYTEST_CURRENT_TEST"):
            logger.warning("[AI Service] Running in test mode without database")
        else:
            raise

    yield

    # Shutdown
    logger.info("[AI Service] Shutting down...")
    try:
        await shutdown_service_providers()
        logger.info("[AI Service] Shutdown complete")
    except Exception as e:
        logger.error(f"[AI Service] Shutdown error: {e}")

# Create FastAPI app
app = FastAPI(
    title="AI/ML Service for E-Commerce Platform",
    version="1.0.0",
    lifespan=lifespan
)

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Add CORS middleware
ALLOWED_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:3001,http://localhost:5000,https://easyshop.echelonxventures.org").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic models
class RecommendationRequest(BaseModel):
    user_id: Optional[int] = None
    session_id: Optional[str] = None
    limit: int = 10

class RecommendationResponse(BaseModel):
    recommendations: List[Dict]

class ChatRequest(BaseModel):
    user_input: str
    user_id: Optional[int] = None
    session_id: Optional[str] = None

class ChatResponse(BaseModel):
    response: str
    intent: str

class PricingRequest(BaseModel):
    prod_id: int
    base_price: float
    market_factors: Dict

class PricingResponse(BaseModel):
    suggested_price: float
    confidence: float
    factors_considered: List[str]

class SentimentRequest(BaseModel):
    text: str

class SentimentResponse(BaseModel):
    sentiment: str
    score: float

# Database helper using ProviderRegistry
async def get_db_provider() -> MySQLProvider:
    """Get the MySQL provider from the registry"""
    try:
        provider = await get_required_provider("mysql")
        return provider
    except Exception as e:
        logger.error(f"Database provider not available: {e}")
        raise HTTPException(status_code=503, detail="Database service unavailable")

async def execute_query(query: str, params: tuple = ()) -> List[Dict]:
    """Execute a query and return results"""
    provider = await get_db_provider()
    return await provider.execute_query(query, params)

async def execute_query_one(query: str, params: tuple = ()) -> Optional[Dict]:
    """Execute a query and return a single result"""
    provider = await get_db_provider()
    return await provider.execute_query_one(query, params)

async def execute_update(query: str, params: tuple = ()) -> int:
    """Execute an update/insert/delete query"""
    provider = await get_db_provider()
    return await provider.execute_update(query, params)

# Mock recommendation engine
class RecommendationEngine:
    def __init__(self):
        self.products_df = None
        self.user_item_matrix = None
        self.content_similarity_matrix = None
        self.svd_model = None
        self._loaded = False

    async def load_data(self):
        """Load product and interaction data from database"""
        if self._loaded:
            return

        try:
            # Load products data
            products_query = """
                SELECT prod_id, name, description, category_id, brand, price, rating, num_reviews
                FROM products
                WHERE is_active = TRUE AND is_deleted = FALSE
            """
            products_data = await execute_query(products_query)
            self.products_df = pd.DataFrame(products_data) if products_data else pd.DataFrame()

            # Load user interaction data (views, purchases, ratings)
            interactions_query = """
                SELECT user_id, prod_id, rating as interaction_score
                FROM reviews WHERE is_approved = TRUE
                UNION ALL
                SELECT user_id, prod_id, 1 as interaction_score
                FROM cart WHERE added_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
                UNION ALL
                SELECT user_id, prod_id, 2 as interaction_score
                FROM order_items oi
                JOIN orders o ON oi.order_id = o.order_id
                WHERE o.order_status = 'delivered'
            """
            interactions_data = await execute_query(interactions_query)

            if interactions_data:
                interactions_df = pd.DataFrame(interactions_data)

                # Create user-item matrix
                self.user_item_matrix = interactions_df.pivot_table(
                    index='user_id',
                    columns='prod_id',
                    values='interaction_score',
                    fill_value=0
                )

            self._loaded = True
            logger.info(f"RecommendationEngine loaded: {len(self.products_df)} products")

        except Exception as e:
            logger.error(f"Failed to load recommendation data: {e}")
            # Create empty dataframes as fallback
            self.products_df = pd.DataFrame()
            self.user_item_matrix = pd.DataFrame()
            self._loaded = True

    async def get_collaborative_filtering_recommendations(self, user_id: int, limit: int = 10) -> List[Dict]:
        """Generate recommendations based on user's past behavior and similar users"""
        if not self._loaded:
            await self.load_data()

        if self.user_item_matrix is None or self.user_item_matrix.empty or user_id not in self.user_item_matrix.index:
            return []

        user_vector = self.user_item_matrix.loc[user_id].values
        user_item_matrix_values = self.user_item_matrix.values

        # Calculate user similarity using cosine similarity
        user_similarities = cosine_similarity([user_vector], user_item_matrix_values)[0]

        # Get top similar users (excluding the user themselves)
        similar_users_indices = np.argsort(user_similarities)[::-1][1:11]  # Top 10 similar users

        # Get products rated by similar users that the current user hasn't interacted with
        recommendations = {}
        for user_idx in similar_users_indices:
            similar_user_id = self.user_item_matrix.index[user_idx]
            similar_user_vector = self.user_item_matrix.loc[similar_user_id]

            # Only consider products the current user hasn't interacted with
            for prod_id in similar_user_vector.index:
                if user_vector[self.user_item_matrix.columns.get_loc(prod_id)] == 0:  # Not interacted yet
                    if prod_id not in recommendations:
                        recommendations[prod_id] = 0
                    recommendations[prod_id] += similar_user_vector[prod_id] * user_similarities[user_idx]

        # Sort by score and return top recommendations
        sorted_recommendations = sorted(recommendations.items(), key=lambda x: x[1], reverse=True)[:limit]

        # Get product details
        result = []
        for prod_id, score in sorted_recommendations:
            if self.products_df is not None and not self.products_df.empty:
                product_match = self.products_df[self.products_df['prod_id'] == prod_id]
                if not product_match.empty:
                    product = product_match.iloc[0]
                    result.append({
                        'prod_id': int(product['prod_id']),
                        'name': product['name'],
                        'price': float(product['price']),
                        'score': float(score),
                        'reason': 'Users with similar preferences bought this'
                    })

        return result

    async def get_content_based_recommendations(self, user_id: int, limit: int = 10) -> List[Dict]:
        """Generate recommendations based on product similarity"""
        if not self._loaded:
            await self.load_data()

        if self.products_df is None or self.products_df.empty:
            return []

        # Get user's purchased products to determine preferences
        query = """
            SELECT p.prod_id, p.name, p.description, p.category_id, p.brand, p.price
            FROM order_items oi
            JOIN orders o ON oi.order_id = o.order_id
            JOIN products p ON oi.prod_id = p.prod_id
            WHERE o.user_id = %s AND o.order_status = 'delivered'
            ORDER BY oi.created_at DESC LIMIT 5
        """
        user_products = await execute_query(query, (user_id,))

        if not user_products:
            # If no purchase history, return trending products
            return await self.get_trending_products(limit)

        # Calculate content similarity based on descriptions and categories
        user_pref_categories = [p['category_id'] for p in user_products if p.get('category_id')]
        user_pref_brands = [p['brand'] for p in user_products if p.get('brand')]

        # Find products in similar categories or brands
        similar_products = self.products_df[
            (self.products_df['category_id'].isin(user_pref_categories)) |
            (self.products_df['brand'].isin(user_pref_brands))
        ]

        # Remove products user has already purchased
        purchased_prod_ids = [p['prod_id'] for p in user_products]
        similar_products = similar_products[
            ~similar_products['prod_id'].isin(purchased_prod_ids)
        ]

        # Sort by rating and return top recommendations
        similar_products = similar_products.sort_values('rating', ascending=False).head(limit)

        result = []
        for _, product in similar_products.iterrows():
            result.append({
                'prod_id': int(product['prod_id']),
                'name': product['name'],
                'price': float(product['price']),
                'score': float(product['rating']) if pd.notna(product.get('rating')) else 0,
                'reason': 'Based on your preferences'
            })

        return result

    async def get_trending_products(self, limit: int = 10) -> List[Dict]:
        """Get currently trending products"""
        query = """
            SELECT p.prod_id, p.name, p.price, p.rating,
                   COUNT(oi.order_id) as purchase_count
            FROM products p
            JOIN order_items oi ON p.prod_id = oi.prod_id
            JOIN orders o ON oi.order_id = o.order_id
            WHERE o.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
              AND o.order_status = 'delivered'
            GROUP BY p.prod_id
            ORDER BY purchase_count DESC, p.rating DESC
            LIMIT %s
        """
        trending_products = await execute_query(query, (limit,))

        result = []
        for product in trending_products:
            result.append({
                'prod_id': int(product['prod_id']),
                'name': product['name'],
                'price': float(product['price']),
                'score': float(product['purchase_count']),
                'reason': 'Trending product'
            })

        return result

    async def get_recommendations(self, user_id: Optional[int] = None, session_id: Optional[str] = None, limit: int = 10) -> List[Dict]:
        """Main method to get recommendations"""
        if user_id:
            # Try collaborative filtering first, fallback to content-based
            collab_recs = await self.get_collaborative_filtering_recommendations(user_id, limit // 2)
            content_recs = await self.get_content_based_recommendations(user_id, limit // 2)

            # Combine and deduplicate recommendations
            all_recs = collab_recs + content_recs
            seen_prod_ids = set()
            unique_recs = []

            for rec in all_recs:
                if rec['prod_id'] not in seen_prod_ids:
                    unique_recs.append(rec)
                    seen_prod_ids.add(rec['prod_id'])

            return unique_recs[:limit]
        else:
            # For guest users or new users, return trending products
            return await self.get_trending_products(limit)

# Initialize recommendation engine lazily
rec_engine = None

def get_rec_engine():
    global rec_engine
    if rec_engine is None:
        try:
            rec_engine = RecommendationEngine()
        except Exception:
            # In test environment without DB, create a minimal engine
            rec_engine = MinimalRecommendationEngine()
    return rec_engine

# Minimal recommendation engine for testing without database
class MinimalRecommendationEngine:
    async def get_recommendations(self, user_id=None, session_id=None, limit=10):
        return []

    async def get_trending_products(self, limit=10):
        return []

# Chatbot service
class SimpleChatbot:
    def __init__(self):
        # Define basic intents and responses
        self.intents = {
            'greeting': {
                'patterns': ['hello', 'hi', 'hey', 'good morning', 'good evening'],
                'responses': [
                    'Hello! How can I help you today?',
                    'Hi there! What can I do for you?',
                    'Hey! How can I assist you?'
                ]
            },
            'product_inquiry': {
                'patterns': ['product', 'item', 'what do you have', 'show me', 'available'],
                'responses': [
                    'We have a wide range of products across multiple categories. You can browse our products page for the best selection.',
                    'I can help you find products. What are you looking for?'
                ]
            },
            'order_status': {
                'patterns': ['order', 'status', 'where is my order', 'track', 'delivery'],
                'responses': [
                    'You can check your order status in your account profile. Do you have your order number?',
                    'I can help track your order. Please log in to your account to see order details.'
                ]
            },
            'return_policy': {
                'patterns': ['return', 'refund', 'exchange', 'policy'],
                'responses': [
                    'We offer a 30-day return policy on most items. Please check our return policy page for details.',
                    'You can return items within 30 days of delivery. Visit our help section for more information.'
                ]
            },
            'shipping': {
                'patterns': ['shipping', 'delivery', 'when', 'arrive'],
                'responses': [
                    'Shipping times vary by location. Standard delivery takes 3-5 business days.',
                    'We offer multiple shipping options. Check shipping information on the product page.'
                ]
            },
            'goodbye': {
                'patterns': ['bye', 'goodbye', 'see you', 'thank you'],
                'responses': [
                    'Thank you for visiting! Feel free to ask if you have more questions.',
                    'Goodbye! Happy shopping!',
                    'See you next time!'
                ]
            }
        }

    def get_response(self, user_input: str) -> tuple[str, str]:
        """Process user input and return response and intent"""
        user_input = user_input.lower()

        # Determine intent based on keywords
        for intent, data in self.intents.items():
            for pattern in data['patterns']:
                if pattern in user_input:
                    response = random.choice(data['responses'])
                    return response, intent

        # Default response if no intent matched
        return "I'm not sure how to help with that. You can ask about products, orders, shipping, or returns.", "unknown"

chatbot = SimpleChatbot()

# Dynamic pricing engine
class DynamicPricingEngine:
    def __init__(self):
        pass

    def calculate_price(self, base_price: float, market_factors: Dict) -> Dict:
        """Calculate dynamic price based on market factors"""
        # Start with base price
        price = base_price
        confidence = 0.8  # Default confidence
        factors = []

        # Apply competition-based pricing (if available)
        if 'competitor_price' in market_factors:
            comp_price = market_factors['competitor_price']
            if comp_price < base_price:
                # Be slightly lower than competitor
                price = comp_price * 0.98
                factors.append('competitor_price')
            else:
                # Stay competitive
                price = base_price * 0.95

            confidence = 0.9

        # Apply demand-based pricing (if available)
        if 'demand_level' in market_factors:
            demand = market_factors['demand_level']  # 0 to 1 scale
            if demand > 0.7:
                # High demand - increase price
                price *= (1 + (demand * 0.1))
                factors.append('demand_level')
            elif demand < 0.3:
                # Low demand - decrease price
                price *= (1 - ((1 - demand) * 0.1))
                factors.append('demand_level')

        # Apply inventory-based pricing
        if 'inventory_level' in market_factors:
            inventory = market_factors['inventory_level']  # 0 to 1 scale
            if inventory < 0.2:  # Low inventory
                price *= 1.05  # Increase price due to scarcity
                factors.append('inventory_level')
            elif inventory > 0.8:  # High inventory
                price *= 0.98  # Slightly decrease to move inventory
                factors.append('inventory_level')

        # Apply time-based pricing (e.g., flash sales, seasonal)
        if 'time_factor' in market_factors:
            time_factor = market_factors['time_factor']  # Multiplier
            price *= time_factor
            factors.append('time_factor')

        # Ensure price doesn't drop too low
        min_price = base_price * 0.7
        if price < min_price:
            price = min_price
        elif price > base_price * 1.5:
            price = base_price * 1.5

        return {
            'suggested_price': round(price, 2),
            'confidence': confidence,
            'factors_considered': factors
        }

pricing_engine = DynamicPricingEngine()

# Sentiment analysis service
class SentimentAnalyzer:
    def __init__(self):
        # This would be a more sophisticated model in production
        # For now, using simple keyword-based analysis
        self.positive_words = {'good', 'great', 'excellent', 'amazing', 'love', 'perfect', 'happy', 'satisfied', 'wonderful', 'fantastic', 'awesome', 'brilliant', 'superb'}
        self.negative_words = {'bad', 'terrible', 'awful', 'hate', 'horrible', 'disappointed', 'poor', 'sad', 'angry', 'frustrated', 'disgusted', 'worst', 'pathetic'}

    def analyze_sentiment(self, text: str) -> Dict:
        """Analyze sentiment of given text"""
        text_lower = text.lower()
        words = text_lower.split()

        positive_count = sum(1 for word in words if word in self.positive_words)
        negative_count = sum(1 for word in words if word in self.negative_words)

        if positive_count > negative_count:
            sentiment = 'positive'
            score = min(positive_count / max(len(words), 1), 1.0)
        elif negative_count > positive_count:
            sentiment = 'negative'
            score = min(negative_count / max(len(words), 1), 1.0)
        else:
            sentiment = 'neutral'
            score = 0.0

        return {
            'sentiment': sentiment,
            'score': round(score, 2)
        }

sentiment_analyzer = SentimentAnalyzer()

# API Endpoints

@app.get("/health")
async def health_check():
    """Health check endpoint with provider status"""
    try:
        health = await health_check_all()
        mysql_health = health.get('mysql')

        # Handle both ProviderHealth dataclass and dict
        if hasattr(mysql_health, 'status'):
            db_status = mysql_health.status
        elif isinstance(mysql_health, dict):
            db_status = mysql_health.get('status', 'unknown')
        else:
            db_status = 'unknown'

        return {
            "status": "healthy" if db_status == 'healthy' else "degraded",
            "service": "AI/ML Service",
            "timestamp": datetime.now(),
            "providers": health
        }
    except Exception as e:
        return {
            "status": "unhealthy",
            "service": "AI/ML Service",
            "timestamp": datetime.now(),
            "error": str(e)
        }

@app.post("/recommendations", response_model=RecommendationResponse)
async def get_recommendations(request: RecommendationRequest):
    """Get product recommendations for a user or session"""
    try:
        engine = get_rec_engine()
        recommendations = await engine.get_recommendations(
            user_id=request.user_id,
            session_id=request.session_id,
            limit=request.limit
        )

        return RecommendationResponse(recommendations=recommendations)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating recommendations: {str(e)}")

@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """Chat with the AI assistant"""
    try:
        response, intent = chatbot.get_response(request.user_input)
        return ChatResponse(response=response, intent=intent)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chat error: {str(e)}")

@app.post("/pricing", response_model=PricingResponse)
async def get_dynamic_pricing(request: PricingRequest):
    """Get dynamic pricing suggestion for a product"""
    try:
        result = pricing_engine.calculate_price(request.base_price, request.market_factors)
        return PricingResponse(
            suggested_price=result['suggested_price'],
            confidence=result['confidence'],
            factors_considered=result['factors_considered']
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Pricing error: {str(e)}")

@app.post("/sentiment", response_model=SentimentResponse)
async def analyze_sentiment(request: SentimentRequest):
    """Analyze sentiment of given text"""
    try:
        result = sentiment_analyzer.analyze_sentiment(request.text)
        return SentimentResponse(sentiment=result['sentiment'], score=result['score'])
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Sentiment analysis error: {str(e)}")

@app.get("/trending")
async def get_trending_products(limit: int = 10):
    """Get currently trending products"""
    try:
        engine = get_rec_engine()
        trending = await engine.get_trending_products(limit)
        return RecommendationResponse(recommendations=trending)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching trending products: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)