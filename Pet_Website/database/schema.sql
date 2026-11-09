-- =====================================================================
-- Pet_Website database schema
-- Target: MySQL 8.0+ (InnoDB, utf8mb4)
-- =====================================================================

CREATE DATABASE IF NOT EXISTS pet_website
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE pet_website;

-- ---------------------------------------------------------------------
-- users: one row per person profile (pet owners and veterinarians)
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email           VARCHAR(255)    NOT NULL,
  password_hash   VARCHAR(255)    NOT NULL,          -- store a bcrypt/argon2 hash, never the password
  first_name      VARCHAR(100)    NOT NULL,
  last_name       VARCHAR(100)    NOT NULL,
  phone           VARCHAR(30)     NULL,
  is_veterinarian TINYINT(1)      NOT NULL DEFAULT 0, -- 1 = this person is a vet
  created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
                                  ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- veterinarian_profiles: extra details, only for users with is_veterinarian = 1
-- (the app layer must keep users.is_veterinarian in sync with this table)
-- ---------------------------------------------------------------------
CREATE TABLE veterinarian_profiles (
  user_id        BIGINT UNSIGNED NOT NULL,
  clinic_name    VARCHAR(150)    NULL,
  license_number VARCHAR(100)    NULL,
  specialty      VARCHAR(100)    NULL,
  bio            TEXT            NULL,
  created_at     TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
                                 ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_vetprofiles_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- pets: many pets per user, no limit on how many
-- ---------------------------------------------------------------------
CREATE TABLE pets (
  id                      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_id                BIGINT UNSIGNED NOT NULL,
  name                    VARCHAR(100)    NOT NULL,
  species                 VARCHAR(50)     NOT NULL,   -- e.g. dog, cat, rabbit (feeds SpeciesSelector)
  breed                   VARCHAR(100)    NULL,
  sex                     ENUM('male','female','unknown') NOT NULL DEFAULT 'unknown',
  date_of_birth           DATE            NULL,       -- age is calculated from this, so it never goes stale
  veterinarian_id         BIGINT UNSIGNED NULL,       -- vet registered on the site...
  veterinarian_name_other VARCHAR(150)    NULL,       -- ...or a free-text vet who is not
  diet                    TEXT            NULL,
  activity_level          ENUM('low','moderate','high') NULL,
  activity_notes          TEXT            NULL,
  created_at              TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at              TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
                                          ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_pets_owner (owner_id),
  KEY idx_pets_vet (veterinarian_id),
  CONSTRAINT fk_pets_owner
    FOREIGN KEY (owner_id) REFERENCES users (id)
    ON DELETE CASCADE,                                -- deleting a user deletes their pets
  CONSTRAINT fk_pets_vet
    FOREIGN KEY (veterinarian_id) REFERENCES veterinarian_profiles (user_id)
    ON DELETE SET NULL                                -- if a vet leaves, the pet keeps existing
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- health_history_entries: a pet's medical timeline
-- Written by the pet's owner or by the vet assigned to that pet.
-- ---------------------------------------------------------------------
CREATE TABLE health_history_entries (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  pet_id      BIGINT UNSIGNED NOT NULL,
  entry_type  ENUM('vaccination','checkup','illness','medication','surgery','other') NOT NULL,
  title       VARCHAR(150)    NOT NULL,
  entry_date  DATE            NOT NULL,                 -- when it happened (not in the future)
  notes       TEXT            NULL,
  recorded_by BIGINT UNSIGNED NULL,                     -- who wrote the entry
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
                              ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_history_pet_date (pet_id, entry_date),
  KEY idx_history_recorder (recorded_by),
  CONSTRAINT fk_history_pet
    FOREIGN KEY (pet_id) REFERENCES pets (id)
    ON DELETE CASCADE,                                  -- deleting a pet deletes its history
  CONSTRAINT fk_history_recorder
    FOREIGN KEY (recorded_by) REFERENCES users (id)
    ON DELETE SET NULL                                  -- entries outlive the account that wrote them
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Payment information: intentionally left out until the payment approach
-- is decided. If you use a provider like Stripe, store only their customer
-- ID on users (e.g. payment_customer_id) and never raw card numbers.
-- ---------------------------------------------------------------------
