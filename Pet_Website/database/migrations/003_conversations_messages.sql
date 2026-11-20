-- =====================================================================
-- Migration 003: create private owner-veterinarian conversations and messages
-- Run this ONCE if the existing database was created before messaging support.
-- (Fresh install? schema.sql includes these tables.)
-- =====================================================================
USE pet_website;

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
