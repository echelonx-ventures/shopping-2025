"""Test configuration and fixtures for AI Service."""
import os
import sys
import pytest

# Ensure app module is importable
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

os.environ['DB_HOST'] = 'localhost'
os.environ['DB_NAME'] = 'test_easyshop'
os.environ['DB_USER'] = 'test_user'
os.environ['DB_PASSWORD'] = 'test_pass'
os.environ['JWT_SECRET'] = 'test_jwt_secret_key'
os.environ['CORS_ORIGINS'] = 'http://localhost:3000'
os.environ['FLASK_ENV'] = 'testing'