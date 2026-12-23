-- =============================================================================
-- LESSON TYPES + LESSON FORMS SEED (dev / test only — not applied on production)
-- =============================================================================
-- 17-subject catalog. School-wide lesson forms carry payment, capacity, event
-- mode, and age. Subjects opt in via lesson_type_lesson_forms.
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

-- School-wide forms. Policies are derived: one_off + fixed_series => keep/join_class;
-- every other combination => close/staff_assigned.
INSERT INTO public.lesson_forms (
  name, payment_mode, min_participants, max_participants,
  event_mode, series_lesson_count, empty_class_policy, signup_policy,
  min_age, max_age, is_active
)
SELECT v.name, v.payment_mode::public.lesson_form_payment_mode,
  v.min_participants, v.max_participants, v.event_mode::public.lesson_form_event_mode,
  v.series_lesson_count, v.empty_class_policy::public.empty_class_policy,
  v.signup_policy::public.lesson_form_signup_policy, v.min_age, v.max_age, true
FROM (VALUES
  ('Privé', 'subscription', 1, 1, 'recurring', NULL::integer, 'close', 'staff_assigned', NULL::numeric, NULL::numeric),
  ('Duo', 'subscription', 2, 2, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Trio', 'subscription', 3, 3, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Laatbloeiers', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', 21, NULL),
  ('Bandcoaching', 'subscription', 1, 10, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Laatbloeiers Band', 'subscription', 1, 10, 'recurring', NULL, 'close', 'staff_assigned', 21, NULL),
  ('Kampvuurgitaar', 'one_off', 6, 10, 'fixed_series', 8, 'keep', 'join_class', NULL, NULL),
  ('Popkids 8–12', 'one_off', 6, 12, 'fixed_series', 8, 'keep', 'join_class', 8, 12),
  ('Popkoor 12–18', 'one_off', 6, 12, 'fixed_series', 8, 'keep', 'join_class', 12, 18),
  ('Popkoor 18+', 'one_off', 6, 12, 'fixed_series', 8, 'keep', 'join_class', 18, NULL),
  ('DJ School 8–12', 'one_off', 6, 10, 'fixed_series', 8, 'keep', 'join_class', 8, 12),
  ('DJ School 12–16', 'one_off', 6, 10, 'fixed_series', 8, 'keep', 'join_class', 12, 16),
  ('DJ School 18+', 'one_off', 6, 10, 'fixed_series', 8, 'keep', 'join_class', 18, NULL),
  ('Young Beats', 'one_off', 6, 10, 'fixed_series', 8, 'keep', 'join_class', NULL, NULL),
  ('Summer school / City Beats', 'one_off', 6, 12, 'fixed_series', 8, 'keep', 'join_class', NULL, NULL),
  ('Klankenpaleis tot 4 jaar', 'one_off', 4, 8, 'fixed_series', 8, 'keep', 'join_class', 0.5, 4),
  ('Klankenpaleis 4–6 jaar', 'one_off', 4, 8, 'fixed_series', 8, 'keep', 'join_class', 4, 6),
  ('De Muziekclub', 'one_off', 6, 12, 'fixed_series', 8, 'keep', 'join_class', NULL, NULL),
  ('Muziekproductie', 'one_off', 4, 8, 'fixed_series', 8, 'keep', 'join_class', NULL, NULL),
  ('Muziektheorie', 'one_off', 6, 12, 'fixed_series', 8, 'keep', 'join_class', NULL, NULL),
  ('Podiumpresentatie', 'one_off', 4, 10, 'fixed_series', 8, 'keep', 'join_class', NULL, NULL),
  ('Maatwerk', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL),
  ('Intake', 'subscription', 1, 1, 'recurring', NULL, 'close', 'staff_assigned', NULL, NULL)
) AS v(name, payment_mode, min_participants, max_participants,
       event_mode, series_lesson_count, empty_class_policy, signup_policy, min_age, max_age)
WHERE NOT EXISTS (
  SELECT 1 FROM public.lesson_forms lf WHERE lf.name = v.name
);

INSERT INTO public.lesson_type_lesson_forms (lesson_type_id, lesson_form_id, is_active)
SELECT lt.id, lf.id, true
FROM (VALUES
  ('Gitaar', 'Privé'),
  ('Gitaar', 'Duo'),
  ('Gitaar', 'Trio'),
  ('Gitaar', 'Laatbloeiers'),
  ('Gitaar', 'Kampvuurgitaar'),
  ('Drums', 'Privé'),
  ('Drums', 'Duo'),
  ('Drums', 'Trio'),
  ('Drums', 'Laatbloeiers'),
  ('Toetsen', 'Privé'),
  ('Toetsen', 'Duo'),
  ('Toetsen', 'Trio'),
  ('Toetsen', 'Laatbloeiers'),
  ('Zang', 'Privé'),
  ('Zang', 'Duo'),
  ('Zang', 'Trio'),
  ('Zang', 'Popkids 8–12'),
  ('Zang', 'Popkoor 12–18'),
  ('Zang', 'Popkoor 18+'),
  ('Bas', 'Privé'),
  ('Saxofoon', 'Privé'),
  ('Trompet', 'Privé'),
  ('DJ', 'Privé'),
  ('DJ', 'DJ School 8–12'),
  ('DJ', 'DJ School 12–16'),
  ('DJ', 'DJ School 18+'),
  ('DJ', 'Young Beats'),
  ('DJ', 'Summer school / City Beats'),
  ('Band', 'Bandcoaching'),
  ('Band', 'Laatbloeiers Band'),
  ('Klankenpaleis', 'Klankenpaleis tot 4 jaar'),
  ('Klankenpaleis', 'Klankenpaleis 4–6 jaar'),
  ('Muziekclub', 'De Muziekclub'),
  ('Muziekproductie', 'Muziekproductie'),
  ('Muziektheorie', 'Muziektheorie'),
  ('Podiumpresentatie', 'Podiumpresentatie'),
  ('Faders up', 'Privé'),
  ('Anders', 'Maatwerk'),
  ('Meerdere instrumenten', 'Intake')
) AS v(lesson_type_name, lesson_form_name)
JOIN public.lesson_types lt ON lt.name = v.lesson_type_name
JOIN public.lesson_forms lf ON lf.name = v.lesson_form_name
WHERE NOT EXISTS (
  SELECT 1 FROM public.lesson_type_lesson_forms ltlf
  WHERE ltlf.lesson_type_id = lt.id AND ltlf.lesson_form_id = lf.id
);

-- Standard grid: 30 and 60 min × weekly/biweekly.
-- Youth/adult cents scale with duration (30 min weekly base €20.18 / €24.42).
INSERT INTO public.lesson_form_options (
  lesson_form_id, duration_minutes, frequency, price_youth_cents, price_adult_cents
)
SELECT
  lf.id,
  opt.duration_minutes,
  opt.frequency,
  CASE
    WHEN lf.payment_mode = 'one_off' THEN
      ROUND(2018::numeric * opt.duration_minutes / 30)::integer * COALESCE(lf.series_lesson_count, 8)
    WHEN opt.frequency = 'weekly' THEN ROUND(2018::numeric * opt.duration_minutes / 30)::integer
    ELSE ROUND(2127::numeric * opt.duration_minutes / 30)::integer
  END,
  CASE
    WHEN lf.payment_mode = 'one_off' THEN
      ROUND(2442::numeric * opt.duration_minutes / 30)::integer * COALESCE(lf.series_lesson_count, 8)
    WHEN opt.frequency = 'weekly' THEN ROUND(2442::numeric * opt.duration_minutes / 30)::integer
    ELSE ROUND(2573::numeric * opt.duration_minutes / 30)::integer
  END
FROM public.lesson_forms lf
CROSS JOIN (
  VALUES
    (30, 'weekly'::public.lesson_frequency),
    (30, 'biweekly'::public.lesson_frequency),
    (60, 'weekly'::public.lesson_frequency),
    (60, 'biweekly'::public.lesson_frequency)
) AS opt(duration_minutes, frequency)
WHERE NOT EXISTS (
  SELECT 1 FROM public.lesson_form_options lfo
  WHERE lfo.lesson_form_id = lf.id
    AND lfo.duration_minutes = opt.duration_minutes
    AND lfo.frequency = opt.frequency
);
