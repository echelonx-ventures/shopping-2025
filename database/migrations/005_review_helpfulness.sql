-- Migration 005: review helpfulness votes
-- reviews-service records one "was this helpful?" vote per user per review
-- (POST /reviews/:review_id/helpful) and recounts reviews.helpful_count /
-- total_votes from this table, but no earlier migration created it.

CREATE TABLE IF NOT EXISTS review_helpfulness (
    vote_id INT AUTO_INCREMENT PRIMARY KEY,
    review_id INT NOT NULL,
    user_id INT NOT NULL,
    is_helpful BOOLEAN NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (review_id) REFERENCES reviews(review_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_review_vote (user_id, review_id),
    INDEX idx_review_id (review_id)
);
