from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./wathiq.db"
    secret_key: str = "dev-only-change-me"
    token_ttl_hours: int = 24 * 7

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    mock_llm: bool = False

    # المدير الأول يُنشأ عند أول تشغيل من هذه القيم (لا بيانات وهمية)
    admin_email: str = ""
    admin_password: str = ""
    admin_name: str = "مدير التميز"

    org_name: str = "إدارة التميز المؤسسي"
    max_upload_mb: int = 15


settings = Settings()
