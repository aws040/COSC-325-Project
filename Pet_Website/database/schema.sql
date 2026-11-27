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
-- pets: many pets per user, no limit on how many.
-- (CHECK constraints are enforced from MySQL 8.0.16; older 8.0 versions ignore them.)
-- ---------------------------------------------------------------------
CREATE TABLE pets (
  id                        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_id                  BIGINT UNSIGNED NOT NULL,
  name                      VARCHAR(100)    NOT NULL,
  category                  ENUM('dog','cat','bird','small_mammal','reptile','other') NOT NULL,
  species                   VARCHAR(50)     NOT NULL,   -- species / common name, e.g. Rabbit, Ball Python
  scientific_name           VARCHAR(150)    NULL,       -- e.g. Python regius
  breed                     VARCHAR(100)    NULL,       -- breed / variety
  sex                       ENUM('male','female','unknown') NOT NULL DEFAULT 'unknown',
  date_of_birth             DATE            NULL,       -- age is calculated from this, so it never goes stale
  date_of_birth_is_estimate TINYINT(1)      NOT NULL DEFAULT 0,  -- "this date is an estimate"
  with_you_since            DATE            NULL,       -- when the pet joined the household
  weight_kg                 DECIMAL(7,3)    NULL,       -- last reported weight
  weight_recorded_on        DATE            NULL,       -- date of that weighing
  microchip_number          VARCHAR(20)     NULL,       -- digits only (9 to 15)
  photo_filename            VARCHAR(64)     NULL,       -- file in the media folder, e.g. 3f9a...jpg
  veterinarian_id           BIGINT UNSIGNED NULL,       -- vet registered on the site...
  veterinarian_name_other   VARCHAR(150)    NULL,       -- ...or a free-text vet who is not
  diet                      TEXT            NULL COMMENT 'Diet, habitat and handling notes',
  allergies                 TEXT            NULL,       -- known allergies / sensitivities
  medications               TEXT            NULL,       -- current medication / supplements
  activity_level            ENUM('low','moderate','high') NULL,
  activity_notes            TEXT            NULL,
  created_at                TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at                TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
                                            ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_pets_owner (owner_id),
  KEY idx_pets_vet (veterinarian_id),
  CONSTRAINT chk_pets_weight CHECK (weight_kg IS NULL OR weight_kg > 0),
  CONSTRAINT fk_pets_owner
    FOREIGN KEY (owner_id) REFERENCES users (id)
    ON DELETE CASCADE,                                -- deleting a user deletes their pets
  CONSTRAINT fk_pets_vet
    FOREIGN KEY (veterinarian_id) REFERENCES veterinarian_profiles (user_id)
    ON DELETE SET NULL                                -- if a vet leaves, the pet keeps existing
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- health_history_entries: a pet's medical timeline
-- Written by the pet's owner or by the vet assigned to that pet. People can only
-- change entries they wrote themselves, so a vet's clinical records are read-only for owners.
-- ---------------------------------------------------------------------
CREATE TABLE health_history_entries (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  pet_id      BIGINT UNSIGNED NOT NULL,
  entry_type  ENUM('vaccination','checkup','illness','medication','surgery','other') NOT NULL,
  title       VARCHAR(150)    NOT NULL,
  entry_date  DATE            NOT NULL,                 -- when it happened (not in the future)
  notes       TEXT            NULL,
  recorded_by BIGINT UNSIGNED NULL,                     -- who wrote the entry
  author_role ENUM('owner','veterinarian') NOT NULL,    -- their role when they wrote it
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
-- conversations and messages: private threads between a pet owner and their vet
-- ---------------------------------------------------------------------
CREATE TABLE conversations (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  pet_id     BIGINT UNSIGNED NOT NULL,
  owner_id   BIGINT UNSIGNED NOT NULL,
  vet_id     BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
                             ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pet_owner_vet_conversation (pet_id, owner_id, vet_id),
  CONSTRAINT fk_conversations_pet
    FOREIGN KEY (pet_id) REFERENCES pets (id)
    ON DELETE CASCADE,
  CONSTRAINT fk_conversations_owner
    FOREIGN KEY (owner_id) REFERENCES users (id)
    ON DELETE CASCADE,
  CONSTRAINT fk_conversations_vet
    FOREIGN KEY (vet_id) REFERENCES veterinarian_profiles (user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE messages (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  conversation_id BIGINT UNSIGNED NOT NULL,
  sender_id       BIGINT UNSIGNED NOT NULL,
  body            TEXT            NOT NULL,
  is_read         TINYINT(1)       NOT NULL DEFAULT 0,
  read_at         TIMESTAMP       NULL,
  created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_messages_conversation (conversation_id),
  KEY idx_messages_created_at (created_at),
  CONSTRAINT fk_messages_conversation
    FOREIGN KEY (conversation_id) REFERENCES conversations (id)
    ON DELETE CASCADE,
  CONSTRAINT fk_messages_sender
    FOREIGN KEY (sender_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- care_tasks: everyday tasks managed by the pet owner
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- appointments: owner booking requests for their pet's assigned veterinarian
-- ---------------------------------------------------------------------
CREATE TABLE appointments (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  pet_id          BIGINT UNSIGNED NOT NULL,
  owner_id        BIGINT UNSIGNED NOT NULL,
  veterinarian_id BIGINT UNSIGNED NOT NULL,
  title           VARCHAR(100)    NOT NULL,
  starts_at       DATETIME        NOT NULL,             -- UTC instant
  ends_at         DATETIME        NOT NULL,             -- UTC instant
  time_zone       VARCHAR(64)     NOT NULL,             -- IANA zone for display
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

-- ---------------------------------------------------------------------
-- appointment_notifications: unread request alerts and appointment reminders
-- ---------------------------------------------------------------------
CREATE TABLE appointment_notifications (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  appointment_id    BIGINT UNSIGNED NOT NULL,
  recipient_id      BIGINT UNSIGNED NOT NULL,
  notification_type VARCHAR(40)     NOT NULL,
  body              TEXT            NOT NULL,
  is_read           TINYINT(1)      NOT NULL DEFAULT 0,
  created_at        TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_appointment_notification_recipient_type
    (appointment_id, recipient_id, notification_type),
  KEY idx_appointment_notifications_recipient_read
    (recipient_id, is_read, created_at),
  CONSTRAINT chk_appointment_notification_type CHECK (
    notification_type IN ('appointment_request', 'appointment_reminder_24h', 'appointment_reminder_30m')
  ),
  CONSTRAINT fk_appointment_notifications_appointment
    FOREIGN KEY (appointment_id) REFERENCES appointments (id)
    ON DELETE CASCADE,
  CONSTRAINT fk_appointment_notifications_recipient
    FOREIGN KEY (recipient_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Payment information: intentionally left out until the payment approach
-- is decided. If you use a provider like Stripe, store only their customer
-- ID on users (e.g. payment_customer_id) and never raw card numbers.
-- ---------------------------------------------------------------------
