-- =============================================================================
-- LESSON TYPES + OFFERINGS SEED (dev / test only — not applied on production)
-- =============================================================================
-- 17-subject catalog. Offerings carry payment, capacity, event mode, and age.
-- =============================================================================

INSERT INTO public.lesson_types (name, description, icon, color, cost_center, is_active)
SELECT * FROM (VALUES
  ('Gitaar', NULL, 'LuGuitar', '#FF9500', NULL, true),
  ('Drums', NULL, 'LuDrum', '#DC2626', NULL, true),
  ('Toetsen', 'Keyboard lessons', 'LuPiano', '#3B82F6', NULL, true),
  ('Zang', 'Learn to sing', 'LuMic', '#EC4899', NULL, true),
  ('Bas', NULL, 'GiGuitarBassHead', '#9333EA', NULL, true),
  ('Saxofoon', NULL, 'GiSaxophone', '#FFB8A6', NULL, true),
  ('Trompet', NULL, 'LuMusic', '#F97316', NULL, true),
  ('DJ', NULL, 'LuHeadphones', '#F59E0B', NULL, true),
  ('Band', NULL, 'HiUserGroup', '#6366F1', NULL, true),
  ('Klankenpaleis', NULL, 'LuBaby', '#F472B6', NULL, true),
  ('Muziekclub', NULL, 'LuUsers', '#14B8A6', NULL, true),
  ('Muziekproductie', NULL, 'LuAudioLines', '#0EA5E9', NULL, true),
  ('Muziektheorie', NULL, 'LuBookOpen', '#8B5CF6', NULL, true),
  ('Podiumpresentatie', NULL, 'LuMicVocal', '#EF4444', NULL, true),
  ('Faders up', NULL, 'LuSlidersHorizontal', '#64748B', NULL, true),
  ('Anders', 'Maatwerk of huur', 'LuCircleHelp', '#6B7280', NULL, true),
  ('Meerdere instrumenten', 'Intake of combinatie', 'LuLayers', '#78716C', NULL, true)
) AS v(name, description, icon, color, cost_center, is_active)
WHERE NOT EXISTS (SELECT 1 FROM public.lesson_types WHERE lesson_types.name = v.name);

-- Offerings: 1-op-1 / duo / program variants per subject.
INSERT INTO public.offerings (
  lesson_type_id, name, payment_mode, min_participants, max_participants,
  event_mode, series_lesson_count, empty_class_policy, signup_policy,
  min_age, max_age, is_active
)
SELECT lt.id, v.offering_name, v.payment_mode::public.offering_payment_mode,
  v.min_participants, v.max_participants, v.event_mode::public.offering_event_mode,
  v.series_lesson_count, v.empty_class_policy::public.empty_class_policy,
  v.signup_policy::public.offering_signup_policy, v.min_age, v.max_age, true
FROM (VALUES
  ('Gitaar', '1-op-1', 'subscription', 1, 1, 'recurring', NULL::integer, 'close', 'staff_assigned', NULL::numeric, NULL::numeric),
  ('Gitaar', 'Duo', 'subscription', 2, 2, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Gitaar', 'Kampvuurgitaar', 'one_off', 6, 10, 'fixed_series', 8, 'keep', 'join_class', NULL, NULL),
  ('Gitaar', 'Laatbloeiers 21+', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', 21, NULL),
  ('Drums', '1-op-1', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Drums', 'Duo', 'subscription', 2, 2, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Drums', 'Laatbloeiers 21+', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', 21, NULL),
  ('Toetsen', '1-op-1', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Toetsen', 'Duo', 'subscription', 2, 2, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Toetsen', 'Laatbloeiers 21+', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', 21, NULL),
  ('Zang', '1-op-1', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Zang', 'Duo', 'subscription', 2, 2, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Zang', 'Zangkoor kids 8–12', 'one_off', 6, 12, 'fixed_series', 8, 'keep', 'join_class', 8, 12),
  ('Zang', 'Zangkoor 13+', 'one_off', 6, 12, 'fixed_series', 8, 'keep', 'join_class', 13, NULL),
  ('Zang', 'Singer/Songwriter', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Bas', '1-op-1', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Saxofoon', '1-op-1', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Trompet', '1-op-1', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('DJ', '1-op-1', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('DJ', 'DJ School 8–12', 'one_off', 6, 10, 'fixed_series', 8, 'keep', 'join_class', 8, 12),
  ('DJ', 'DJ School 12–16', 'one_off', 6, 10, 'fixed_series', 8, 'keep', 'join_class', 12, 16),
  ('DJ', 'DJ School 18+', 'one_off', 6, 10, 'fixed_series', 8, 'keep', 'join_class', 18, NULL),
  ('DJ', 'Young Beats', 'one_off', 6, 10, 'fixed_series', 8, 'keep', 'join_class', NULL, NULL),
  ('DJ', 'Summer school / City Beats', 'one_off', 6, 12, 'fixed_series', 8, 'keep', 'join_class', NULL, NULL),
  ('Band', 'Spelen in een band', 'subscription', 1, 10, 'recurring', NULL, 'keep', 'join_class', NULL, NULL),
  ('Band', 'Laatbloeiers Band 21+', 'subscription', 1, 10, 'recurring', NULL, 'keep', 'join_class', 21, NULL),
  ('Klankenpaleis', 'tot 4 jaar', 'one_off', 4, 8, 'fixed_series', 8, 'keep', 'join_class', 0.5, 4),
  ('Klankenpaleis', '4–6 jaar', 'one_off', 4, 8, 'fixed_series', 8, 'keep', 'join_class', 4, 6),
  ('Muziekclub', 'Groep', 'one_off', 6, 12, 'fixed_series', 8, 'keep', 'join_class', NULL, NULL),
  ('Muziekproductie', 'Groep', 'one_off', 4, 8, 'fixed_series', 8, 'keep', 'join_class', NULL, NULL),
  ('Muziektheorie', 'Groep', 'one_off', 6, 12, 'fixed_series', 8, 'keep', 'join_class', NULL, NULL),
  ('Podiumpresentatie', 'Groep', 'one_off', 4, 10, 'fixed_series', 8, 'keep', 'join_class', NULL, NULL),
  ('Faders up', '1-op-1', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Anders', 'Maatwerk', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Meerdere instrumenten', 'Intake', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL)
) AS v(lesson_type_name, offering_name, payment_mode, min_participants, max_participants,
       event_mode, series_lesson_count, empty_class_policy, signup_policy, min_age, max_age)
JOIN public.lesson_types lt ON lt.name = v.lesson_type_name
WHERE NOT EXISTS (
  SELECT 1 FROM public.offerings o
  WHERE o.lesson_type_id = lt.id AND o.name = v.offering_name
);

-- Standard grid: 30 and 60 min × weekly/biweekly.
-- Youth/adult cents scale with duration (30 min weekly base €20.18 / €24.42).
INSERT INTO public.offering_options (
  offering_id, duration_minutes, frequency, price_youth_cents, price_adult_cents
)
SELECT
  o.id,
  opt.duration_minutes,
  opt.frequency,
  CASE
    WHEN o.payment_mode = 'one_off' THEN
      ROUND(2018::numeric * opt.duration_minutes / 30)::integer * COALESCE(o.series_lesson_count, 8)
    WHEN opt.frequency = 'weekly' THEN ROUND(2018::numeric * opt.duration_minutes / 30)::integer
    ELSE ROUND(2127::numeric * opt.duration_minutes / 30)::integer
  END,
  CASE
    WHEN o.payment_mode = 'one_off' THEN
      ROUND(2442::numeric * opt.duration_minutes / 30)::integer * COALESCE(o.series_lesson_count, 8)
    WHEN opt.frequency = 'weekly' THEN ROUND(2442::numeric * opt.duration_minutes / 30)::integer
    ELSE ROUND(2573::numeric * opt.duration_minutes / 30)::integer
  END
FROM public.offerings o
CROSS JOIN (
  VALUES
    (30, 'weekly'::public.lesson_frequency),
    (30, 'biweekly'::public.lesson_frequency),
    (60, 'weekly'::public.lesson_frequency),
    (60, 'biweekly'::public.lesson_frequency)
) AS opt(duration_minutes, frequency)
WHERE NOT EXISTS (
  SELECT 1 FROM public.offering_options oo
  WHERE oo.offering_id = o.id
    AND oo.duration_minutes = opt.duration_minutes
    AND oo.frequency = opt.frequency
);
