"""Regression tests for the room create/join/get flow and 404 handling."""

from __future__ import annotations

import unittest
import uuid

from fastapi.testclient import TestClient

from app.main import app


class RoomsEndpointTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)

    def _create(self, name: str, language_code: str = "te") -> dict:
        response = self.client.post(
            "/api/v1/rooms",
            json={"name": name, "language_code": language_code},
        )
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_create_join_get_flow(self) -> None:
        host = self._create("Alice")
        self.assertEqual(len(host["room_code"]), 8)
        code = host["room_code"]
        room_id = host["room_id"]

        join = self.client.post(
            f"/api/v1/rooms/{code}/join",
            json={"name": "Bob", "language_code": "hi"},
        )
        self.assertEqual(join.status_code, 200)
        self.assertEqual(join.json()["room_code"], code)
        self.assertEqual(join.json()["other_participant"]["name"], "Alice")

        detail = self.client.get(f"/api/v1/rooms/{room_id}")
        self.assertEqual(detail.status_code, 200)
        body = detail.json()
        self.assertEqual(body["participant_count"], 2)
        self.assertTrue(body["is_full"])

    def test_room_is_limited_to_two_participants(self) -> None:
        host = self._create("Host")
        code = host["room_code"]
        self.assertEqual(
            self.client.post(
                f"/api/v1/rooms/{code}/join",
                json={"name": "Second", "language_code": "hi"},
            ).status_code,
            200,
        )
        third = self.client.post(
            f"/api/v1/rooms/{code}/join",
            json={"name": "Third", "language_code": "te"},
        )
        self.assertEqual(third.status_code, 409)

    def test_invalid_room_code_returns_404(self) -> None:
        missing = str(uuid.uuid4())[:8].upper()
        response = self.client.post(
            f"/api/v1/rooms/{missing}/join",
            json={"name": "Nobody", "language_code": "te"},
        )
        self.assertEqual(response.status_code, 404)

    def test_join_is_case_insensitive(self) -> None:
        host = self._create("CaseHost")
        code = host["room_code"]
        response = self.client.post(
            f"/api/v1/rooms/{code.lower()}/join",
            json={"name": "Guest", "language_code": "hi"},
        )
        self.assertEqual(response.status_code, 200)


if __name__ == "__main__":
    unittest.main()