"""Repository for optional sleep tracking: goals, bedtime sessions, logs, and analytics."""

import time
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from bot.database.db import get_db

DEFAULT_SLEEP_GOALS: Dict[str, Any] = {
    "track_sleep": 0,
    "target_minutes": 480,
    "track_quality": 0,
    "reminder_enabled": 0,
    "reminder_time": "23:00",
    "last_reminder_date": None,
}


def compute_sleep_timestamps(
    wake_date: str,
    bedtime_hm: str,
    wake_hm: str,
    utc_offset: int,
) -> Tuple[int, int, int]:
    """
    Compute (bedtime_ts, wake_ts, duration_minutes) by comparing local wake time vs bedtime.
    If bedtime_hm >= wake_hm (e.g. 23:30 to 07:15), bedtime is treated as the previous calendar day.
    Raises ValueError on invalid format or invalid duration (must be 1..1440 minutes).
    """
    try:
        wake_local = datetime.strptime(f"{wake_date} {wake_hm}", "%Y-%m-%d %H:%M")
        bed_local = datetime.strptime(f"{wake_date} {bedtime_hm}", "%Y-%m-%d %H:%M")
    except ValueError as exc:
        raise ValueError("Время должно быть в формате ЧЧ:ММ") from exc

    if bed_local == wake_local:
        raise ValueError("Время отхода ко сну и пробуждения не должны совпадать")

    if bed_local > wake_local:
        bed_local -= timedelta(days=1)

    offset_td = timedelta(hours=utc_offset)
    bed_utc = (bed_local - offset_td).replace(tzinfo=timezone.utc)
    wake_utc = (wake_local - offset_td).replace(tzinfo=timezone.utc)

    bedtime_ts = int(bed_utc.timestamp())
    wake_ts = int(wake_utc.timestamp())
    duration_minutes = round((wake_ts - bedtime_ts) / 60)

    if duration_minutes < 1 or duration_minutes > 1440:
        raise ValueError("Длительность сна должна быть от 1 минуты до 24 часов")

    return bedtime_ts, wake_ts, duration_minutes


async def get_sleep_goals(user_id: int) -> Dict[str, Any]:
    """Retrieve user's sleep tracking settings and targets."""
    async with get_db() as db:
        query = "SELECT * FROM sleep_goals WHERE user_id = ?;"
        async with db.execute(query, (user_id,)) as cursor:
            row = await cursor.fetchone()
            if row:
                return dict(row)
    return {"user_id": user_id, **DEFAULT_SLEEP_GOALS}


async def update_sleep_goals(
    user_id: int,
    track_sleep: Optional[bool] = None,
    target_minutes: Optional[int] = None,
    track_quality: Optional[bool] = None,
    reminder_enabled: Optional[bool] = None,
    reminder_time: Optional[str] = None,
) -> Dict[str, Any]:
    """Partially update sleep tracking preferences and return the updated row."""
    current = await get_sleep_goals(user_id)

    new_track = int(track_sleep) if track_sleep is not None else int(current["track_sleep"])
    new_target = (
        max(240, min(840, int(target_minutes)))
        if target_minutes is not None
        else int(current["target_minutes"])
    )
    new_quality = int(track_quality) if track_quality is not None else int(current["track_quality"])
    new_rem_enabled = (
        int(reminder_enabled)
        if reminder_enabled is not None
        else int(current["reminder_enabled"])
    )
    new_rem_time = reminder_time if reminder_time is not None else str(current["reminder_time"])
    # Reset last reminder date when reminder time changes so new time fires cleanly
    new_last_rem = None if reminder_time is not None else current.get("last_reminder_date")

    async with get_db() as db:
        query = """
        INSERT INTO sleep_goals (
            user_id, track_sleep, target_minutes, track_quality,
            reminder_enabled, reminder_time, last_reminder_date, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
            track_sleep = excluded.track_sleep,
            target_minutes = excluded.target_minutes,
            track_quality = excluded.track_quality,
            reminder_enabled = excluded.reminder_enabled,
            reminder_time = excluded.reminder_time,
            last_reminder_date = excluded.last_reminder_date,
            updated_at = CURRENT_TIMESTAMP
        RETURNING *;
        """
        async with db.execute(
            query,
            (
                user_id,
                new_track,
                new_target,
                new_quality,
                new_rem_enabled,
                new_rem_time,
                new_last_rem,
            ),
        ) as cursor:
            row = await cursor.fetchone()
            await db.commit()
            return dict(row) if row else await get_sleep_goals(user_id)


async def update_last_sleep_reminder_date(user_id: int, reminder_date: str) -> None:
    """Record date when bedtime reminder was dispatched to prevent duplicate pushes."""
    async with get_db() as db:
        await db.execute(
            "UPDATE sleep_goals SET last_reminder_date = ? WHERE user_id = ?;",
            (reminder_date, user_id),
        )
        await db.commit()


async def get_all_users_with_sleep_reminders() -> List[Dict[str, Any]]:
    """Retrieve users who enabled both sleep tracking and bedtime reminders."""
    async with get_db() as db:
        query = """
        SELECT u.user_id, u.utc_offset, u.notifications_muted_until,
               sg.reminder_time, sg.last_reminder_date
        FROM users u
        JOIN sleep_goals sg ON sg.user_id = u.user_id
        WHERE sg.track_sleep = 1 AND sg.reminder_enabled = 1;
        """
        async with db.execute(query) as cursor:
            rows = await cursor.fetchall()
            return [dict(r) for r in rows]


async def get_active_sleep(user_id: int) -> Optional[Dict[str, Any]]:
    """Return currently running bedtime session if user pressed 'Went to bed'."""
    async with get_db() as db:
        query = "SELECT * FROM active_sleep_sessions WHERE user_id = ?;"
        async with db.execute(query, (user_id,)) as cursor:
            row = await cursor.fetchone()
            return dict(row) if row else None


async def start_sleep_session(
    user_id: int,
    bedtime_ts: Optional[int] = None,
    utc_offset: int = 3,
) -> Dict[str, Any]:
    """Record bedtime timestamp when user starts sleeping."""
    ts = int(bedtime_ts if bedtime_ts is not None else time.time())
    local_dt = datetime.fromtimestamp(ts, tz=timezone.utc) + timedelta(hours=utc_offset)
    local_date = local_dt.strftime("%Y-%m-%d")
    local_hm = local_dt.strftime("%H:%M")

    async with get_db() as db:
        query = """
        INSERT INTO active_sleep_sessions (
            user_id, bedtime_ts, bedtime_local_date, bedtime_local_hm
        )
        VALUES (?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
            bedtime_ts = excluded.bedtime_ts,
            bedtime_local_date = excluded.bedtime_local_date,
            bedtime_local_hm = excluded.bedtime_local_hm,
            created_at = CURRENT_TIMESTAMP
        RETURNING *;
        """
        async with db.execute(query, (user_id, ts, local_date, local_hm)) as cursor:
            row = await cursor.fetchone()
            await db.commit()
            return dict(row) if row else {}


async def cancel_sleep_session(user_id: int) -> bool:
    """Cancel an active sleep session without saving a log entry."""
    async with get_db() as db:
        cursor = await db.execute(
            "DELETE FROM active_sleep_sessions WHERE user_id = ?;",
            (user_id,),
        )
        await db.commit()
        return cursor.rowcount > 0


async def log_sleep_entry(
    user_id: int,
    logged_date: str,
    bedtime_ts: int,
    wake_ts: int,
    bedtime_hm: str,
    wake_hm: str,
    quality: Optional[int] = None,
) -> Dict[str, Any]:
    """Save a completed sleep interval and compute duration strictly from timestamps."""
    duration_minutes = round((wake_ts - bedtime_ts) / 60)
    if duration_minutes < 1 or duration_minutes > 1440:
        raise ValueError("Длительность сна должна быть от 1 минуты до 24 часов")

    clean_quality: Optional[int] = None
    if quality is not None:
        q_int = int(quality)
        if 1 <= q_int <= 5:
            clean_quality = q_int
        else:
            raise ValueError("Оценка качества сна должна быть от 1 до 5")

    async with get_db() as db:
        query = """
        INSERT INTO sleep_logs (
            user_id, logged_date, bedtime_ts, wake_ts,
            bedtime_hm, wake_hm, duration_minutes, quality
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        RETURNING *;
        """
        async with db.execute(
            query,
            (
                user_id,
                logged_date,
                int(bedtime_ts),
                int(wake_ts),
                bedtime_hm,
                wake_hm,
                duration_minutes,
                clean_quality,
            ),
        ) as cursor:
            row = await cursor.fetchone()
            await db.commit()
            return dict(row) if row else {}


async def finish_sleep_session(
    user_id: int,
    local_date: str,
    utc_offset: int,
    wake_ts: Optional[int] = None,
    bedtime_hm: Optional[str] = None,
    wake_hm: Optional[str] = None,
    quality: Optional[int] = None,
) -> Optional[Dict[str, Any]]:
    """
    Complete active sleep session by comparing wake time against bedtime.
    Supports optional user override of bedtime_hm / wake_hm before saving.
    """
    session = await get_active_sleep(user_id)
    if not session:
        return None

    if bedtime_hm and wake_hm:
        bed_ts, end_ts, _ = compute_sleep_timestamps(
            wake_date=local_date,
            bedtime_hm=bedtime_hm,
            wake_hm=wake_hm,
            utc_offset=utc_offset,
        )
        save_date = local_date
        save_bed_hm = bedtime_hm
        save_wake_hm = wake_hm
    else:
        bed_ts = int(session["bedtime_ts"])
        end_ts = int(wake_ts if wake_ts is not None else time.time())
        wake_local = datetime.fromtimestamp(end_ts, tz=timezone.utc) + timedelta(hours=utc_offset)
        save_date = wake_local.strftime("%Y-%m-%d")
        save_bed_hm = str(session["bedtime_local_hm"])
        save_wake_hm = wake_local.strftime("%H:%M")

    entry = await log_sleep_entry(
        user_id=user_id,
        logged_date=save_date,
        bedtime_ts=bed_ts,
        wake_ts=end_ts,
        bedtime_hm=save_bed_hm,
        wake_hm=save_wake_hm,
        quality=quality,
    )
    await cancel_sleep_session(user_id)
    return entry


async def get_sleep_logs_for_date(user_id: int, logged_date: str) -> List[Dict[str, Any]]:
    """Retrieve all sleep intervals logged on a specific wake-up date."""
    async with get_db() as db:
        query = """
        SELECT * FROM sleep_logs
        WHERE user_id = ? AND logged_date = ?
        ORDER BY bedtime_ts ASC, id ASC;
        """
        async with db.execute(query, (user_id, logged_date)) as cursor:
            rows = await cursor.fetchall()
            return [dict(r) for r in rows]


async def get_daily_sleep_summary(user_id: int, logged_date: str) -> Dict[str, Any]:
    """Return aggregated total sleep minutes and optional average quality for the given date."""
    async with get_db() as db:
        query = """
        SELECT
            COALESCE(SUM(duration_minutes), 0) AS total_minutes,
            AVG(quality) AS avg_quality,
            COUNT(*) AS entries_count
        FROM sleep_logs
        WHERE user_id = ? AND logged_date = ?;
        """
        async with db.execute(query, (user_id, logged_date)) as cursor:
            row = await cursor.fetchone()
            if not row:
                return {"total_minutes": 0, "avg_quality": None, "entries_count": 0}
            avg_q = round(float(row["avg_quality"]), 1) if row["avg_quality"] is not None else None
            return {
                "total_minutes": int(row["total_minutes"]),
                "avg_quality": avg_q,
                "entries_count": int(row["entries_count"]),
            }


async def delete_sleep_log(sleep_id: int, user_id: int) -> bool:
    """Delete a sleep log entry with strict user ownership check."""
    async with get_db() as db:
        cursor = await db.execute(
            "DELETE FROM sleep_logs WHERE id = ? AND user_id = ?;",
            (sleep_id, user_id),
        )
        await db.commit()
        return cursor.rowcount > 0


async def get_weekly_sleep_stats(
    user_id: int, start_date: str, end_date: str
) -> Dict[str, Any]:
    """Retrieve daily total sleep minutes, quality averages, and recent entries in range."""
    async with get_db() as db:
        agg_query = """
        SELECT
            logged_date,
            COALESCE(SUM(duration_minutes), 0) AS total_minutes,
            AVG(quality) AS avg_quality
        FROM sleep_logs
        WHERE user_id = ? AND logged_date BETWEEN ? AND ?
        GROUP BY logged_date
        ORDER BY logged_date ASC;
        """
        daily_minutes: Dict[str, int] = {}
        daily_quality: Dict[str, float] = {}
        async with db.execute(agg_query, (user_id, start_date, end_date)) as cursor:
            for r in await cursor.fetchall():
                daily_minutes[r["logged_date"]] = int(r["total_minutes"])
                if r["avg_quality"] is not None:
                    daily_quality[r["logged_date"]] = round(float(r["avg_quality"]), 1)

        recent_query = """
        SELECT * FROM sleep_logs
        WHERE user_id = ? AND logged_date BETWEEN ? AND ?
        ORDER BY logged_date DESC, wake_ts DESC
        LIMIT 10;
        """
        async with db.execute(recent_query, (user_id, start_date, end_date)) as cursor:
            recent = [dict(r) for r in await cursor.fetchall()]

        return {
            "daily_minutes": daily_minutes,
            "daily_quality": daily_quality,
            "recent": recent,
        }
