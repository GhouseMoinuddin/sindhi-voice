"""Room WebSocket delivery tests: audio from one participant reaches the other."""

from __future__ import annotations

import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app


def _read_until(ws, target: str, limit: int = 10) -> dict:
    for _ in range(limit):
        message = ws.receive_json()
        if message.get("type") == target:
            return message
    raise AssertionError(f"Did not receive {target!r} within {limit} messages")


class RoomWebSocketDeliveryTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)
        self._env = patch.dict(os.environ, {"SINDHI_VOICE_MODE": "mock", "GROQ_API_KEY": ""})
        self._env.start()

    def tearDown(self) -> None:
        self._env.stop()

    def _create_and_join(self) -> tuple[dict, dict]:
        host = self.client.post("/api/v1/rooms", json={"name": "Alice", "language_code": "te"}).json()
        guest = self.client.post(
            f"/api/v1/rooms/{host['room_code']}/join",
            json={"name": "Bob", "language_code": "hi"},
        ).json()
        return host, guest

    def test_audio_turn_is_delivered_to_the_other_participant(self) -> None:
        host, guest = self._create_and_join()
        room_id = host["room_id"]
        host_pid = host["participant_id"]
        guest_pid = guest["participant_id"]

        with self.client.websocket_connect(f"/api/v1/rooms/{room_id}/ws?participant_id={host_pid}") as host_ws:
            host_ws.receive_json()  # room_joined
            with self.client.websocket_connect(f"/api/v1/rooms/{room_id}/ws?participant_id={guest_pid}") as guest_ws:
                guest_ws.receive_json()  # room_joined
                _read_until(host_ws, "partner_connected")

                host_ws.send_bytes(b"fake-audio-bytes")
                host_ws.send_json({"type": "end_of_audio"})

                _read_until(host_ws, "translation_started")
                sent = _read_until(host_ws, "turn_sent")
                self.assertTrue(sent["is_outgoing"])
                self.assertEqual(sent["from_participant_id"], host_pid)
                self.assertTrue(sent["simulated"])
                self.assertIn("transcript", sent)
                self.assertIn("translated_text", sent)

                received = _read_until(guest_ws, "turn_received")
                self.assertFalse(received["is_outgoing"])
                self.assertEqual(received["from_participant_id"], host_pid)
                self.assertEqual(received["to_participant_id"], guest_pid)
                self.assertEqual(received["source_lang"], "te")
                self.assertEqual(received["target_lang"], "hi")
                self.assertTrue(received["simulated"])

    def test_reverse_direction_uses_recipient_language(self) -> None:
        host, guest = self._create_and_join()
        room_id = host["room_id"]
        host_pid = host["participant_id"]
        guest_pid = guest["participant_id"]

        with self.client.websocket_connect(f"/api/v1/rooms/{room_id}/ws?participant_id={host_pid}") as host_ws:
            host_ws.receive_json()
            with self.client.websocket_connect(f"/api/v1/rooms/{room_id}/ws?participant_id={guest_pid}") as guest_ws:
                guest_ws.receive_json()
                _read_until(host_ws, "partner_connected")

                guest_ws.send_bytes(b"reply-audio")
                guest_ws.send_json({"type": "end_of_audio"})

                _read_until(guest_ws, "turn_sent")
                received = _read_until(host_ws, "turn_received")
                self.assertEqual(received["from_participant_id"], guest_pid)
                self.assertEqual(received["source_lang"], "hi")
                self.assertEqual(received["target_lang"], "te")

    def test_unknown_participant_is_rejected(self) -> None:
        host, _ = self._create_and_join()
        with self.client.websocket_connect(
            f"/api/v1/rooms/{host['room_id']}/ws?participant_id=not-in-room"
        ) as ws:
            message = ws.receive_json()
            self.assertEqual(message.get("code"), "participant_not_found")


if __name__ == "__main__":
    unittest.main()