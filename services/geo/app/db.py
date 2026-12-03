import os

import psycopg


def check_database() -> bool:
    """Return True only when a real connection and query succeed."""
    url = os.getenv("DATABASE_URL")
    if not url:
        return False

    try:
        with psycopg.connect(url, connect_timeout=2) as connection:
            with connection.cursor() as cursor:
                cursor.execute("select 1")
                return cursor.fetchone() == (1,)
    except psycopg.Error:
        return False
