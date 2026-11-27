-- =====================================================================
-- Migration 005: persist appointment request notifications and reminders
-- Run this ONCE if the existing database was created before appointment alerts.
-- (Fresh install? schema.sql includes this table.)
-- =====================================================================
USE pet_website;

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