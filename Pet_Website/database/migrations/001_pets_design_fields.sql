-- =====================================================================
-- Migration 001: pet fields needed by the Fern design
-- Run this ONCE if you already created the tables from an earlier schema.sql.
-- (Starting from scratch? Just run schema.sql instead. It already has all of this.)
-- Needs MySQL 8.0+.
-- =====================================================================
USE pet_website;

-- Existing pets get category 'other' until their owners pick one.
ALTER TABLE pets
  ADD COLUMN category        ENUM('dog','cat','bird','small_mammal','reptile','other')
                             NOT NULL DEFAULT 'other' AFTER name,
  ADD COLUMN scientific_name VARCHAR(150) NULL AFTER species,
  ADD COLUMN date_of_birth_is_estimate TINYINT(1) NOT NULL DEFAULT 0 AFTER date_of_birth,
  ADD COLUMN allergies       TEXT NULL AFTER diet;

ALTER TABLE pets ADD COLUMN with_you_since      DATE NULL         AFTER date_of_birth_is_estimate;
ALTER TABLE pets ADD COLUMN weight_kg           DECIMAL(7,3) NULL AFTER with_you_since;
ALTER TABLE pets ADD COLUMN weight_recorded_on  DATE NULL         AFTER weight_kg;
ALTER TABLE pets ADD COLUMN microchip_number    VARCHAR(20) NULL  AFTER weight_recorded_on;
ALTER TABLE pets ADD COLUMN photo_filename      VARCHAR(64) NULL  AFTER microchip_number;
ALTER TABLE pets ADD COLUMN medications         TEXT NULL         AFTER allergies;

ALTER TABLE pets MODIFY COLUMN diet TEXT NULL COMMENT 'Diet, habitat and handling notes';
ALTER TABLE pets ADD CONSTRAINT chk_pets_weight CHECK (weight_kg IS NULL OR weight_kg > 0);

-- Best-effort: guess the category for pets added before categories existed.
UPDATE pets SET category = 'dog'  WHERE LOWER(species) IN ('dog', 'puppy');
UPDATE pets SET category = 'cat'  WHERE LOWER(species) IN ('cat', 'kitten');
UPDATE pets SET category = 'bird' WHERE LOWER(species) IN ('bird', 'parrot', 'budgie', 'parakeet', 'cockatiel');

-- New pets must choose a category themselves, so remove the temporary default.
ALTER TABLE pets ALTER COLUMN category DROP DEFAULT;
