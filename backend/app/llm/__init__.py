import logging

from ..config import settings

log = logging.getLogger("wathiq.llm")
_provider = None
_ready = False


def get_provider():
    """المزوّد الحالي، أو None إن لم يُضبط مفتاح."""
    global _provider, _ready
    if _ready:
        return _provider
    _ready = True
    if settings.mock_llm:
        from .mock import MockProvider

        _provider = MockProvider()
    elif settings.gemini_api_key.strip():
        from .gemini import GeminiProvider

        _provider = GeminiProvider(settings.gemini_api_key.strip(), settings.gemini_model)
    else:
        log.warning("لا يوجد GEMINI_API_KEY: التحليل الذكي معطّل")
    return _provider


def reset_provider() -> None:
    global _ready, _provider
    _ready, _provider = False, None
