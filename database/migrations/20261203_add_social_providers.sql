-- Migration: Add new social authentication providers (Apple, GitHub, OIDC)
-- Date: 2026-12-03
-- Description: Extend social_provider enum to include apple, github, oidc

USE ecommerce_platform;

-- Update the users table to include new social providers
ALTER TABLE users
MODIFY COLUMN social_provider ENUM('google', 'facebook', 'twitter', 'apple', 'github', 'oidc') NULL
COMMENT 'Provider for social login';

-- Verify the change
SHOW COLUMNS FROM users LIKE 'social_provider';