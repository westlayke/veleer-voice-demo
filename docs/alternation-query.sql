-- Scripted lines All vs None, from real calls that Settings > "Alternate" assigned (Phase 3, Dec 17 2026).
-- D1 activity database, table events (at, device, name, session, role, text). One row per conversation, then averaged per mode.
-- Hand-picked modes ("(chosen)") and test runs ("(test setting)") are left out.
WITH arm AS (
  SELECT session, CASE WHEN text LIKE 'Settings: scripted lines none%' THEN 'none' ELSE 'all' END AS mode, min(at) AS started
  FROM events WHERE role = 'step' AND text LIKE 'Settings: scripted lines %(alternate,%' GROUP BY session
), per AS (
  SELECT a.mode, a.session,
    sum(e.role = 'saved') AS saves,
    sum(e.role = 'user' AND lower(e.text) LIKE '%are you there%') AS are_you_there,
    sum(e.role = 'step' AND e.text LIKE 'Guard:%') AS guards,
    sum(e.role = 'step' AND e.text LIKE '%said twice%') AS said_twice,
    sum(e.role = 'step' AND e.text LIKE '%gave up%') AS give_ups,
    sum(e.role = 'step' AND e.text LIKE '%not taken as a yes%') AS yes_refused,
    (julianday(max(e.at)) - julianday(min(e.at))) * 1440 AS minutes
  FROM arm a JOIN events e ON e.session = a.session GROUP BY a.mode, a.session
)
SELECT mode, count(*) AS conversations, round(avg(saves), 2) AS saves, round(avg(are_you_there), 2) AS are_you_there,
  round(avg(guards), 2) AS guards, round(avg(said_twice), 2) AS said_twice, round(avg(give_ups), 2) AS give_ups,
  round(avg(yes_refused), 2) AS yes_refused, round(avg(minutes), 1) AS minutes
FROM per GROUP BY mode;
