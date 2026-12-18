from typing import Protocol

from ..services.analysis import Analysis


class LLMProvider(Protocol):
    name: str
    model: str

    def analyze(self, filename: str, text: str, images: list[tuple[bytes, str]], pdf: bytes | None) -> Analysis: ...
