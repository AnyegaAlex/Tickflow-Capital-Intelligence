"""The removed /sentry-debug/ endpoint must not be a public path, and the
Sentry filter must drop only its events, not every URL containing /debug/.
"""
from django.test import SimpleTestCase, TestCase

from authentication.middleware import PUBLIC_PATHS
from sentiment_driven_stock_price_prediction_engine.sentry_config import before_send


class SentryDebugPathTests(TestCase):

    def test_sentry_debug_is_not_a_public_path(self):
        self.assertNotIn('/sentry-debug/', PUBLIC_PATHS)

    def test_sentry_debug_request_without_key_is_rejected(self):
        response = self.client.get('/sentry-debug/')
        self.assertNotEqual(response.status_code, 200)


class SentryFilterTests(SimpleTestCase):

    def _event(self, url):
        return {'request': {'url': url}, 'message': 'x'}

    def test_drops_sentry_debug_events(self):
        self.assertIsNone(before_send(self._event('https://h/sentry-debug/'), {}))

    def test_keeps_errors_on_unrelated_debug_urls(self):
        event = self._event('https://h/api/v1/debug/report/')
        self.assertIsNotNone(before_send(event, {}))
