-- =====================================================================
-- Migration 004: owner-managed care tasks per pet
-- Run ONCE on an existing database. Fresh installs use schema.sql instead.
-- =====================================================================
USE pet_website;

CREATE TABLE care_tasks (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  pet_id       BIGINT UNSIGNED NOT NULL,
  title        VARCHAR(150)    NOT NULL,
  notes        TEXT            NULL,
  due_date     DATE            NULL,
  completed_at TIMESTAMP       NULL DEFAULT NULL,
  created_at   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
                               ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_care_tasks_pet_completed_due (pet_id, completed_at, due_date),
  CONSTRAINT fk_care_tasks_pet
    FOREIGN KEY (pet_id) REFERENCES pets (id)
    ON DELETE CASCADE
) ENGINE=InnoDB;
