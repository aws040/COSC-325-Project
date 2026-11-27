from Core.notifications.external import (
    ExternalNotification,
    ExternalNotificationDispatcher,
)


class FakeEmailProvider:
    def __init__(self):
        self.deliveries = []

    def send_email(self, *, recipient, subject, body):
        self.deliveries.append((recipient, subject, body))


class FakeSmsProvider:
    def __init__(self):
        self.deliveries = []

    def send_sms(self, *, recipient, body):
        self.deliveries.append((recipient, body))


def test_external_dispatch_requires_an_explicit_channel_and_provider():
    notification = ExternalNotification(
        recipient_email="owner@example.com",
        recipient_phone="555-0100",
        subject="New message",
        body="You have a message about Biscuit.",
    )
    email = FakeEmailProvider()
    sms = FakeSmsProvider()
    dispatcher = ExternalNotificationDispatcher(email, sms)

    dispatcher.dispatch(notification)
    assert email.deliveries == []
    assert sms.deliveries == []

    dispatcher.dispatch(notification, send_email=True)
    assert email.deliveries == [
        ("owner@example.com", "New message", "You have a message about Biscuit.")
    ]
    assert sms.deliveries == []

    dispatcher.dispatch(notification, send_sms=True)
    assert sms.deliveries == [
        ("555-0100", "You have a message about Biscuit.")
    ]


def test_external_dispatch_without_providers_is_a_safe_no_op():
    notification = ExternalNotification(
        recipient_email="owner@example.com",
        recipient_phone="555-0100",
        subject="New message",
        body="You have a message.",
    )

    ExternalNotificationDispatcher().dispatch(
        notification, send_email=True, send_sms=True
    )