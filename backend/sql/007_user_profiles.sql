-- 用户个人资料与面试偏好。与 users 一对一保存，不改动登录凭据；
-- 昵称（登录账号）仍以 users.username 为唯一来源。
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id BIGINT UNSIGNED NOT NULL,
  phone VARCHAR(30) DEFAULT NULL,
  email VARCHAR(254) DEFAULT NULL,
  bio VARCHAR(160) DEFAULT NULL,
  default_difficulty ENUM('低', '中', '高') NOT NULL DEFAULT '中',
  default_stress_mode TINYINT(1) NOT NULL DEFAULT 0,
  default_brain_teaser TINYINT(1) NOT NULL DEFAULT 0,
  default_brain_teaser_every TINYINT UNSIGNED NOT NULL DEFAULT 3,
  default_english_mode TINYINT(1) NOT NULL DEFAULT 0,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id),
  CONSTRAINT fk_user_profiles_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
