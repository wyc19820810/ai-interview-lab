-- 面试历史记录：每次完成面试并生成报告后保存，不自动过期，可用于长期复盘。
CREATE TABLE IF NOT EXISTS interview_sessions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  client_id VARCHAR(64) NOT NULL,
  position VARCHAR(100) NOT NULL,
  difficulty VARCHAR(10) NOT NULL,
  stress_mode TINYINT(1) NOT NULL DEFAULT 0,
  brain_teaser TINYINT(1) NOT NULL DEFAULT 0,
  resume_name VARCHAR(255) NOT NULL DEFAULT '',
  resume_text LONGTEXT,
  knowledge TINYINT UNSIGNED NOT NULL,
  experience TINYINT UNSIGNED NOT NULL,
  communication TINYINT UNSIGNED NOT NULL,
  logic TINYINT UNSIGNED NOT NULL,
  match_score TINYINT UNSIGNED NOT NULL,
  total_score DECIMAL(5, 1) NOT NULL,
  feedback LONGTEXT NOT NULL,
  report_analysis LONGTEXT NULL,
  history_comparison LONGTEXT NULL,
  improvement_plan LONGTEXT,
  started_at DATETIME(3) NOT NULL,
  ended_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_interview_sessions_user_client (user_id, client_id),
  KEY idx_interview_sessions_user_ended (user_id, ended_at),
  CONSTRAINT fk_interview_sessions_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS interview_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  interview_id BIGINT UNSIGNED NOT NULL,
  message_index INT UNSIGNED NOT NULL,
  role ENUM('user', 'assistant') NOT NULL,
  content LONGTEXT NOT NULL,
  answer_outline LONGTEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_interview_messages_order (interview_id, message_index),
  KEY idx_interview_messages_interview (interview_id),
  CONSTRAINT fk_interview_messages_session
    FOREIGN KEY (interview_id) REFERENCES interview_sessions (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
