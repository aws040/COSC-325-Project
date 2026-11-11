-- =====================================================================
-- Migration 002: remember whether a history entry was written by the owner or a vet
-- Run this ONCE if you already created the tables. (Fresh install? schema.sql has it.)
-- =====================================================================
USE pet_website;

ALTER TABLE health_history_entries
  ADD COLUMN author_role ENUM('owner','veterinarian') NOT NULL DEFAULT 'owner' AFTER recorded_by;

-- Anything written by someone other than the pet's owner was written by a veterinarian.
UPDATE health_history_entries h
  JOIN pets p ON p.id = h.pet_id
   SET h.author_role = 'veterinarian'
 WHERE h.recorded_by IS NOT NULL AND h.recorded_by <> p.owner_id;

ALTER TABLE health_history_entries ALTER COLUMN author_role DROP DEFAULT;
