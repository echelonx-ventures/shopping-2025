"""
Provider Registry and Database Provider for AI/ML Service (Python)

This module provides a Python equivalent of the Node.js ProviderRegistry pattern
for centralized provider management, connection pooling, and lifecycle management.
"""

import os
import logging
import asyncio
from abc import ABC, abstractmethod
from typing import Dict, Any, Optional, List
from dataclasses import dataclass
import mysql.connector
from mysql.connector import pooling
import threading

logger = logging.getLogger(__name__)


@dataclass
class ProviderHealth:
    """Health status of a provider"""
    status: str  # 'healthy', 'unhealthy', 'degraded'
    provider: str
    connected: bool
    details: Optional[Dict[str, Any]] = None


class ProviderInterface(ABC):
    """Abstract base class for all providers"""

    @abstractmethod
    async def initialize(self, config: Dict[str, Any]) -> bool:
        """Initialize the provider with configuration"""
        pass

    @abstractmethod
    async def health_check(self) -> ProviderHealth:
        """Check the health of the provider"""
        pass

    @abstractmethod
    async def shutdown(self) -> bool:
        """Gracefully shutdown the provider"""
        pass

    @abstractmethod
    def get_provider_name(self) -> str:
        """Get the provider name"""
        pass


class MySQLProvider(ProviderInterface):
    """MySQL database provider with connection pooling"""

    def __init__(self):
        self._pool: Optional[pooling.MySQLConnectionPool] = None
        self._config: Optional[Dict[str, Any]] = None
        self._lock = threading.Lock()
        self._initialized = False

    async def initialize(self, config: Dict[str, Any]) -> bool:
        """Initialize the MySQL connection pool"""
        if self._initialized:
            logger.warning("MySQLProvider already initialized")
            return True

        self._config = config.copy()

        # Default pool configuration
        pool_config = {
            'host': config.get('host', 'localhost'),
            'port': config.get('port', 3306),
            'user': config.get('user', 'root'),
            'password': config.get('password', ''),
            'database': config.get('database', 'ecommerce_platform'),
            'pool_name': config.get('pool_name', 'ai_service_pool'),
            'pool_size': config.get('connection_limit', 10),
            'pool_reset_session': True,
            'autocommit': True,
            'charset': 'utf8mb4',
            'collation': 'utf8mb4_unicode_ci',
            'time_zone': config.get('timezone', 'UTC'),
            'sql_mode': 'TRADITIONAL',
            'get_warnings': True,
            'raise_on_warnings': False,
        }

        # Optional SSL configuration
        if config.get('ssl'):
            pool_config['ssl_ca'] = config.get('ssl_ca')
            pool_config['ssl_cert'] = config.get('ssl_cert')
            pool_config['ssl_key'] = config.get('ssl_key')
            pool_config['ssl_verify_cert'] = config.get('ssl_verify_cert', False)

        try:
            # Create connection pool in thread pool to avoid blocking
            loop = asyncio.get_event_loop()
            self._pool = await loop.run_in_executor(
                None,
                lambda: pooling.MySQLConnectionPool(**pool_config)
            )

            # Test the pool with a simple query
            conn = await self.get_connection()
            if conn:
                cursor = conn.cursor()
                cursor.execute("SELECT 1")
                cursor.fetchone()
                cursor.close()
                conn.close()

            self._initialized = True
            logger.info("MySQLProvider initialized successfully")
            return True

        except Exception as e:
            logger.error(f"Failed to initialize MySQLProvider: {e}")
            self._pool = None
            self._initialized = False
            return False

    async def health_check(self) -> ProviderHealth:
        """Check the health of the MySQL connection pool"""
        if not self._initialized or not self._pool:
            return ProviderHealth(
                status='unhealthy',
                provider='mysql',
                connected=False,
                details={'error': 'Not initialized'}
            )

        try:
            conn = await self.get_connection()
            if conn:
                cursor = conn.cursor()
                cursor.execute("SELECT 1")
                cursor.fetchone()
                cursor.close()
                conn.close()

                return ProviderHealth(
                    status='healthy',
                    provider='mysql',
                    connected=True,
                    details={'pool_size': self._config.get('pool_size', 10)}
                )
            else:
                return ProviderHealth(
                    status='unhealthy',
                    provider='mysql',
                    connected=False,
                    details={'error': 'No connection available'}
                )
        except Exception as e:
            logger.error(f"MySQL health check failed: {e}")
            return ProviderHealth(
                status='unhealthy',
                provider='mysql',
                connected=False,
                details={'error': str(e)}
            )

    async def shutdown(self) -> bool:
        """Gracefully shutdown the connection pool"""
        if self._pool:
            try:
                # Close all connections in the pool
                # Note: mysql.connector doesn't have a direct close_all method
                # The pool will be garbage collected
                self._pool = None
                self._initialized = False
                logger.info("MySQLProvider shutdown complete")
                return True
            except Exception as e:
                logger.error(f"Error during MySQLProvider shutdown: {e}")
                return False
        return True

    def get_provider_name(self) -> str:
        return 'mysql'

    async def get_connection(self):
        """Get a connection from the pool"""
        if not self._pool:
            return None

        loop = asyncio.get_event_loop()
        try:
            conn = await loop.run_in_executor(
                None,
                self._pool.get_connection
            )
            return conn
        except Exception as e:
            logger.error(f"Failed to get connection from pool: {e}")
            return None

    async def execute_query(self, query: str, params: tuple = ()) -> List[Dict[str, Any]]:
        """Execute a query and return results as list of dicts"""
        conn = await self.get_connection()
        if not conn:
            raise Exception("No database connection available")

        try:
            cursor = conn.cursor(dictionary=True)
            cursor.execute(query, params)
            results = cursor.fetchall()
            cursor.close()
            return results
        finally:
            conn.close()

    async def execute_query_one(self, query: str, params: tuple = ()) -> Optional[Dict[str, Any]]:
        """Execute a query and return a single result"""
        conn = await self.get_connection()
        if not conn:
            raise Exception("No database connection available")

        try:
            cursor = conn.cursor(dictionary=True)
            cursor.execute(query, params)
            result = cursor.fetchone()
            cursor.close()
            return result
        finally:
            conn.close()

    async def execute_update(self, query: str, params: tuple = ()) -> int:
        """Execute an update/insert/delete query and return affected rows"""
        conn = await self.get_connection()
        if not conn:
            raise Exception("No database connection available")

        try:
            cursor = conn.cursor()
            cursor.execute(query, params)
            affected_rows = cursor.rowcount
            conn.commit()
            cursor.close()
            return affected_rows
        finally:
            conn.close()


class ProviderRegistry:
    """
    Singleton registry for managing all service providers.
    Provides lazy initialization, health checks, and graceful shutdown.
    """

    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._initialized = False
                    cls._instance._providers: Dict[str, ProviderInterface] = {}
                    cls._instance._configs: Dict[str, Dict[str, Any]] = {}
        return cls._instance

    def __init__(self):
        if hasattr(self, '_initialized') and self._initialized:
            return
        self._initialized = True
        self._providers = {}
        self._configs = {}

    async def register(self, name: str, provider: ProviderInterface, config: Dict[str, Any]) -> bool:
        """Register a provider with configuration"""
        if name in self._providers:
            logger.warning(f"Provider '{name}' already registered, replacing")

        self._configs[name] = config
        self._providers[name] = provider

        # Initialize the provider
        success = await provider.initialize(config)
        if success:
            logger.info(f"Provider '{name}' registered and initialized successfully")
        else:
            logger.error(f"Provider '{name}' registration failed")
            del self._providers[name]
            del self._configs[name]

        return success

    async def get(self, name: str) -> Optional[ProviderInterface]:
        """Get a registered provider by name"""
        return self._providers.get(name)

    async def get_required(self, name: str) -> ProviderInterface:
        """Get a required provider, raise if not found"""
        provider = self._providers.get(name)
        if not provider:
            raise ValueError(f"Required provider '{name}' not found")
        return provider

    async def health_check_all(self) -> Dict[str, ProviderHealth]:
        """Check health of all registered providers"""
        results = {}
        for name, provider in self._providers.items():
            try:
                results[name] = await provider.health_check()
            except Exception as e:
                logger.error(f"Health check failed for {name}: {e}")
                results[name] = ProviderHealth(
                    status='unhealthy',
                    provider=name,
                    connected=False,
                    details={'error': str(e)}
                )
        return results

    async def shutdown_all(self) -> bool:
        """Gracefully shutdown all providers"""
        success = True
        for name, provider in self._providers.items():
            try:
                result = await provider.shutdown()
                if not result:
                    success = False
                logger.info(f"Provider '{name}' shutdown complete")
            except Exception as e:
                logger.error(f"Error shutting down provider '{name}': {e}")
                success = False

        self._providers.clear()
        self._configs.clear()
        return success

    def list_providers(self) -> List[str]:
        """List all registered provider names"""
        return list(self._providers.keys())

    def is_registered(self, name: str) -> bool:
        """Check if a provider is registered"""
        return name in self._providers


# Global registry instance
_registry: Optional[ProviderRegistry] = None
_registry_lock = threading.Lock()


def get_registry() -> ProviderRegistry:
    """Get the global provider registry instance"""
    global _registry
    if _registry is None:
        with _registry_lock:
            if _registry is None:
                _registry = ProviderRegistry()
    return _registry


async def initialize_service_providers(
    service_name: str,
    required_providers: List[str],
    custom_configs: Optional[Dict[str, Dict[str, Any]]] = None
) -> Dict[str, ProviderInterface]:
    """
    Initialize service providers with standard configuration.

    Args:
        service_name: Name of the service
        required_providers: List of required provider names (e.g., ['mysql'])
        custom_configs: Custom configurations for providers

    Returns:
        Dictionary of initialized providers
    """
    registry = get_registry()
    providers = {}
    configs = custom_configs or {}

    for provider_name in required_providers:
        if provider_name == 'mysql':
            # Use custom config or default from environment
            config = configs.get('mysql', {
                'host': os.getenv('DB_HOST', 'localhost'),
                'port': int(os.getenv('DB_PORT', '3306')),
                'user': os.getenv('DB_USER', 'root'),
                'password': os.getenv('DB_PASSWORD', ''),
                'database': os.getenv('DB_NAME', 'ecommerce_platform'),
                'connection_limit': int(os.getenv('DB_CONNECTION_LIMIT', '10')),
                'timezone': os.getenv('DB_TIMEZONE', 'UTC'),
                'ssl': os.getenv('DB_SSL', 'false').lower() == 'true',
            })

            provider = MySQLProvider()
            success = await registry.register(provider_name, provider, config)
            if success:
                providers[provider_name] = provider
            else:
                raise Exception(f"Failed to initialize {provider_name} provider")
        else:
            raise ValueError(f"Unknown provider: {provider_name}")

    logger.info(f"[{service_name}] Service providers initialized: {list(providers.keys())}")
    return providers


async def get_required_provider(name: str) -> ProviderInterface:
    """Get a required provider from the registry"""
    registry = get_registry()
    return await registry.get_required(name)


async def shutdown_service_providers() -> bool:
    """Shutdown all service providers"""
    registry = get_registry()
    return await registry.shutdown_all()


async def health_check_all() -> Dict[str, ProviderHealth]:
    """Check health of all registered providers"""
    registry = get_registry()
    return await registry.health_check_all()