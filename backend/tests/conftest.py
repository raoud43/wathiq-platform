import os
import tempfile

_tmp = tempfile.mkdtemp()
os.environ.update(DATABASE_URL=f"sqlite:///{_tmp}/t.db", MOCK_LLM="true", SECRET_KEY="test-secret-test-secret-test-secret",
                  ADMIN_EMAIL="boss@kacare.test", ADMIN_PASSWORD="Boss-pass-123", ADMIN_NAME="المدير")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c
