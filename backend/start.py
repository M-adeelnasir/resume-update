"""Dev container entrypoint: wait for DB, migrate, seed, then start uvicorn.

Written in Python (not shell) so Windows CRLF and chmod issues with volume mounts
can't break the boot path.
"""
import os
import subprocess
import sys
import time

import psycopg2


def wait_for_db(timeout_s: int = 60) -> None:
    raw = os.environ.get("DATABASE_URL_SYNC", "")
    url = raw.replace("postgresql+psycopg2://", "postgresql://")
    if not url:
        print("DATABASE_URL_SYNC is not set", file=sys.stderr)
        sys.exit(1)

    deadline = time.time() + timeout_s
    attempt = 0
    while time.time() < deadline:
        attempt += 1
        try:
            psycopg2.connect(url).close()
            print(f"DB ready after {attempt} attempts")
            return
        except Exception as e:
            print(f"  waiting for DB (attempt {attempt}): {e}")
            time.sleep(1)
    print("DB never became ready", file=sys.stderr)
    sys.exit(1)


def main() -> None:
    wait_for_db()
    print("Applying migrations…")
    subprocess.run(["alembic", "upgrade", "head"], check=True)
    print("Seeding dev user…")
    subprocess.run([sys.executable, "-m", "app.db.seed"], check=True)
    print("Starting API…")
    os.execvp(
        "uvicorn",
        ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"],
    )


if __name__ == "__main__":
    main()
