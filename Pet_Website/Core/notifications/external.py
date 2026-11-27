"""Provider-neutral external delivery contracts; no provider is configured by default."""
from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class ExternalNotification:
    recipient_email: str | None
    recipient_phone: str | None
    subject: str
    body: str


class EmailProvider(Protocol):
    def send_email(self, *, recipient: str, subject: str, body: str) -> None: ...


class SmsProvider(Protocol):
    def send_sms(self, *, recipient: str, body: str) -> None: ...


class ExternalNotificationDispatcher:
    """Routes explicitly enabled deliveries to injected providers, if configured."""

    def __init__(
        self,
        email_provider: EmailProvider | None = None,
        sms_provider: SmsProvider | None = None,
    ):
        self.email_provider = email_provider
        self.sms_provider = sms_provider

    def dispatch(
        self,
        notification: ExternalNotification,
        *,
        send_email: bool = False,
        send_sms: bool = False,
    ) -> None:
        if send_email and self.email_provider and notification.recipient_email:
            self.email_provider.send_email(
                recipient=notification.recipient_email,
                subject=notification.subject,
                body=notification.body,
            )
        if send_sms and self.sms_provider and notification.recipient_phone:
            self.sms_provider.send_sms(
                recipient=notification.recipient_phone,
                body=notification.body,
            )