from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    OPENAI_API_KEY: str
    OPENAI_BASE_URL: str | None = None  # e.g. https://api.core42.ai/v1
    LLM_MODEL: str = "gpt-4o"
    LLM_MODEL_CHEAP: str | None = None  # falls back to LLM_MODEL when not set

    DATABASE_URL: str
    DATABASE_URL_SYNC: str

    STORAGE_ROOT: str = "/app/storage"
    FRONTEND_ORIGIN: str = "http://localhost:3000"

    DEV_USER_ID: int = 1

    @property
    def cheap_model(self) -> str:
        return self.LLM_MODEL_CHEAP or self.LLM_MODEL


settings = Settings()
