from dotenv import load_dotenv

load_dotenv()

import os
import psycopg2
from supabase import create_client


def main():
    supabase = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])
    conn = psycopg2.connect(os.environ["DATABASE_URL"])
    conn.autocommit = False
    with conn, conn.cursor() as cur:
        cur.execute("""
          select id, video_path
          from verification_jobs
          where status='done' and delete_after < now()
          limit 200
        """)
        rows = cur.fetchall()
        if not rows:
            conn.commit()
            return

        paths = [r[1] for r in rows]
        # delete from storage
        supabase.storage.from_("claim-videos").remove(paths)

        # optionally clear path to avoid re-delete attempts
        cur.execute("""
          update verification_jobs
          set video_path='', updated_at=now()
          where id = any(%s)
        """, ([r[0] for r in rows],))
        conn.commit()

if __name__ == "__main__":
    main()