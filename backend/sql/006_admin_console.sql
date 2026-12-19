-- 管理员维护的排行榜成绩。普通排行榜每位用户只保留一条最佳成绩；
-- 管理员可以直接新增、修改或移除榜单条目，而不改动用户的真实面试历史。
CREATE TABLE IF NOT EXISTS leaderboard_entries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  position VARCHAR(100) NOT NULL DEFAULT '',
  total_score DECIMAL(5, 1) NOT NULL,
  recorded_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  source ENUM('interview', 'admin') NOT NULL DEFAULT 'admin',
  source_session_id BIGINT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_leaderboard_entries_user (user_id),
  UNIQUE KEY uq_leaderboard_entries_session (source_session_id),
  KEY idx_leaderboard_entries_rank (total_score DESC, recorded_at ASC, id ASC),
  CONSTRAINT fk_leaderboard_entries_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE,
  CONSTRAINT fk_leaderboard_entries_session
    FOREIGN KEY (source_session_id) REFERENCES interview_sessions (id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 记录一次性数据迁移，避免重复执行管理员初始化或恢复已删除的榜单成绩。
CREATE TABLE IF NOT EXISTS schema_migrations (
  name VARCHAR(191) NOT NULL,
  applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
