CREATE TABLE IF NOT EXISTS favorites (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    question_hash CHAR(64) NOT NULL,
    question LONGTEXT NOT NULL,
    position VARCHAR(50) NULL,
    source_interview_id VARCHAR(64) NULL,
    source_message_index INT UNSIGNED NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uq_favorites_user_question (user_id, question_hash),
    KEY idx_favorites_user_created (user_id, created_at),
    CONSTRAINT fk_favorites_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
