"""Test configuration and fixtures for AI Service."""
import os
import sys
import pytest
from unittest.mock import MagicMock, patch, AsyncMock

# Ensure app module is importable
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

# Set test environment variables BEFORE importing app
os.environ['DB_HOST'] = 'localhost'
os.environ['DB_NAME'] = 'test_easyshop'
os.environ['DB_USER'] = 'test_user'
os.environ['DB_PASSWORD'] = 'test_pass'
os.environ['JWT_SECRET'] = 'test_jwt_secret_key'
os.environ['CORS_ORIGINS'] = 'http://localhost:3000'
os.environ['NODE_ENV'] = 'test'
os.environ['PYTEST_CURRENT_TEST'] = 'true'

# Mock the provider infrastructure BEFORE importing app
# We need to mock the providers module
import providers
from providers import ProviderRegistry, MySQLProvider, ProviderHealth

# Create mock provider
mock_mysql_provider = MagicMock(spec=MySQLProvider)
mock_mysql_provider.execute_query = AsyncMock(return_value=[])
mock_mysql_provider.execute_query_one = AsyncMock(return_value=None)
mock_mysql_provider.execute_update = AsyncMock(return_value=0)
mock_mysql_provider.health_check = AsyncMock(return_value=ProviderHealth(
    status='healthy',
    provider='mysql',
    connected=True,
    details={'pool_size': 10}
))
mock_mysql_provider.get_provider_name = MagicMock(return_value='mysql')

# Mock the registry functions
original_get_required_provider = providers.get_required_provider
original_health_check_all = providers.health_check_all
original_shutdown_service_providers = providers.shutdown_service_providers

async def mock_get_required_provider(name):
    if name == 'mysql':
        return mock_mysql_provider
    raise ValueError(f"Provider {name} not found")

async def mock_health_check_all():
    return {'mysql': ProviderHealth(
        status='healthy',
        provider='mysql',
        connected=True,
        details={'pool_size': 10}
    )}

async def mock_shutdown_service_providers():
    return True

# Patch the provider functions
providers.get_required_provider = mock_get_required_provider
providers.health_check_all = mock_health_check_all
providers.shutdown_service_providers = mock_shutdown_service_providers

# Also patch initialize_service_providers to do nothing in tests
async def mock_initialize_service_providers(service_name, required_providers, custom_configs=None):
    return {'mysql': mock_mysql_provider}

providers.initialize_service_providers = mock_initialize_service_providers

# Now import app (this will use mocked providers)
with patch('providers.get_required_provider', mock_get_required_provider):
    with patch('providers.health_check_all', mock_health_check_all):
        with patch('providers.shutdown_service_providers', mock_shutdown_service_providers):
            with patch('providers.initialize_service_providers', mock_initialize_service_providers):
                from app import app

@pytest.fixture
def client():
    """Create a test client for the FastAPI app."""
    from fastapi.testclient import TestClient
    return TestClient(app)

@pytest.fixture
def mock_db_provider():
    """Return the mock MySQL provider for tests that need it"""
    return mock_mysql_provider