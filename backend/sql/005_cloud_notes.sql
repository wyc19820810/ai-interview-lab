-- 面试复盘笔记：按账号持久化，换浏览器登录后仍可读取。
-- client_id 沿用旧版本地笔记的标识，便于用户首次登录时无损迁移历史笔记。
CREATE TABLE IF NOT EXISTS interview_notes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  client_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  title VARCHAR(200) NULL,
  content LONGTEXT NOT NULL,
  question LONGTEXT NULL,
  interview_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  message_index INT UNSIGNED NULL,
  position VARCHAR(100) NULL,
  difficulty VARCHAR(20) NULL,
  created_at_ms BIGINT UNSIGNED NOT NULL,
  updated_at_ms BIGINT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_interview_notes_user_client (user_id, client_id),
  KEY idx_interview_notes_user_updated (user_id, updated_at_ms),
  CONSTRAINT fk_interview_notes_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
