-- =====================================================================
-- Migration 004: create pet appointments and veterinarian booking requests
-- Run this ONCE if the existing database was created before appointments.
-- (Fresh install? schema.sql includes this table.)
-- =====================================================================
USE pet_website;

CREATE TABLE appointments (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  pet_id          BIGINT UNSIGNED NOT NULL,
  owner_id        BIGINT UNSIGNED NOT NULL,
  veterinarian_id BIGINT UNSIGNED NOT NULL,
  title           VARCHAR(100)    NOT NULL,
  starts_at       DATETIME        NOT NULL,
  ends_at         DATETIME        NOT NULL,
  time_zone       VARCHAR(64)     NOT NULL,
  status          ENUM('pending','confirmed','cancelled','completed') NOT NULL DEFAULT 'pending',
  location        VARCHAR(200)    NOT NULL,
  notes           TEXT            NULL,
  created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
                                  ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_appointments_owner_start (owner_id, starts_at),
  KEY idx_appointments_vet_start (veterinarian_id, starts_at),
  CONSTRAINT chk_appointments_time CHECK (ends_at > starts_at),
  CONSTRAINT fk_appointments_pet
    FOREIGN KEY (pet_id) REFERENCES pets (id)
    ON DELETE CASCADE,
  CONSTRAINT fk_appointments_owner
    FOREIGN KEY (owner_id) REFERENCES users (id)
    ON DELETE CASCADE,
  CONSTRAINT fk_appointments_vet
    FOREIGN KEY (veterinarian_id) REFERENCES veterinarian_profiles (user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;