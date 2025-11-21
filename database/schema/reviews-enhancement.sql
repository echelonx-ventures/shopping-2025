-- Enhanced database schema with Reviews and Ratings

-- Add helpful votes to reviews table if not already present
ALTER TABLE reviews 
ADD COLUMN IF NOT EXISTS helpful_votes INT DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_votes INT DEFAULT 0,
ADD COLUMN IF NOT EXISTS verified_purchase BOOLEAN DEFAULT FALSE;

-- Add review images table
CREATE TABLE IF NOT EXISTS review_images (
    review_image_id INT AUTO_INCREMENT PRIMARY KEY,
    review_id INT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    alt_text VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (review_id) REFERENCES reviews(review_id) ON DELETE CASCADE,
    INDEX idx_review_id (review_id)
);

-- Add review reports table for moderation
CREATE TABLE IF NOT EXISTS review_reports (
    report_id INT AUTO_INCREMENT PRIMARY KEY,
    review_id INT NOT NULL,
    user_id INT NOT NULL,
    reason ENUM('spam', 'inappropriate', 'misleading', 'other') NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (review_id) REFERENCES reviews(review_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    UNIQUE KEY unique_user_review_report (user_id, review_id),
    INDEX idx_review_id (review_id)
);

-- Add product rating distribution table
CREATE TABLE IF NOT EXISTS product_rating_stats (
    prod_id INT PRIMARY KEY,
    rating_5 INT DEFAULT 0,
    rating_4 INT DEFAULT 0,
    rating_3 INT DEFAULT 0,
    rating_2 INT DEFAULT 0,
    rating_1 INT DEFAULT 0,
    total_reviews INT DEFAULT 0,
    average_rating DECIMAL(3, 2) DEFAULT 0.00,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE
);

-- Create or replace the trigger to update product ratings
DROP TRIGGER IF EXISTS update_product_rating_after_insert;
DELIMITER $$
CREATE TRIGGER update_product_rating_after_insert 
AFTER INSERT ON reviews
FOR EACH ROW
BEGIN
    INSERT INTO product_rating_stats (prod_id, rating_1, rating_2, rating_3, rating_4, rating_5, total_reviews, average_rating)
    VALUES (NEW.prod_id, 
            IF(NEW.rating = 1, 1, 0),
            IF(NEW.rating = 2, 1, 0),
            IF(NEW.rating = 3, 1, 0),
            IF(NEW.rating = 4, 1, 0),
            IF(NEW.rating = 5, 1, 0),
            1,
            NEW.rating)
    ON DUPLICATE KEY UPDATE
        rating_1 = rating_1 + IF(NEW.rating = 1, 1, 0),
        rating_2 = rating_2 + IF(NEW.rating = 2, 1, 0),
        rating_3 = rating_3 + IF(NEW.rating = 3, 1, 0),
        rating_4 = rating_4 + IF(NEW.rating = 4, 1, 0),
        rating_5 = rating_5 + IF(NEW.rating = 5, 1, 0),
        total_reviews = total_reviews + 1,
        average_rating = (
            (rating_1 + IF(NEW.rating = 1, 1, 0)) * 1 +
            (rating_2 + IF(NEW.rating = 2, 1, 0)) * 2 +
            (rating_3 + IF(NEW.rating = 3, 1, 0)) * 3 +
            (rating_4 + IF(NEW.rating = 4, 1, 0)) * 4 +
            (rating_5 + IF(NEW.rating = 5, 1, 0)) * 5
        ) / (total_reviews + 1);
END$$
DELIMITER ;

-- Create or replace the trigger to update product ratings after update
DROP TRIGGER IF EXISTS update_product_rating_after_update;
DELIMITER $$
CREATE TRIGGER update_product_rating_after_update
AFTER UPDATE ON reviews
FOR EACH ROW
BEGIN
    -- If the rating changed, adjust the stats
    IF OLD.rating != NEW.rating THEN
        UPDATE product_rating_stats 
        SET 
            rating_1 = rating_1 - IF(OLD.rating = 1, 1, 0) + IF(NEW.rating = 1, 1, 0),
            rating_2 = rating_2 - IF(OLD.rating = 2, 1, 0) + IF(NEW.rating = 2, 1, 0),
            rating_3 = rating_3 - IF(OLD.rating = 3, 1, 0) + IF(NEW.rating = 3, 1, 0),
            rating_4 = rating_4 - IF(OLD.rating = 4, 1, 0) + IF(NEW.rating = 4, 1, 0),
            rating_5 = rating_5 - IF(OLD.rating = 5, 1, 0) + IF(NEW.rating = 5, 1, 0),
            average_rating = (
                rating_1 * 1 + rating_2 * 2 + rating_3 * 3 + rating_4 * 4 + rating_5 * 5
            ) / total_reviews
        WHERE prod_id = NEW.prod_id;
    END IF;
END$$
DELIMITER ;

-- Create or replace the trigger to update product ratings after delete
DROP TRIGGER IF EXISTS update_product_rating_after_delete;
DELIMITER $$
CREATE TRIGGER update_product_rating_after_delete
AFTER DELETE ON reviews
FOR EACH ROW
BEGIN
    UPDATE product_rating_stats 
    SET 
        rating_1 = rating_1 - IF(OLD.rating = 1, 1, 0),
        rating_2 = rating_2 - IF(OLD.rating = 2, 1, 0),
        rating_3 = rating_3 - IF(OLD.rating = 3, 1, 0),
        rating_4 = rating_4 - IF(OLD.rating = 4, 1, 0),
        rating_5 = rating_5 - IF(OLD.rating = 5, 1, 0),
        total_reviews = total_reviews - 1,
        average_rating = IF(total_reviews - 1 > 0,
            (
                (rating_1 - IF(OLD.rating = 1, 1, 0)) * 1 +
                (rating_2 - IF(OLD.rating = 2, 1, 0)) * 2 +
                (rating_3 - IF(OLD.rating = 3, 1, 0)) * 3 +
                (rating_4 - IF(OLD.rating = 4, 1, 0)) * 4 +
                (rating_5 - IF(OLD.rating = 5, 1, 0)) * 5
            ) / (total_reviews - 1),
            0
        )
    WHERE prod_id = OLD.prod_id;
    
    -- If no reviews left, delete the stats entry
    UPDATE product_rating_stats SET 
        rating_1 = 0, rating_2 = 0, rating_3 = 0, rating_4 = 0, rating_5 = 0,
        total_reviews = 0, average_rating = 0.00
    WHERE prod_id = OLD.prod_id AND total_reviews <= 0;
END$$
DELIMITER ;

-- Insert sample review reports
INSERT INTO review_reports (review_id, user_id, reason, description) VALUES
(1, 4, 'spam', 'This review appears to be fake'),
(2, 3, 'inappropriate', 'Contains inappropriate language');