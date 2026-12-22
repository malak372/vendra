USE shopdb_full;

ALTER TABLE events
    ADD INDEX idx_events_session_occurred
        (session_id, occurred_at),
    ALGORITHM=INPLACE,
    LOCK=NONE;
