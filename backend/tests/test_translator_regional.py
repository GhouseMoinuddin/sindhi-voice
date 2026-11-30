"""Tests that regional identity context reaches the translation model prompt."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

_PROJECT_ROOT = Path(__file__).resolve().parents[2]
_ML_DIRECTORY = _PROJECT_ROOT / "ml"
if str(_ML_DIRECTORY) not in sys.path:
    sys.path.insert(0, str(_ML_DIRECTORY))

from src import translator  # noqa: E402


class _Message:
    content = "नमस्ते"


class _Choice:
    message = _Message()


class _Response:
    choices = [_Choice()]


class TranslatorRegionalContextTests(unittest.TestCase):
    def test_regional_context_is_sent_to_the_model(self) -> None:
        fake_client = MagicMock()
        fake_client.chat.completions.create.return_value = _Response()

        with (
            patch.object(translator, "Groq", return_value=fake_client),
            patch.object(translator, "get_groq_api_key", return_value="test-key"),
        ):
            result = translator.translate_text(
                text="అరే భయ్యా, meeting కి రా",
                source_lang="te",
                target_lang="hi",
                dialect_hint="Rayalaseema Telugu",
                speaking_style="casual",
                regional_slang=False,
            )

        self.assertIsNone(result["error"])
        self.assertEqual(result["translated_text"], "नमस्ते")

        _, kwargs = fake_client.chat.completions.create.call_args
        user_message = kwargs["messages"][1]["content"]
        self.assertIn("Rayalaseema Telugu", user_message)
        self.assertIn("Speaking style: casual", user_message)
        self.assertIn("Regional expressions: disabled", user_message)
        self.assertIn("Do NOT invent slang", user_message)

    def test_empty_text_is_rejected(self) -> None:
        with self.assertRaises(ValueError):
            translator.translate_text(text="   ", source_lang="te", target_lang="hi")


if __name__ == "__main__":
    unittest.main()