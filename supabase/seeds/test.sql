-- =============================================================================
-- TEST SEED (RLS / CI only — not for production)
-- =============================================================================
-- Requires supabase/seeds/bootstrap.sql and supabase/seeds/lesson-types.sql to run first.
-- These users are seeded in auth.users for local/preview testing.
-- Password for all users: "password"
-- RLS policies rely on public.current_user_id() matching these values
-- =============================================================================

-- -----------------------------------------------------------------------------
-- UUID STRUCTURE
-- -----------------------------------------------------------------------------
-- UUID format: TTTTTTTT-IIII-0000-0000-000000000000
--   TTTTTTTT: Type prefix (first 8 hex digits)
--   IIII: Index (4 hex digits, 1-based, zero-padded)
--   Rest: 0000-0000-000000000000
--
-- Type prefixes:
--   10000000 = site_admin
--   20000000 = admin
--   30000000 = staff
--   40000000 = teacher
--   50000000 = student
--   60000000 = user (no role, no teacher, no student)
--   70000000 = project_domain
--   71000000 = project_label
--   72000000 = project
--   73000000 = lesson_group
--   74000000 = lesson_signup_request
--   75000000 = trial_lesson
--   78000000 = trial_lesson agenda_event (linked via trial_lessons.agenda_event_id)
--   76000000 = no_lesson_period
--   77000000 = announcement
--
-- Examples:
--   10000000-0001-0000-0000-000000000000 = site_admin, 1st
--   20000000-0001-0000-0000-000000000000 = admin, 1st
--   30000000-0020-0000-0000-000000000000 = staff, 20th
--   40000000-0005-0000-0000-000000000000 = teacher, 5th
--   50000000-0001-0000-0000-000000000000 = student, 1st
--   60000000-0001-0000-0000-000000000000 = user (no role), 1st
-- -----------------------------------------------------------------------------

-- -----------------------------------------------------------------------------
-- TEST USERS (UUID MAP)
-- -----------------------------------------------------------------------------
-- site_admin (1)
--   10000000-0001-0000-0000-000000000000
--
-- admins (2)
--   20000000-0001-0000-0000-000000000000
--   20000000-0002-0000-0000-000000000000
--
-- staff (5)
--   30000000-0001-0000-0000-000000000000
--   30000000-0002-0000-0000-000000000000
--   30000000-0003-0000-0000-000000000000
--   30000000-0004-0000-0000-000000000000
--   30000000-0005-0000-0000-000000000000
--
-- teachers (10) — VOG (coc_issued_on): Alice–Grace yes; Henry, Iris, Jack null
--   40000000-0001-0000-0000-000000000000 (Teacher Alice - has students, VOG)
--   40000000-0002-0000-0000-000000000000 (Teacher Bob - has students, VOG)
--   40000000-0003-0000-0000-000000000000 (Teacher Charlie - has students, VOG)
--   40000000-0004-0000-0000-000000000000 (Teacher Diana - has students, VOG)
--   40000000-0005-0000-0000-000000000000 (Teacher Eve - has students, Bandcoaching, VOG)
--   40000000-0006-0000-0000-000000000000 (Teacher Frank - has students, VOG)
--   40000000-0007-0000-0000-000000000000 (Teacher Grace - has students, VOG)
--   40000000-0008-0000-0000-000000000000 (Teacher Henry - has students, no VOG)
--   40000000-0009-0000-0000-000000000000 (Teacher Iris - has students, no VOG)
--   40000000-0010-0000-0000-000000000000 (Teacher Jack - NO students, no VOG)
--
-- students (64)
--   50000000-0001 t/m 50000000-0060 — agreement students
--   50000000-0061 t/m 50000000-0062 — trial-only (no lesson_agreement)
--   50000000-0063 t/m 50000000-0064 — Stripe pro-rata fixtures (mid-month start past / future)
--
-- users without any role (10)
--   60000000-0001 t/m 60000000-0010
-- -----------------------------------------------------------------------------

DO $$
BEGIN
  -- -------------------------------------------------------------------------
  -- Create a temporary table for new users
  -- -------------------------------------------------------------------------
  CREATE TEMP TABLE new_users (
    id UUID,
    email TEXT,
	first_name TEXT,
	last_name TEXT,
	phone_number TEXT
  );

  -- -------------------------------------------------------------------------
  -- INSERT USERS INTO TEMP TABLE
  -- -------------------------------------------------------------------------
  -- Logic: Insert all users with new UUID structure
  -- - 1 site_admin, 2 admins, 5 staff, 10 teachers, 64 students, 10 users (no role)
  -- - Total: 92 users
  -- -------------------------------------------------------------------------
  INSERT INTO new_users (id, email, first_name, last_name, phone_number)
  VALUES
    -- Site admin (1)
    (UUID '10000000-0001-0000-0000-000000000000', 'site-admin@test.nl', 'Jan-Willem', 'van der Berg', '0612345678'),

    -- Admins (2)
    (UUID '20000000-0001-0000-0000-000000000000', 'admin-one@test.nl', 'Sophie', 'de Vries', '0623456789'),
    (UUID '20000000-0002-0000-0000-000000000000', 'admin-two@test.nl', 'Maarten', 'van den Broek', NULL),

    -- Staff (5)
    (UUID '30000000-0001-0000-0000-000000000000', 'staff-one@test.nl', 'Lisa', 'Jansen', '0634567890'),
    (UUID '30000000-0002-0000-0000-000000000000', 'staff-two@test.nl', 'Thomas', 'Bakker', '0634567891'),
    (UUID '30000000-0003-0000-0000-000000000000', 'staff-three@test.nl', 'Emma', 'Visser', '0634567892'),
    (UUID '30000000-0004-0000-0000-000000000000', 'staff-four@test.nl', 'Daan', 'Smit', '0634567893'),
    (UUID '30000000-0005-0000-0000-000000000000', 'staff-five@test.nl', 'Anna', 'Meijer', '0634567894'),

    -- Teachers (10)
    (UUID '40000000-0001-0000-0000-000000000000', 'teacher-alice@test.nl', 'Alice', 'van Dijk', '0645678901'),
    (UUID '40000000-0002-0000-0000-000000000000', 'teacher-bob@test.nl', 'Bob', 'de Boer', NULL),
    (UUID '40000000-0003-0000-0000-000000000000', 'teacher-charlie@test.nl', 'Charlotte', 'Mulder', '0645678902'),
    (UUID '40000000-0004-0000-0000-000000000000', 'teacher-diana@test.nl', 'Diana', 'van der Laan', '0645678903'),
    (UUID '40000000-0005-0000-0000-000000000000', 'teacher-eve@test.nl', 'Eva', 'van den Berg', '0645678904'),
    (UUID '40000000-0006-0000-0000-000000000000', 'teacher-frank@test.nl', 'Frank', 'de Vries', '0645678905'),
    (UUID '40000000-0007-0000-0000-000000000000', 'teacher-grace@test.nl', 'Grace', 'van der Meer', '0645678906'),
    (UUID '40000000-0008-0000-0000-000000000000', 'teacher-henry@test.nl', 'Hendrik', 'Janssen', '0645678907'),
    (UUID '40000000-0009-0000-0000-000000000000', 'teacher-iris@test.nl', 'Iris', 'van Leeuwen', '0645678908'),
    (UUID '40000000-0010-0000-0000-000000000000', 'teacher-jack@test.nl', 'Jacques', 'van der Wal', '0645678909'),

    -- Students (62)
    (UUID '50000000-0001-0000-0000-000000000000', 'student-001@test.nl', 'Lucas', 'van der Berg', '0656789012'),
    (UUID '50000000-0002-0000-0000-000000000000', 'student-002@test.nl', 'Noah', 'de Jong', NULL),
    (UUID '50000000-0003-0000-0000-000000000000', 'student-003@test.nl', 'Sem', 'Bakker', '0656789013'),
    (UUID '50000000-0004-0000-0000-000000000000', 'student-004@test.nl', 'Daan', 'Visser', NULL),
    (UUID '50000000-0005-0000-0000-000000000000', 'student-005@test.nl', 'Finn', 'Smit', '0656789014'),
    (UUID '50000000-0006-0000-0000-000000000000', 'student-006@test.nl', 'Liam', 'Meijer', '0656789015'),
    (UUID '50000000-0007-0000-0000-000000000000', 'student-007@test.nl', 'Jesse', 'de Boer', '0656789016'),
    (UUID '50000000-0008-0000-0000-000000000000', 'student-008@test.nl', 'Milan', 'Mulder', '0656789017'),
    (UUID '50000000-0009-0000-0000-000000000000', 'student-009@test.nl', 'Luuk', 'de Vries', '0656789018'),
    (UUID '50000000-0010-0000-0000-000000000000', 'student-010@test.nl', 'Bram', 'van Dijk', '0656789019'),
    (UUID '50000000-0011-0000-0000-000000000000', 'student-011@test.nl', 'Thijs', 'Janssen', '0656789020'),
    (UUID '50000000-0012-0000-0000-000000000000', 'student-012@test.nl', 'Max', 'van Leeuwen', '0656789021'),
    (UUID '50000000-0013-0000-0000-000000000000', 'student-013@test.nl', 'Sam', 'Jansen', '0656789022'),
    (UUID '50000000-0014-0000-0000-000000000000', 'student-014@test.nl', 'Levi', 'van der Laan', '0656789023'),
    (UUID '50000000-0015-0000-0000-000000000000', 'student-015@test.nl', 'Mees', 'van den Berg', '0656789024'),
    (UUID '50000000-0016-0000-0000-000000000000', 'student-016@test.nl', 'James', 'van der Meer', '0656789025'),
    (UUID '50000000-0017-0000-0000-000000000000', 'student-017@test.nl', 'Adam', 'van der Wal', '0656789026'),
    (UUID '50000000-0018-0000-0000-000000000000', 'student-018@test.nl', 'Olivier', 'van den Broek', '0656789027'),
    (UUID '50000000-0019-0000-0000-000000000000', 'student-019@test.nl', 'Benjamin', 'Hendriks', '0656789028'),
    (UUID '50000000-0020-0000-0000-000000000000', 'student-020@test.nl', 'Noud', 'Willems', '0656789029'),
    (UUID '50000000-0021-0000-0000-000000000000', 'student-021@test.nl', 'Gijs', 'van der Ven', '0656789030'),
    (UUID '50000000-0022-0000-0000-000000000000', 'student-022@test.nl', 'Teun', 'van der Heijden', '0656789031'),
    (UUID '50000000-0023-0000-0000-000000000000', 'student-023@test.nl', 'Roan', 'van der Steen', '0656789032'),
    (UUID '50000000-0024-0000-0000-000000000000', 'student-024@test.nl', 'Cas', 'van der Velden', '0656789033'),
    (UUID '50000000-0025-0000-0000-000000000000', 'student-025@test.nl', 'Tijn', 'van der Horst', '0656789034'),
    (UUID '50000000-0026-0000-0000-000000000000', 'student-026@test.nl', 'Sep', 'van der Pol', '0656789035'),
    (UUID '50000000-0027-0000-0000-000000000000', 'student-027@test.nl', 'Boaz', 'van der Linden', '0656789036'),
    (UUID '50000000-0028-0000-0000-000000000000', 'student-028@test.nl', 'Julian', 'van der Zanden', '0656789037'),
    (UUID '50000000-0029-0000-0000-000000000000', 'student-029@test.nl', 'Hugo', 'van der Schaaf', '0656789038'),
    (UUID '50000000-0030-0000-0000-000000000000', 'student-030@test.nl', 'Ruben', 'van der Schoot', '0656789039'),
    (UUID '50000000-0031-0000-0000-000000000000', 'student-031@test.nl', 'Sophie', 'van der Stelt', '0656789040'),
    (UUID '50000000-0032-0000-0000-000000000000', 'student-032@test.nl', 'Julia', 'van der Veen', '0656789041'),
    (UUID '50000000-0033-0000-0000-000000000000', 'student-033@test.nl', 'Emma', 'van der Weide', '0656789042'),
    (UUID '50000000-0034-0000-0000-000000000000', 'student-034@test.nl', 'Mila', 'van der Woude', '0656789043'),
    (UUID '50000000-0035-0000-0000-000000000000', 'student-035@test.nl', 'Tess', 'van der Zee', '0656789044'),
    (UUID '50000000-0036-0000-0000-000000000000', 'student-036@test.nl', 'Sara', 'van der Zwet', '0656789045'),
    (UUID '50000000-0037-0000-0000-000000000000', 'student-037@test.nl', 'Eva', 'van der Zwol', '0656789046'),
    (UUID '50000000-0038-0000-0000-000000000000', 'student-038@test.nl', 'Nora', 'van der Zwart', '0656789047'),
    (UUID '50000000-0039-0000-0000-000000000000', 'student-039@test.nl', 'Lotte', 'van der Zwaan', '0656789048'),
    (UUID '50000000-0040-0000-0000-000000000000', 'student-040@test.nl', 'Noor', 'van der Zwan', '0656789049'),
    (UUID '50000000-0041-0000-0000-000000000000', 'student-041@test.nl', 'Liv', 'van der Zwarte', '0656789050'),
    (UUID '50000000-0042-0000-0000-000000000000', 'student-042@test.nl', 'Saar', 'van der Zwartenberg', '0656789051'),
    (UUID '50000000-0043-0000-0000-000000000000', 'student-043@test.nl', 'Roos', 'van der Zwartewaal', '0656789052'),
    (UUID '50000000-0044-0000-0000-000000000000', 'student-044@test.nl', 'Fleur', 'van der Zwarteweg', '0656789053'),
    (UUID '50000000-0045-0000-0000-000000000000', 'student-045@test.nl', 'Ivy', 'van der Zwartewijk', '0656789054'),
    (UUID '50000000-0046-0000-0000-000000000000', 'student-046@test.nl', 'Lynn', 'van der Zwartewolde', '0656789055'),
    (UUID '50000000-0047-0000-0000-000000000000', 'student-047@test.nl', 'Yara', 'van der Zwartewoud', '0656789056'),
    (UUID '50000000-0048-0000-0000-000000000000', 'student-048@test.nl', 'Lieke', 'van der Zwartewout', '0656789057'),
    (UUID '50000000-0049-0000-0000-000000000000', 'student-049@test.nl', 'Fenna', 'van der Zwartewouw', '0656789058'),
    (UUID '50000000-0050-0000-0000-000000000000', 'student-050@test.nl', 'Lina', 'van der Zwartewouwers', '0656789059'),
    (UUID '50000000-0051-0000-0000-000000000000', 'student-051@test.nl', 'Anna', 'van der Zwartewouwershof', '0656789060'),
    (UUID '50000000-0052-0000-0000-000000000000', 'student-052@test.nl', 'Amber', 'van der Zwartewouwershofstraat', '0656789061'),
    (UUID '50000000-0053-0000-0000-000000000000', 'student-053@test.nl', 'Isabella', 'van der Zwartewouwershofstraatweg', '0656789062'),
    (UUID '50000000-0054-0000-0000-000000000000', 'student-054@test.nl', 'Eline', 'van der Zwartewouwershofstraatweglaan', '0656789063'),
    (UUID '50000000-0055-0000-0000-000000000000', 'student-055@test.nl', 'Luna', 'van der Zwartewouwershofstraatweglaanstraat', '0656789064'),
    (UUID '50000000-0056-0000-0000-000000000000', 'student-056@test.nl', 'Nina', 'Koning', '0656789065'),
    (UUID '50000000-0057-0000-0000-000000000000', 'student-057@test.nl', 'Mia', 'Vermeulen', '0656789066'),
    (UUID '50000000-0058-0000-0000-000000000000', 'student-058@test.nl', 'Lina', 'van den Berg', '0656789067'),
    (UUID '50000000-0059-0000-0000-000000000000', 'student-059@test.nl', 'Zoë', 'van den Broek', '0656789068'),
    (UUID '50000000-0060-0000-0000-000000000000', 'student-060@test.nl', 'Lara', 'van den Heuvel', '0656789069'),
    -- Trial-only students (no lesson_agreement; student row via ensure_student_exists)
    (UUID '50000000-0061-0000-0000-000000000000', 'student-061@test.nl', 'Otto', 'Peters', '0656789070'),
    (UUID '50000000-0062-0000-0000-000000000000', 'student-062@test.nl', 'Pip', 'Vos', '0656789071'),
    -- Stripe pro-rata: past mid-month start (catch-up) / future mid-month start (first_month)
    (UUID '50000000-0063-0000-0000-000000000000', 'student-063@test.nl', 'Niels', 'ProRata', '0656789072'),
    (UUID '50000000-0064-0000-0000-000000000000', 'student-064@test.nl', 'Fleur', 'ProRata', '0656789073'),

    -- Users without any role (10)
    (UUID '60000000-0001-0000-0000-000000000000', 'user-001@test.nl', 'Koen', 'van der Berg', '0667890123'),
    (UUID '60000000-0002-0000-0000-000000000000', 'user-002@test.nl', 'Rik', 'de Jong', NULL),
    (UUID '60000000-0003-0000-0000-000000000000', 'user-003@test.nl', 'Tim', 'Bakker', '0667890124'),
    (UUID '60000000-0004-0000-0000-000000000000', 'user-004@test.nl', 'Sander', 'Visser', '0667890125'),
    (UUID '60000000-0005-0000-0000-000000000000', 'user-005@test.nl', 'Rick', 'Smit', NULL),
    (UUID '60000000-0006-0000-0000-000000000000', 'user-006@test.nl', 'Tom', 'Meijer', '0667890126'),
    (UUID '60000000-0007-0000-0000-000000000000', 'user-007@test.nl', 'Nick', 'de Boer', '0667890127'),
    (UUID '60000000-0008-0000-0000-000000000000', 'user-008@test.nl', 'Basles', 'Mulder', NULL),
    (UUID '60000000-0009-0000-0000-000000000000', 'user-009@test.nl', 'Stijn', 'de Vries', '0667890128'),
    (UUID '60000000-0010-0000-0000-000000000000', 'user-010@test.nl', 'Willem-Jan', 'van der Berg', '0667890129');

  -- -------------------------------------------------------------------------
  -- INSERT INTO AUTH.USERS
  -- -------------------------------------------------------------------------
  INSERT INTO auth.users (
    id,
    instance_id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  )
  SELECT
    id,
    '00000000-0000-0000-0000-000000000000',             -- instance_id
    'authenticated',                                    -- aud
    'authenticated',                                    -- role
    email,
    '$2a$10$9e974vMhtRxGA42trytRd.tC0yXzEhsKO0xN8lgoLjy5psvhsJTY.',  -- encrypted_password
    now(),                                              -- email_confirmed_at
    '{"provider":"email","providers":["email"]}',       -- raw_app_meta_data
	json_build_object(         							-- raw_user_meta_data
		'first_name', first_name,
		'last_name', last_name
    ),
    now(),                                              -- created_at
    now(),                                              -- updated_at
    '',                                                 -- confirmation_token
    '',                                                 -- email_change
    '',                                                 -- email_change_token_new
    ''                                                  -- recovery_token
  FROM new_users
  ON CONFLICT (id) DO NOTHING;

  -- -------------------------------------------------------------------------
  -- INSERT INTO AUTH.IDENTITIES
  -- -------------------------------------------------------------------------
  INSERT INTO auth.identities (
    id,
    user_id,
    provider_id,
    provider,
    identity_data,
    last_sign_in_at,
    created_at,
    updated_at
  )
  SELECT
    id,
    id,                       -- user_id = id
    email,                     -- provider_id
    'email',                   -- provider
    json_build_object(         -- identity_data
      'sub', id::text,
      'email', email,
      'email_verified', true,
      'provider', 'email'
    ),
    now(),                     -- last_sign_in_at
    now(),                     -- created_at
    now()                      -- updated_at
  FROM new_users
  ON CONFLICT (id) DO NOTHING;

  -- -------------------------------------------------------------------------
  -- UPDATE PROFILES WITH FIRST_NAME, LAST_NAME, AND PHONE NUMBERS
  -- -------------------------------------------------------------------------
  -- The handle_new_user trigger created profiles with first_name/last_name from raw_user_meta_data,
  -- but we explicitly update them here to ensure they match the new_users table values exactly
  UPDATE public.profiles p
  SET
    first_name = nu.first_name,
    last_name = nu.last_name,
    phone_number = nu.phone_number
  FROM new_users nu
  WHERE p.user_id = nu.id;

  -- -------------------------------------------------------------------------
  -- FAKE ADDRESSES (deterministic; mix of full, partial, and all-NULL)
  -- -------------------------------------------------------------------------
  WITH ranked AS (
    SELECT
      id,
      row_number() OVER (ORDER BY email) AS rn
    FROM new_users
  ),
  streets AS (
    SELECT ARRAY[
      'Hoofdstraat', 'Kerkstraat', 'Dorpsstraat', 'Stationsweg',
      'Schoolstraat', 'Lindelaan', 'Parkweg', 'Molenstraat'
    ]::text[] AS names
  ),
  cities AS (
    SELECT ARRAY[
      'Amsterdam', 'Rotterdam', 'Utrecht', 'Den Haag',
      'Eindhoven', 'Groningen', 'Tilburg', 'Breda'
    ]::text[] AS names
  ),
  additions AS (
    SELECT ARRAY[
      NULL, 'A', NULL, 'bis', NULL, 'B', NULL, 'Huis', NULL, 'Rood'
    ]::text[] AS vals
  )
  UPDATE public.profiles p
  SET
    street_name = CASE
      WHEN r.rn % 11 = 0 THEN NULL
      ELSE s.names[((r.rn - 1) % array_length(s.names, 1)) + 1]
    END,
    house_number = CASE
      WHEN r.rn % 11 = 0 THEN NULL
      WHEN a.vals[((r.rn - 1) % array_length(a.vals, 1)) + 1] IS NULL
        THEN (((r.rn - 1) % 98) + 1)::text
      ELSE (((r.rn - 1) % 98) + 1)::text || a.vals[((r.rn - 1) % array_length(a.vals, 1)) + 1]
    END,
    postal_code = CASE
      WHEN r.rn % 11 = 0 THEN NULL
      WHEN r.rn % 7 = 0 THEN NULL
      ELSE
        lpad((((r.rn * 37) % 9000) + 1000)::text, 4, '0')
        || chr(65 + ((r.rn - 1) % 26)::int)
        || chr(65 + ((r.rn * 3) % 26)::int)
    END,
    city = CASE
      WHEN r.rn % 11 = 0 THEN NULL
      WHEN r.rn % 13 = 0 THEN NULL
      ELSE c.names[((r.rn - 1) % array_length(c.names, 1)) + 1]
    END,
    country_code = CASE
      WHEN r.rn % 19 = 0 THEN 'BE'
      ELSE 'NL'
    END
  FROM ranked r, streets s, cities c, additions a
  WHERE p.user_id = r.id;

  -- -------------------------------------------------------------------------
  -- SAMPLE AVATARS (abstract SVG shapes as data URLs — no storage / network)
  -- Cycles 10 shapes across site_admin, admins, staff, all teachers, students
  -- 001–024, and users 001–004 (~50 profiles). Distinct from AvatarFallback.
  -- -------------------------------------------------------------------------
  WITH shapes(shape_i, avatar_url) AS (
    VALUES
      -- 0 overlapping circles
      (0, 'data:image/svg+xml;utf8,' ||
        '%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2264%22 viewBox=%220 0 64 64%22%3E' ||
        '%3Crect width=%2264%22 height=%2264%22 fill=%22%231e3a5f%22/%3E' ||
        '%3Ccircle cx=%2222%22 cy=%2228%22 r=%2218%22 fill=%22%233b82f6%22/%3E' ||
        '%3Ccircle cx=%2244%22 cy=%2238%22 r=%2216%22 fill=%22%2393c5fd%22 opacity=%220.9%22/%3E' ||
        '%3C/svg%3E'),
      -- 1 diagonal triangles
      (1, 'data:image/svg+xml;utf8,' ||
        '%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2264%22 viewBox=%220 0 64 64%22%3E' ||
        '%3Crect width=%2264%22 height=%2264%22 fill=%22%23064e3b%22/%3E' ||
        '%3Cpolygon points=%220,64 64,0 64,64%22 fill=%22%2310b981%22/%3E' ||
        '%3Cpolygon points=%220,0 40,0 0,40%22 fill=%22%236ee7b7%22/%3E' ||
        '%3C/svg%3E'),
      -- 2 rounded bars
      (2, 'data:image/svg+xml;utf8,' ||
        '%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2264%22 viewBox=%220 0 64 64%22%3E' ||
        '%3Crect width=%2264%22 height=%2264%22 fill=%22%237c2d12%22/%3E' ||
        '%3Crect x=%2210%22 y=%2212%22 width=%2244%22 height=%2212%22 rx=%226%22 fill=%22%23f59e0b%22/%3E' ||
        '%3Crect x=%2210%22 y=%2226%22 width=%2232%22 height=%2212%22 rx=%226%22 fill=%22%23fdba74%22/%3E' ||
        '%3Crect x=%2210%22 y=%2240%22 width=%2238%22 height=%2212%22 rx=%226%22 fill=%22%23fef3c7%22/%3E' ||
        '%3C/svg%3E'),
      -- 3 ring + square
      (3, 'data:image/svg+xml;utf8,' ||
        '%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2264%22 viewBox=%220 0 64 64%22%3E' ||
        '%3Crect width=%2264%22 height=%2264%22 fill=%22%23831d4a%22/%3E' ||
        '%3Crect x=%2218%22 y=%2218%22 width=%2228%22 height=%2228%22 rx=%224%22 fill=%22%23f472b6%22/%3E' ||
        '%3Ccircle cx=%2232%22 cy=%2232%22 r=%2218%22 fill=%22none%22 stroke=%22%23fce7f3%22 stroke-width=%224%22/%3E' ||
        '%3C/svg%3E'),
      -- 4 soft blobs
      (4, 'data:image/svg+xml;utf8,' ||
        '%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2264%22 viewBox=%220 0 64 64%22%3E' ||
        '%3Crect width=%2264%22 height=%2264%22 fill=%22%234c1d95%22/%3E' ||
        '%3Cellipse cx=%2224%22 cy=%2230%22 rx=%2220%22 ry=%2216%22 fill=%22%238b5cf6%22/%3E' ||
        '%3Cellipse cx=%2242%22 cy=%2240%22 rx=%2218%22 ry=%2214%22 fill=%22%23c4b5fd%22 opacity=%220.85%22/%3E' ||
        '%3C/svg%3E'),
      -- 5 chevron stripes
      (5, 'data:image/svg+xml;utf8,' ||
        '%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2264%22 viewBox=%220 0 64 64%22%3E' ||
        '%3Crect width=%2264%22 height=%2264%22 fill=%22%230c4a6e%22/%3E' ||
        '%3Cpolygon points=%220,20 32,4 64,20 64,32 32,16 0,32%22 fill=%22%230ea5e9%22/%3E' ||
        '%3Cpolygon points=%220,40 32,24 64,40 64,52 32,36 0,52%22 fill=%22%237dd3fc%22/%3E' ||
        '%3C/svg%3E'),
      -- 6 dots grid
      (6, 'data:image/svg+xml;utf8,' ||
        '%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2264%22 viewBox=%220 0 64 64%22%3E' ||
        '%3Crect width=%2264%22 height=%2264%22 fill=%22%23145132%22/%3E' ||
        '%3Ccircle cx=%2216%22 cy=%2216%22 r=%226%22 fill=%22%2322c55e%22/%3E' ||
        '%3Ccircle cx=%2232%22 cy=%2216%22 r=%226%22 fill=%22%2386efac%22/%3E' ||
        '%3Ccircle cx=%2248%22 cy=%2216%22 r=%226%22 fill=%22%2322c55e%22/%3E' ||
        '%3Ccircle cx=%2216%22 cy=%2232%22 r=%226%22 fill=%22%2386efac%22/%3E' ||
        '%3Ccircle cx=%2232%22 cy=%2232%22 r=%226%22 fill=%22%2322c55e%22/%3E' ||
        '%3Ccircle cx=%2248%22 cy=%2232%22 r=%226%22 fill=%22%2386efac%22/%3E' ||
        '%3Ccircle cx=%2216%22 cy=%2248%22 r=%226%22 fill=%22%2322c55e%22/%3E' ||
        '%3Ccircle cx=%2232%22 cy=%2248%22 r=%226%22 fill=%22%2386efac%22/%3E' ||
        '%3Ccircle cx=%2248%22 cy=%2248%22 r=%226%22 fill=%22%2322c55e%22/%3E' ||
        '%3C/svg%3E'),
      -- 7 arcs
      (7, 'data:image/svg+xml;utf8,' ||
        '%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2264%22 viewBox=%220 0 64 64%22%3E' ||
        '%3Crect width=%2264%22 height=%2264%22 fill=%22%237f1d1d%22/%3E' ||
        '%3Cpath d=%22M8 48 A24 24 0 0 1 56 48%22 fill=%22none%22 stroke=%22%23f87171%22 stroke-width=%226%22/%3E' ||
        '%3Cpath d=%22M14 40 A18 18 0 0 1 50 40%22 fill=%22none%22 stroke=%22%23fecaca%22 stroke-width=%226%22/%3E' ||
        '%3C/svg%3E'),
      -- 8 diamond stack
      (8, 'data:image/svg+xml;utf8,' ||
        '%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2264%22 viewBox=%220 0 64 64%22%3E' ||
        '%3Crect width=%2264%22 height=%2264%22 fill=%22%231e293b%22/%3E' ||
        '%3Cpolygon points=%2232,6 50,24 32,42 14,24%22 fill=%22%2338bdf8%22/%3E' ||
        '%3Cpolygon points=%2232,22 46,36 32,50 18,36%22 fill=%22%23bae6fd%22 opacity=%220.9%22/%3E' ||
        '%3C/svg%3E'),
      -- 9 split waves
      (9, 'data:image/svg+xml;utf8,' ||
        '%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2264%22 viewBox=%220 0 64 64%22%3E' ||
        '%3Crect width=%2264%22 height=%2264%22 fill=%22%23312e81%22/%3E' ||
        '%3Cpath d=%22M0 28 Q16 12 32 28 T64 28 V64 H0 Z%22 fill=%22%236366f1%22/%3E' ||
        '%3Cpath d=%22M0 44 Q16 28 32 44 T64 44 V64 H0 Z%22 fill=%22%23a5b4fc%22 opacity=%220.9%22/%3E' ||
        '%3C/svg%3E')
  ),
  targets AS (
    SELECT
      p.user_id,
      (row_number() OVER (ORDER BY p.user_id) - 1) % 10 AS shape_i
    FROM public.profiles p
    WHERE
      -- site_admin + admins + staff
      p.user_id::text LIKE '10000000-%'
      OR p.user_id::text LIKE '20000000-%'
      OR p.user_id::text LIKE '30000000-%'
      -- all teachers
      OR p.user_id::text LIKE '40000000-%'
      -- students 001–024
      OR p.user_id::text ~ '^50000000-00(0[1-9]|1[0-9]|2[0-4])-'
      -- plain users 001–004
      OR p.user_id::text ~ '^60000000-000[1-4]-'
  )
  UPDATE public.profiles AS p
  SET avatar_url = s.avatar_url
  FROM targets t
  JOIN shapes s ON s.shape_i = t.shape_i
  WHERE p.user_id = t.user_id;

  -- -------------------------------------------------------------------------
  -- Drop the temporary table
  -- -------------------------------------------------------------------------
  DROP TABLE IF EXISTS new_users;

END $$;

-- -----------------------------------------------------------------------------
-- USER ROLES (only for users with explicit roles)
-- -----------------------------------------------------------------------------
-- Logic:
-- - Only site_admin, admin, and staff have explicit roles in user_roles table
-- - Teachers are identified by the teachers table, not by a role
-- - Students are identified by the students table (auto-created via triggers)
-- - Users with UUID prefix 60000000 have no role, no teacher record, no student record
--   They are just regular authenticated users without any special permissions
-- -----------------------------------------------------------------------------
INSERT INTO public.user_roles (user_id, role) VALUES
  -- Site admin (1)
  ('10000000-0001-0000-0000-000000000000', 'site_admin'),

  -- Admins (2)
  ('20000000-0001-0000-0000-000000000000', 'admin'),
  ('20000000-0002-0000-0000-000000000000', 'admin'),

  -- Staff (5)
  ('30000000-0001-0000-0000-000000000000', 'staff'),
  ('30000000-0002-0000-0000-000000000000', 'staff'),
  ('30000000-0003-0000-0000-000000000000', 'staff'),
  ('30000000-0004-0000-0000-000000000000', 'staff'),
  ('30000000-0005-0000-0000-000000000000', 'staff')
ON CONFLICT (user_id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- TEACHERS (for test users - teachers are identified by this table, not by role)
-- -----------------------------------------------------------------------------
-- Logic: Insert all 10 teachers with VOG (Certificate of Conduct) mix
-- - Teachers 1-9 have students (will have lesson agreements)
-- - Teacher 10 (Jack) has NO students (no lesson agreements)
-- - VOG present (coc_issued_on set): Alice, Bob, Charlie, Diana, Eve, Frank, Grace (7)
-- - VOG absent (null): Henry, Iris, Jack (3)
-- -----------------------------------------------------------------------------
INSERT INTO public.teachers (user_id, coc_issued_on)
SELECT p.user_id, teacher_data.coc_issued_on
FROM (
  VALUES
    ('teacher-alice@test.nl', DATE '2023-12-06'),
    ('teacher-bob@test.nl', DATE '2024-01-15'),
    ('teacher-charlie@test.nl', DATE '2022-06-01'),
    ('teacher-diana@test.nl', DATE '2024-09-20'),
    ('teacher-eve@test.nl', DATE '2023-03-10'),
    ('teacher-frank@test.nl', DATE '2021-11-28'),
    ('teacher-grace@test.nl', DATE '2024-05-02'),
    ('teacher-henry@test.nl', NULL::date),
    ('teacher-iris@test.nl', NULL::date),
    ('teacher-jack@test.nl', NULL::date)
) AS teacher_data(email, coc_issued_on)
INNER JOIN public.profiles p ON p.email = teacher_data.email
ON CONFLICT (user_id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- TEACHER LESSON TYPES (link teachers to lesson types they can teach)
-- -----------------------------------------------------------------------------
-- Logic: Distribute all 8 lesson types across 9 teachers (teacher 10 has no students)
-- - Each teacher can teach 1, 2, or 3 lesson types
-- - All 8 lesson types must be represented
-- - Some lesson types are taught by multiple teachers
--
-- Distribution:
--   Teacher 1 (Alice): Gitaar, Drums, Zang (3 types)
--   Teacher 2 (Bob): Bas, Keyboard (2 types)
--   Teacher 3 (Charlie): Saxofoon (1 type)
--   Teacher 4 (Diana): DJ / Beats (1 type)
--   Teacher 5 (Eve): Bandcoaching (1 type) - group lesson
--   Teacher 6 (Frank): Gitaar (1 type)
--   Teacher 7 (Grace): Drums (1 type)
--   Teacher 8 (Henry): Zang (1 type)
--   Teacher 9 (Iris): Bas (1 type)
--   Teacher 10 (Jack): No lesson types (no students)
--
-- Result: All 8 types covered, some by multiple teachers
-- -----------------------------------------------------------------------------
INSERT INTO public.teacher_lesson_types (teacher_user_id, lesson_type_id)
SELECT
  t.user_id AS teacher_user_id,
  lt.id AS lesson_type_id
FROM (VALUES
  -- Teacher 1 (Alice): 3 types
  ('teacher-alice@test.nl', 'Gitaarles'),
  ('teacher-alice@test.nl', 'Drumles'),
  ('teacher-alice@test.nl', 'Zangles'),

  -- Teacher 2 (Bob): 2 types
  ('teacher-bob@test.nl', 'Basles'),
  ('teacher-bob@test.nl', 'Keyboardles'),

  -- Teacher 3 (Charlie): 1 type
  ('teacher-charlie@test.nl', 'Saxofoonles'),

  -- Teacher 4 (Diana): 1 type
  ('teacher-diana@test.nl', 'DJ / Beats'),

  -- Teacher 5 (Eve): 1 type (group lesson)
  ('teacher-eve@test.nl', 'Bandcoaching'),

  -- Teacher 6 (Frank): 1 type
  ('teacher-frank@test.nl', 'Gitaarles'),

  -- Teacher 7 (Grace): 1 type
  ('teacher-grace@test.nl', 'Drumles'),

  -- Teacher 8 (Henry): 1 type
  ('teacher-henry@test.nl', 'Zangles'),

  -- Teacher 9 (Iris): 1 type
  ('teacher-iris@test.nl', 'Basles')

  -- Teacher 10 (Jack): No lesson types (no students)
) AS teacher_lesson_data(teacher_email, lesson_type_name)
INNER JOIN public.profiles p ON p.email = teacher_lesson_data.teacher_email
INNER JOIN public.teachers t ON t.user_id = p.user_id
INNER JOIN public.lesson_types lt ON lt.name = teacher_lesson_data.lesson_type_name
WHERE NOT EXISTS (
  SELECT 1 FROM public.teacher_lesson_types tlt
  WHERE tlt.teacher_user_id = t.user_id
    AND tlt.lesson_type_id = lt.id
);

-- -----------------------------------------------------------------------------
-- TEACHER AVAILABILITY (for RLS testing)
-- -----------------------------------------------------------------------------
-- Logic: Each teacher gets availability slots that are LARGER than their lesson times.
-- This represents realistic availability where teachers have free time for new students.
-- Overlapping/adjacent blocks are merged into single blocks.
--
-- Extended schedule (covers lessons + extra availability).
-- Lesson-day blocks have a room from seeds/rooms.sql. Extra blocks have none.
--   Teacher 1 (Alice): Mon 08:00-18:00 Drumlokaal, Wed 10:00-20:00 Studio, Fri 09:00-13:00 (extra)
--   Teacher 2 (Bob): Tue 09:00-18:00 Oefenruimte, Thu 08:00-18:00 Studio, Sat 10:00-14:00 (extra)
--   Teacher 3 (Charlie): Mon 12:00-19:00 Opnameruimte, Wed 14:00-18:00 (extra), Fri 08:00-14:00 Oefenruimte
--   Teacher 4 (Diana): Tue 10:00-20:00 Productieruimte, Thu 09:00-14:00 Productieruimte, Sat 09:00-12:00 (extra)
--   Teacher 5 (Eve): Mon 09:00-17:00 Studio, Thu 14:00-18:00 (extra)
--   Teacher 6 (Frank): Mon 14:00-17:00 (extra), Wed 09:00-14:00 Oefenruimte, Fri 12:00-19:00 Drumlokaal
--   Teacher 7 (Grace): Mon 09:00-15:00 Drumlokaal, Thu 09:00-15:00 Drumlokaal, Fri 10:00-14:00 (extra)
--   Teacher 8 (Henry): Tue 09:00-14:00 Opnameruimte, Wed 15:00-19:00 (extra), Fri 09:00-15:00 Studio
--   Teacher 9 (Iris): Tue 14:00-17:00 (extra), Wed 09:00-15:00 Oefenruimte, Thu 12:00-19:00 Productieruimte
--   Teacher 10 (Jack): Tue 10:00-14:00, Thu 10:00-14:00 (availability, no students, no room)
-- -----------------------------------------------------------------------------
INSERT INTO public.teacher_availability (teacher_user_id, day_of_week, start_time, end_time, room_id)
SELECT
  t.user_id AS teacher_user_id,
  availability_data.day_of_week,
  availability_data.start_time::TIME,
  availability_data.end_time::TIME,
  availability_data.room_id::uuid
FROM (VALUES
  -- Teacher 1 (Alice) - Extended availability with extra slots
  ('teacher-alice@test.nl', 1, '08:00', '18:00', '707ee156-f622-450f-8c57-413177cc9cb4'),  -- Monday Drumlokaal
  ('teacher-alice@test.nl', 3, '10:00', '20:00', '7fb2f1c0-3588-4722-bc4b-b0ccd259bd01'),  -- Wednesday Studio
  ('teacher-alice@test.nl', 5, '09:00', '13:00', NULL),  -- Friday morning (extra, no lessons)

  -- Teacher 2 (Bob) - Extended availability
  ('teacher-bob@test.nl', 2, '09:00', '18:00', '483682b6-ce71-4114-86b9-6fc00d168863'),    -- Tuesday Oefenruimte
  ('teacher-bob@test.nl', 4, '08:00', '18:00', '7fb2f1c0-3588-4722-bc4b-b0ccd259bd01'),    -- Thursday Studio
  ('teacher-bob@test.nl', 6, '10:00', '14:00', NULL),    -- Saturday morning (extra)

  -- Teacher 3 (Charlie) - Extended availability
  ('teacher-charlie@test.nl', 1, '12:00', '19:00', 'e2dabeaf-addc-46b4-8fc9-c8303a69ee02'), -- Monday Opnameruimte
  ('teacher-charlie@test.nl', 3, '14:00', '18:00', NULL), -- Wednesday afternoon (extra)
  ('teacher-charlie@test.nl', 5, '08:00', '14:00', '483682b6-ce71-4114-86b9-6fc00d168863'), -- Friday Oefenruimte

  -- Teacher 4 (Diana) - Extended availability
  ('teacher-diana@test.nl', 2, '10:00', '20:00', 'c51a6a77-d513-44ca-8404-074b365ea50a'),  -- Tuesday Productieruimte
  ('teacher-diana@test.nl', 4, '09:00', '14:00', 'c51a6a77-d513-44ca-8404-074b365ea50a'),  -- Thursday Productieruimte
  ('teacher-diana@test.nl', 6, '09:00', '12:00', NULL),  -- Saturday morning (extra)

  -- Teacher 5 (Eve) - Extended beyond just Bandcoaching
  ('teacher-eve@test.nl', 1, '09:00', '17:00', '7fb2f1c0-3588-4722-bc4b-b0ccd259bd01'),    -- Monday Studio
  ('teacher-eve@test.nl', 4, '14:00', '18:00', NULL),    -- Thursday afternoon (extra)

  -- Teacher 6 (Frank) - Extended availability
  ('teacher-frank@test.nl', 1, '14:00', '17:00', NULL),  -- Monday afternoon (extra)
  ('teacher-frank@test.nl', 3, '09:00', '14:00', '483682b6-ce71-4114-86b9-6fc00d168863'),  -- Wednesday Oefenruimte
  ('teacher-frank@test.nl', 5, '12:00', '19:00', '707ee156-f622-450f-8c57-413177cc9cb4'),  -- Friday Drumlokaal

  -- Teacher 7 (Grace) - Extended availability
  ('teacher-grace@test.nl', 1, '09:00', '15:00', '707ee156-f622-450f-8c57-413177cc9cb4'),  -- Monday Drumlokaal
  ('teacher-grace@test.nl', 4, '09:00', '15:00', '707ee156-f622-450f-8c57-413177cc9cb4'),  -- Thursday Drumlokaal
  ('teacher-grace@test.nl', 5, '10:00', '14:00', NULL),  -- Friday late morning (extra)

  -- Teacher 8 (Henry) - Extended availability
  ('teacher-henry@test.nl', 2, '09:00', '14:00', 'e2dabeaf-addc-46b4-8fc9-c8303a69ee02'),  -- Tuesday Opnameruimte
  ('teacher-henry@test.nl', 3, '15:00', '19:00', NULL),  -- Wednesday afternoon (extra)
  ('teacher-henry@test.nl', 5, '09:00', '15:00', '7fb2f1c0-3588-4722-bc4b-b0ccd259bd01'),  -- Friday Studio

  -- Teacher 9 (Iris) - Extended availability
  ('teacher-iris@test.nl', 2, '14:00', '17:00', NULL),   -- Tuesday afternoon (extra)
  ('teacher-iris@test.nl', 3, '09:00', '15:00', '483682b6-ce71-4114-86b9-6fc00d168863'),   -- Wednesday Oefenruimte
  ('teacher-iris@test.nl', 4, '12:00', '19:00', 'c51a6a77-d513-44ca-8404-074b365ea50a'),   -- Thursday Productieruimte

  -- Teacher 10 (Jack) - Has availability but no students and no room
  ('teacher-jack@test.nl', 2, '10:00', '14:00', NULL),   -- Tuesday late morning
  ('teacher-jack@test.nl', 4, '10:00', '14:00', NULL)    -- Thursday late morning
) AS availability_data(teacher_email, day_of_week, start_time, end_time, room_id)
INNER JOIN public.profiles p ON p.email = availability_data.teacher_email
INNER JOIN public.teachers t ON t.user_id = p.user_id
WHERE NOT EXISTS (
  SELECT 1 FROM public.teacher_availability ta
  WHERE ta.teacher_user_id = t.user_id
    AND ta.day_of_week = availability_data.day_of_week
    AND ta.start_time = availability_data.start_time::TIME
    AND ta.end_time = availability_data.end_time::TIME
);

-- -----------------------------------------------------------------------------
-- LESSON AGREEMENTS (for RLS + Stripe billing product/price testing)
-- -----------------------------------------------------------------------------
-- Each row carries duration/frequency plus a temporary price_per_lesson
-- placeholder (duration-as-euro). After student DOBs are set below, prices are
-- rewritten from lesson_type_options youth/adult cents for that student's tariff.
-- Mix of 30/60 min and weekly/biweekly so mandate checkout
-- creates distinct Stripe products. Slots are non-overlapping per teacher day.
-- -----------------------------------------------------------------------------
INSERT INTO public.lesson_agreements (student_user_id, teacher_user_id, lesson_type_id, duration_minutes, frequency, price_per_lesson, day_of_week, start_time, start_date, end_date, is_active)
SELECT
  student_profile.user_id AS student_user_id,
  t.user_id AS teacher_user_id,
  lt.id AS lesson_type_id,
  agreement_data.duration_minutes,
  agreement_data.frequency,
  agreement_data.price_per_lesson,
  agreement_data.day_of_week,
  agreement_data.start_time::TIME,
  agreement_data.start_date,
  agreement_data.end_date,
  agreement_data.is_active
FROM (VALUES
  -- ========================================================================
  -- BANDCOACHING GROUP LESSON (8 students, same time) — 60 min biweekly
  -- ========================================================================
  -- ~⅔ open-ended (end_date NULL); ~⅓ finite. Finite mix: ended, near-end,
  -- exactly on commitment_end (post-insert UPDATE below), and +8 months
  -- (all finite ends ≥ commitment_end / min 6 months).
  ('student-001@test.nl', 'teacher-eve@test.nl', 'Bandcoaching', 60, 'biweekly'::public.lesson_frequency, 60.00, 1, '14:00', CURRENT_DATE - INTERVAL '8 months', CURRENT_DATE - INTERVAL '7 days', true),
  ('student-002@test.nl', 'teacher-eve@test.nl', 'Bandcoaching', 60, 'biweekly'::public.lesson_frequency, 60.00, 1, '14:00', CURRENT_DATE - INTERVAL '8 months', CURRENT_DATE - INTERVAL '7 days', true),
  ('student-003@test.nl', 'teacher-eve@test.nl', 'Bandcoaching', 60, 'biweekly'::public.lesson_frequency, 60.00, 1, '14:00', CURRENT_DATE - INTERVAL '7 months', CURRENT_DATE + INTERVAL '3 days', true),
  ('student-004@test.nl', 'teacher-eve@test.nl', 'Bandcoaching', 60, 'biweekly'::public.lesson_frequency, 60.00, 1, '14:00', CURRENT_DATE + INTERVAL '3 days', NULL, true),
  ('student-005@test.nl', 'teacher-eve@test.nl', 'Bandcoaching', 60, 'biweekly'::public.lesson_frequency, 60.00, 1, '14:00', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-006@test.nl', 'teacher-eve@test.nl', 'Bandcoaching', 60, 'biweekly'::public.lesson_frequency, 60.00, 1, '14:00', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-007@test.nl', 'teacher-eve@test.nl', 'Bandcoaching', 60, 'biweekly'::public.lesson_frequency, 60.00, 1, '14:00', CURRENT_DATE + INTERVAL '1 month', NULL, true),
  ('student-008@test.nl', 'teacher-eve@test.nl', 'Bandcoaching', 60, 'biweekly'::public.lesson_frequency, 60.00, 1, '14:00', CURRENT_DATE - INTERVAL '45 days', NULL, true),

  -- ========================================================================
  -- TEACHER 1 (Alice) - Gitaarles + Drumles — duration/frequency mix
  -- ========================================================================
  -- Monday morning (Gitaarles)
  ('student-009@test.nl', 'teacher-alice@test.nl', 'Gitaarles', 30, 'weekly'::public.lesson_frequency, 30.00, 1, '08:00', CURRENT_DATE - INTERVAL '8 months', CURRENT_DATE - INTERVAL '7 days', true),
  ('student-010@test.nl', 'teacher-alice@test.nl', 'Gitaarles', 30, 'weekly'::public.lesson_frequency, 30.00, 1, '08:30', CURRENT_DATE - INTERVAL '8 months', CURRENT_DATE - INTERVAL '7 days', true),
  ('student-011@test.nl', 'teacher-alice@test.nl', 'Gitaarles', 60, 'weekly'::public.lesson_frequency, 60.00, 1, '09:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-012@test.nl', 'teacher-alice@test.nl', 'Gitaarles', 30, 'biweekly'::public.lesson_frequency, 30.00, 1, '10:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-013@test.nl', 'teacher-alice@test.nl', 'Gitaarles', 30, 'biweekly'::public.lesson_frequency, 30.00, 1, '10:45', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-014@test.nl', 'teacher-alice@test.nl', 'Gitaarles', 30, 'weekly'::public.lesson_frequency, 30.00, 1, '11:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  -- Monday afternoon (Drumles)
  ('student-015@test.nl', 'teacher-alice@test.nl', 'Drumles', 30, 'weekly'::public.lesson_frequency, 30.00, 1, '14:00', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-016@test.nl', 'teacher-alice@test.nl', 'Drumles', 30, 'weekly'::public.lesson_frequency, 30.00, 1, '14:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-017@test.nl', 'teacher-alice@test.nl', 'Drumles', 30, 'weekly'::public.lesson_frequency, 30.00, 1, '15:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-018@test.nl', 'teacher-alice@test.nl', 'Drumles', 30, 'biweekly'::public.lesson_frequency, 30.00, 1, '16:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  -- Mid-year 21+ Stripe fixture (DOB 2006-02-14 → adult from 2027-03-01); start early so schedule spans Sep–Jul.
  ('student-019@test.nl', 'teacher-alice@test.nl', 'Drumles', 30, 'biweekly'::public.lesson_frequency, 30.00, 1, '16:45', CURRENT_DATE - INTERVAL '8 months', NULL, true),
  -- student-020: weekly Drumles with Alice (get_hours_report RLS fixtures)
  ('student-020@test.nl', 'teacher-alice@test.nl', 'Drumles', 30, 'weekly'::public.lesson_frequency, 30.00, 1, '17:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  -- Stripe pro-rata fixtures on Alice Friday afternoon (keeps Fri 09:00 free for dev_teacher_funnel).
  -- Pinned calendar dates stay in billing months (not August / not prev-SY July relative drift).
  -- 063: mid-month past → catch_up + pro-rata start month when mandate is today.
  ('student-063@test.nl', 'teacher-alice@test.nl', 'Zangles', 30, 'weekly'::public.lesson_frequency, 30.00, 5, '11:00',
    DATE '2026-10-15', NULL, true),
  -- 064: mid-month future → first_month pro-rata when mandate is on/before that month.
  ('student-064@test.nl', 'teacher-alice@test.nl', 'Zangles', 30, 'weekly'::public.lesson_frequency, 30.00, 5, '11:30',
    DATE '2027-01-15', NULL, true),

  -- ========================================================================
  -- TEACHER 2 (Bob) - Basles, Keyboardles
  -- ========================================================================
  -- Tuesday morning (Basles)
  ('student-021@test.nl', 'teacher-bob@test.nl', 'Basles', 30, 'weekly'::public.lesson_frequency, 30.00, 2, '09:00', CURRENT_DATE - INTERVAL '8 months', CURRENT_DATE - INTERVAL '7 days', true),
  ('student-022@test.nl', 'teacher-bob@test.nl', 'Basles', 30, 'weekly'::public.lesson_frequency, 30.00, 2, '09:30', CURRENT_DATE - INTERVAL '7 months', CURRENT_DATE + INTERVAL '3 days', true),
  ('student-023@test.nl', 'teacher-bob@test.nl', 'Basles', 60, 'weekly'::public.lesson_frequency, 60.00, 2, '10:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-024@test.nl', 'teacher-bob@test.nl', 'Basles', 30, 'biweekly'::public.lesson_frequency, 30.00, 2, '11:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-025@test.nl', 'teacher-bob@test.nl', 'Basles', 30, 'biweekly'::public.lesson_frequency, 30.00, 2, '11:45', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-026@test.nl', 'teacher-bob@test.nl', 'Basles', 30, 'weekly'::public.lesson_frequency, 30.00, 2, '12:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  -- Tuesday afternoon (Keyboardles) — within Bob Tue 09:00–18:00
  ('student-027@test.nl', 'teacher-bob@test.nl', 'Keyboardles', 30, 'weekly'::public.lesson_frequency, 30.00, 2, '14:00', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-028@test.nl', 'teacher-bob@test.nl', 'Keyboardles', 30, 'weekly'::public.lesson_frequency, 30.00, 2, '14:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-029@test.nl', 'teacher-bob@test.nl', 'Keyboardles', 30, 'biweekly'::public.lesson_frequency, 30.00, 2, '15:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-030@test.nl', 'teacher-bob@test.nl', 'Keyboardles', 30, 'biweekly'::public.lesson_frequency, 30.00, 2, '16:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-031@test.nl', 'teacher-bob@test.nl', 'Keyboardles', 30, 'biweekly'::public.lesson_frequency, 30.00, 2, '16:45', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-032@test.nl', 'teacher-bob@test.nl', 'Keyboardles', 30, 'weekly'::public.lesson_frequency, 30.00, 2, '17:00', CURRENT_DATE - INTERVAL '45 days', NULL, true),

  -- ========================================================================
  -- TEACHER 3 (Charlie) - Saxofoonles
  -- ========================================================================
  -- Monday afternoon
  ('student-033@test.nl', 'teacher-charlie@test.nl', 'Saxofoonles', 30, 'weekly'::public.lesson_frequency, 30.00, 1, '14:00', CURRENT_DATE - INTERVAL '7 months', CURRENT_DATE + INTERVAL '3 days', true),
  ('student-034@test.nl', 'teacher-charlie@test.nl', 'Saxofoonles', 30, 'weekly'::public.lesson_frequency, 30.00, 1, '14:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-035@test.nl', 'teacher-charlie@test.nl', 'Saxofoonles', 30, 'biweekly'::public.lesson_frequency, 30.00, 1, '15:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-036@test.nl', 'teacher-charlie@test.nl', 'Saxofoonles', 30, 'biweekly'::public.lesson_frequency, 30.00, 1, '15:45', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-037@test.nl', 'teacher-charlie@test.nl', 'Saxofoonles', 30, 'biweekly'::public.lesson_frequency, 30.00, 1, '16:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-038@test.nl', 'teacher-charlie@test.nl', 'Saxofoonles', 30, 'biweekly'::public.lesson_frequency, 30.00, 1, '17:00', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  -- Friday morning
  ('student-039@test.nl', 'teacher-charlie@test.nl', 'Saxofoonles', 30, 'weekly'::public.lesson_frequency, 30.00, 5, '08:00', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-040@test.nl', 'teacher-charlie@test.nl', 'Saxofoonles', 30, 'weekly'::public.lesson_frequency, 30.00, 5, '08:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-041@test.nl', 'teacher-charlie@test.nl', 'Saxofoonles', 30, 'biweekly'::public.lesson_frequency, 30.00, 5, '09:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-042@test.nl', 'teacher-charlie@test.nl', 'Saxofoonles', 30, 'biweekly'::public.lesson_frequency, 30.00, 5, '09:45', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-043@test.nl', 'teacher-charlie@test.nl', 'Saxofoonles', 30, 'biweekly'::public.lesson_frequency, 30.00, 5, '10:30', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-044@test.nl', 'teacher-charlie@test.nl', 'Saxofoonles', 30, 'biweekly'::public.lesson_frequency, 30.00, 5, '11:00', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),

  -- ========================================================================
  -- TEACHER 4 (Diana) - DJ / Beats
  -- ========================================================================
  ('student-045@test.nl', 'teacher-diana@test.nl', 'DJ / Beats', 30, 'weekly'::public.lesson_frequency, 30.00, 2, '14:00', CURRENT_DATE - INTERVAL '7 months', CURRENT_DATE + INTERVAL '3 days', true),
  ('student-046@test.nl', 'teacher-diana@test.nl', 'DJ / Beats', 30, 'weekly'::public.lesson_frequency, 30.00, 2, '14:45', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-047@test.nl', 'teacher-diana@test.nl', 'DJ / Beats', 30, 'biweekly'::public.lesson_frequency, 30.00, 2, '15:30', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-048@test.nl', 'teacher-diana@test.nl', 'DJ / Beats', 30, 'biweekly'::public.lesson_frequency, 30.00, 2, '16:15', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-049@test.nl', 'teacher-diana@test.nl', 'DJ / Beats', 30, 'weekly'::public.lesson_frequency, 30.00, 4, '09:00', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-050@test.nl', 'teacher-diana@test.nl', 'DJ / Beats', 30, 'biweekly'::public.lesson_frequency, 30.00, 4, '09:45', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-051@test.nl', 'teacher-diana@test.nl', 'DJ / Beats', 30, 'biweekly'::public.lesson_frequency, 30.00, 4, '10:30', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-052@test.nl', 'teacher-diana@test.nl', 'DJ / Beats', 30, 'biweekly'::public.lesson_frequency, 30.00, 4, '11:15', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),

  -- ========================================================================
  -- TEACHER 6 (Frank) - Gitaarles
  -- ========================================================================
  -- Wednesday (Frank Wed 09:00–14:00)
  ('student-053@test.nl', 'teacher-frank@test.nl', 'Gitaarles', 60, 'weekly'::public.lesson_frequency, 60.00, 3, '09:00', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-054@test.nl', 'teacher-frank@test.nl', 'Gitaarles', 30, 'weekly'::public.lesson_frequency, 30.00, 3, '10:00', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-055@test.nl', 'teacher-frank@test.nl', 'Gitaarles', 30, 'biweekly'::public.lesson_frequency, 30.00, 3, '11:30', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-056@test.nl', 'teacher-frank@test.nl', 'Gitaarles', 30, 'biweekly'::public.lesson_frequency, 30.00, 3, '12:30', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-057@test.nl', 'teacher-frank@test.nl', 'Gitaarles', 30, 'biweekly'::public.lesson_frequency, 30.00, 3, '13:15', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-058@test.nl', 'teacher-frank@test.nl', 'Gitaarles', 30, 'weekly'::public.lesson_frequency, 30.00, 3, '13:45', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  -- Friday (Frank Fri 12:00–19:00)
  ('student-059@test.nl', 'teacher-frank@test.nl', 'Gitaarles', 30, 'weekly'::public.lesson_frequency, 30.00, 5, '12:00', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-060@test.nl', 'teacher-frank@test.nl', 'Gitaarles', 30, 'biweekly'::public.lesson_frequency, 30.00, 5, '13:00', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-009@test.nl', 'teacher-frank@test.nl', 'Gitaarles', 30, 'weekly'::public.lesson_frequency, 30.00, 5, '14:30', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-010@test.nl', 'teacher-frank@test.nl', 'Gitaarles', 30, 'weekly'::public.lesson_frequency, 30.00, 5, '15:15', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-011@test.nl', 'teacher-frank@test.nl', 'Gitaarles', 30, 'biweekly'::public.lesson_frequency, 30.00, 5, '15:45', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-012@test.nl', 'teacher-frank@test.nl', 'Gitaarles', 30, 'biweekly'::public.lesson_frequency, 30.00, 5, '17:45', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),

  -- ========================================================================
  -- TEACHER 7 (Grace) - Drumles
  -- ========================================================================
  -- Monday (Grace Mon 09:00–15:00)
  ('student-013@test.nl', 'teacher-grace@test.nl', 'Drumles', 30, 'weekly'::public.lesson_frequency, 30.00, 1, '09:00', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-014@test.nl', 'teacher-grace@test.nl', 'Drumles', 30, 'weekly'::public.lesson_frequency, 30.00, 1, '09:30', CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE + INTERVAL '8 months', true),
  ('student-021@test.nl', 'teacher-grace@test.nl', 'Drumles', 60, 'weekly'::public.lesson_frequency, 60.00, 1, '10:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-022@test.nl', 'teacher-grace@test.nl', 'Drumles', 30, 'biweekly'::public.lesson_frequency, 30.00, 1, '11:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-023@test.nl', 'teacher-grace@test.nl', 'Drumles', 30, 'biweekly'::public.lesson_frequency, 30.00, 1, '11:45', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-024@test.nl', 'teacher-grace@test.nl', 'Drumles', 30, 'weekly'::public.lesson_frequency, 30.00, 1, '12:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  -- Thursday (Grace Thu 09:00–15:00)
  ('student-025@test.nl', 'teacher-grace@test.nl', 'Drumles', 30, 'weekly'::public.lesson_frequency, 30.00, 4, '09:00', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-026@test.nl', 'teacher-grace@test.nl', 'Drumles', 30, 'biweekly'::public.lesson_frequency, 30.00, 4, '09:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-027@test.nl', 'teacher-grace@test.nl', 'Drumles', 30, 'biweekly'::public.lesson_frequency, 30.00, 4, '10:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-028@test.nl', 'teacher-grace@test.nl', 'Drumles', 30, 'biweekly'::public.lesson_frequency, 30.00, 4, '11:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-029@test.nl', 'teacher-grace@test.nl', 'Drumles', 30, 'weekly'::public.lesson_frequency, 30.00, 4, '11:45', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-030@test.nl', 'teacher-grace@test.nl', 'Drumles', 30, 'weekly'::public.lesson_frequency, 30.00, 4, '13:45', CURRENT_DATE - INTERVAL '45 days', NULL, true),

  -- ========================================================================
  -- TEACHER 8 (Henry) - Zangles
  -- ========================================================================
  -- Tuesday (Henry Tue 09:00–14:00)
  ('student-031@test.nl', 'teacher-henry@test.nl', 'Zangles', 30, 'weekly'::public.lesson_frequency, 30.00, 2, '09:00', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-032@test.nl', 'teacher-henry@test.nl', 'Zangles', 30, 'weekly'::public.lesson_frequency, 30.00, 2, '09:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-033@test.nl', 'teacher-henry@test.nl', 'Zangles', 60, 'weekly'::public.lesson_frequency, 60.00, 2, '10:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-034@test.nl', 'teacher-henry@test.nl', 'Zangles', 30, 'biweekly'::public.lesson_frequency, 30.00, 2, '11:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-035@test.nl', 'teacher-henry@test.nl', 'Zangles', 30, 'biweekly'::public.lesson_frequency, 30.00, 2, '11:45', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-036@test.nl', 'teacher-henry@test.nl', 'Zangles', 30, 'biweekly'::public.lesson_frequency, 30.00, 2, '12:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  -- Friday (Henry Fri 09:00–15:00)
  ('student-037@test.nl', 'teacher-henry@test.nl', 'Zangles', 30, 'weekly'::public.lesson_frequency, 30.00, 5, '09:00', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-038@test.nl', 'teacher-henry@test.nl', 'Zangles', 30, 'weekly'::public.lesson_frequency, 30.00, 5, '09:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-039@test.nl', 'teacher-henry@test.nl', 'Zangles', 30, 'biweekly'::public.lesson_frequency, 30.00, 5, '10:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-040@test.nl', 'teacher-henry@test.nl', 'Zangles', 30, 'weekly'::public.lesson_frequency, 30.00, 5, '11:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-041@test.nl', 'teacher-henry@test.nl', 'Zangles', 30, 'biweekly'::public.lesson_frequency, 30.00, 5, '13:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-042@test.nl', 'teacher-henry@test.nl', 'Zangles', 30, 'biweekly'::public.lesson_frequency, 30.00, 5, '13:45', CURRENT_DATE - INTERVAL '45 days', NULL, true),

  -- ========================================================================
  -- TEACHER 9 (Iris) - Basles
  -- ========================================================================
  -- Wednesday (Iris Wed 09:00–15:00)
  ('student-043@test.nl', 'teacher-iris@test.nl', 'Basles', 30, 'weekly'::public.lesson_frequency, 30.00, 3, '10:00', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-044@test.nl', 'teacher-iris@test.nl', 'Basles', 30, 'weekly'::public.lesson_frequency, 30.00, 3, '10:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-045@test.nl', 'teacher-iris@test.nl', 'Basles', 60, 'weekly'::public.lesson_frequency, 60.00, 3, '11:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-046@test.nl', 'teacher-iris@test.nl', 'Basles', 30, 'biweekly'::public.lesson_frequency, 30.00, 3, '12:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-047@test.nl', 'teacher-iris@test.nl', 'Basles', 30, 'biweekly'::public.lesson_frequency, 30.00, 3, '12:45', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-048@test.nl', 'teacher-iris@test.nl', 'Basles', 30, 'biweekly'::public.lesson_frequency, 30.00, 3, '13:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  -- Thursday (Iris Thu 12:00–19:00)
  ('student-049@test.nl', 'teacher-iris@test.nl', 'Basles', 30, 'weekly'::public.lesson_frequency, 30.00, 4, '12:00', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-050@test.nl', 'teacher-iris@test.nl', 'Basles', 30, 'weekly'::public.lesson_frequency, 30.00, 4, '12:30', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-051@test.nl', 'teacher-iris@test.nl', 'Basles', 30, 'biweekly'::public.lesson_frequency, 30.00, 4, '13:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-052@test.nl', 'teacher-iris@test.nl', 'Basles', 30, 'weekly'::public.lesson_frequency, 30.00, 4, '14:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-053@test.nl', 'teacher-iris@test.nl', 'Basles', 30, 'biweekly'::public.lesson_frequency, 30.00, 4, '16:15', CURRENT_DATE - INTERVAL '45 days', NULL, true),
  ('student-054@test.nl', 'teacher-iris@test.nl', 'Basles', 30, 'biweekly'::public.lesson_frequency, 30.00, 4, '16:45', CURRENT_DATE - INTERVAL '45 days', NULL, true)

  -- ========================================================================
  -- NOTE: Teacher 10 (Jack) has NO lesson agreements (no students)
  -- ========================================================================
) AS agreement_data(student_email, teacher_email, lesson_type_name, duration_minutes, frequency, price_per_lesson, day_of_week, start_time, start_date, end_date, is_active)
INNER JOIN public.profiles student_profile ON student_profile.email = agreement_data.student_email
INNER JOIN public.profiles teacher_profile ON teacher_profile.email = agreement_data.teacher_email
INNER JOIN public.teachers t ON t.user_id = teacher_profile.user_id
INNER JOIN public.lesson_types lt ON lt.name = agreement_data.lesson_type_name
WHERE NOT EXISTS (
  SELECT 1 FROM public.lesson_agreements la
  WHERE la.student_user_id = student_profile.user_id
    AND la.teacher_user_id = t.user_id
    AND la.lesson_type_id = lt.id
    AND la.day_of_week = agreement_data.day_of_week
    AND la.start_time = agreement_data.start_time::TIME
    AND la.start_date = agreement_data.start_date
);

-- Snap 12 of the +8-month ends onto commitment_end (exact minimum-term floor).
UPDATE public.lesson_agreements AS la
SET end_date = la.commitment_end
WHERE la.id IN (
  SELECT id
  FROM public.lesson_agreements
  WHERE end_date = (CURRENT_DATE + INTERVAL '8 months')::date
  ORDER BY day_of_week, start_time, student_user_id
  LIMIT 12
);

-- -----------------------------------------------------------------------------
-- CONSOLIDATE BANDCOACHING AGENDA EVENTS
-- -----------------------------------------------------------------------------
-- The trigger creates 1 agenda_event per lesson_agreement. For group lessons
-- (Bandcoaching), we want 1 event with multiple participants instead of 8
-- separate events. This block:
-- 1. Creates 1 consolidated Bandcoaching event for teacher Eve
-- 2. Adds all Bandcoaching students as participants to this single event
-- 3. Deletes the 8 individual events that the trigger created
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_eve_teacher_user_id UUID;
  v_bandcoaching_lt_id UUID;
  v_consolidated_event_id UUID;
  v_first_start_date DATE;
  v_last_end_date DATE;
BEGIN
  -- Get Eve's teacher user_id (teachers table uses user_id as PK)
  SELECT t.user_id INTO v_eve_teacher_user_id
  FROM public.teachers t
  JOIN public.profiles p ON p.user_id = t.user_id
  WHERE p.email = 'teacher-eve@test.nl';

  -- Get Bandcoaching lesson type ID
  SELECT id INTO v_bandcoaching_lt_id
  FROM public.lesson_types WHERE name = 'Bandcoaching';

  -- Date range for Bandcoaching. Open-ended members → open-ended consolidated series.
  SELECT
    MIN(start_date),
    CASE WHEN bool_or(end_date IS NULL) THEN NULL ELSE MAX(end_date) END
  INTO v_first_start_date, v_last_end_date
  FROM public.lesson_agreements
  WHERE teacher_user_id = v_eve_teacher_user_id AND lesson_type_id = v_bandcoaching_lt_id;

  -- Adjust start_date to be a Monday (day_of_week = 1)
  -- If v_first_start_date is not a Monday, find the next Monday after it
  -- EXTRACT(DOW FROM date) returns 0=Sunday, 1=Monday, ..., 6=Saturday
  IF EXTRACT(DOW FROM v_first_start_date) != 1 THEN
    -- Move to next Monday: add (8 - current_dow) % 7 days, but if current_dow is 0 (Sunday), add 1
    v_first_start_date := v_first_start_date + ((8 - EXTRACT(DOW FROM v_first_start_date)::int) % 7)::int;
    -- If the result is still not Monday (edge case for Sunday), adjust
    IF EXTRACT(DOW FROM v_first_start_date) != 1 THEN
      v_first_start_date := v_first_start_date + (1 - EXTRACT(DOW FROM v_first_start_date)::int + 7) % 7;
    END IF;
  END IF;

  -- Delete the individual agenda_events that were auto-created by the trigger
  -- (This also cascades to delete their agenda_participants via ON DELETE CASCADE)
  DELETE FROM public.agenda_events
  WHERE source_type = 'lesson_agreement'
    AND source_id IN (
      SELECT id FROM public.lesson_agreements
      WHERE teacher_user_id = v_eve_teacher_user_id AND lesson_type_id = v_bandcoaching_lt_id
    );

  -- Create 1 consolidated Bandcoaching event
  -- Note: source_type = 'manual' because we're not linking to a single lesson_agreement
  -- The start_date is guaranteed to be a Monday (matching day_of_week = 1 from agreements)
  INSERT INTO public.agenda_events (
    source_type, source_id, owner_user_id, title, description,
    start_date, start_time, end_date, end_time,
    is_all_day, recurring, recurring_frequency, recurring_end_date,
    color, created_by, updated_by
  ) VALUES (
    'manual', NULL, v_eve_teacher_user_id, 'Bandcoaching', 'Groepsles met meerdere deelnemers',
    v_first_start_date, '14:00'::TIME,
    v_last_end_date, '15:00'::TIME,
    false, true, 'biweekly'::public.lesson_frequency, v_last_end_date,
    '#6366F1', v_eve_teacher_user_id, v_eve_teacher_user_id
  )
  RETURNING id INTO v_consolidated_event_id;

  -- Add Eve (teacher) as participant
  INSERT INTO public.agenda_participants (event_id, user_id)
  VALUES (v_consolidated_event_id, v_eve_teacher_user_id);

  -- Add all Bandcoaching students as participants
  INSERT INTO public.agenda_participants (event_id, user_id)
  SELECT DISTINCT v_consolidated_event_id, la.student_user_id
  FROM public.lesson_agreements la
  WHERE la.teacher_user_id = v_eve_teacher_user_id
    AND la.lesson_type_id = v_bandcoaching_lt_id;
END $$;

-- -----------------------------------------------------------------------------
-- PROFILE DATE_OF_BIRTH
-- -----------------------------------------------------------------------------
-- Students: billing age tariff uses threshold 21 (youth vs adult Stripe prices).
-- As of 2026-11: under 18 → kids; 18–20 → youth tariff; 21+ → adult tariff.
-- Mix youth and adult on the same lesson options so both Prices can be tested.
-- student-019: mid-year Stripe switch fixture (adult from 1st of month after 21st birthday).
-- Teachers / staff / admins: half of each group gets an adult DOB for UI testing.
-- -----------------------------------------------------------------------------
UPDATE public.profiles p
SET date_of_birth = dob.date_of_birth
FROM (
  SELECT user_id, date_of_birth FROM (VALUES
    -- Privileged (4 of 8): site_admin, 1 admin, 2 staff
    ('10000000-0001-0000-0000-000000000000'::uuid, '1985-04-12'::date), -- site_admin ~41
    ('20000000-0001-0000-0000-000000000000'::uuid, '1988-09-03'::date), -- admin-one ~38
    ('30000000-0001-0000-0000-000000000000'::uuid, '1992-01-20'::date), -- staff-one ~34
    ('30000000-0002-0000-0000-000000000000'::uuid, '1990-06-15'::date), -- staff-two ~36
    -- Teachers (5 of 10): Alice–Eva
    ('40000000-0001-0000-0000-000000000000'::uuid, '1987-03-08'::date), -- Alice ~39
    ('40000000-0002-0000-0000-000000000000'::uuid, '1991-11-22'::date), -- Bob ~35
    ('40000000-0003-0000-0000-000000000000'::uuid, '1989-07-14'::date), -- Charlotte ~37
    ('40000000-0004-0000-0000-000000000000'::uuid, '1993-02-28'::date), -- Diana ~33
    ('40000000-0005-0000-0000-000000000000'::uuid, '1986-12-01'::date), -- Eva ~40
    -- 001–008 Bandcoaching (60 biweekly): kids, teens, youth 18–20, adults
    ('50000000-0001-0000-0000-000000000000'::uuid, '2016-03-12'::date), -- ~10
    ('50000000-0002-0000-0000-000000000000'::uuid, '2014-07-22'::date), -- ~12
    ('50000000-0003-0000-0000-000000000000'::uuid, '2012-11-05'::date), -- ~14
    ('50000000-0004-0000-0000-000000000000'::uuid, '2009-05-18'::date), -- ~17
    ('50000000-0005-0000-0000-000000000000'::uuid, '2007-02-09'::date), -- ~19 youth
    ('50000000-0006-0000-0000-000000000000'::uuid, '2006-08-30'::date), -- ~20 youth
    ('50000000-0007-0000-0000-000000000000'::uuid, '2004-01-15'::date), -- ~22 adult
    ('50000000-0008-0000-0000-000000000000'::uuid, '1998-09-03'::date), -- ~28 adult
    -- 009–014 Alice Gitaar (duration mix): alternate youth / adult per product
    ('50000000-0009-0000-0000-000000000000'::uuid, '2015-06-01'::date), -- ~11 youth 30w
    ('50000000-0010-0000-0000-000000000000'::uuid, '2003-04-20'::date), -- ~23 adult 45w
    ('50000000-0011-0000-0000-000000000000'::uuid, '2008-12-11'::date), -- ~17 youth 60w
    ('50000000-0012-0000-0000-000000000000'::uuid, '1995-10-08'::date), -- ~31 adult 30bi
    ('50000000-0013-0000-0000-000000000000'::uuid, '2006-11-20'::date), -- ~20 youth 45bi
    ('50000000-0014-0000-0000-000000000000'::uuid, '1988-03-27'::date), -- ~38 adult 90w
    -- 015–020 Alice Drum: youth/adult mix
    ('50000000-0015-0000-0000-000000000000'::uuid, '2013-09-14'::date), -- ~13
    ('50000000-0016-0000-0000-000000000000'::uuid, '2001-07-02'::date), -- ~25
    ('50000000-0017-0000-0000-000000000000'::uuid, '2007-12-28'::date), -- ~18
    ('50000000-0018-0000-0000-000000000000'::uuid, '1992-05-16'::date), -- ~34
    -- Benjamin Hendriks (student-019): turns 21 on 2027-02-14 → adult tariff from 2027-03-01
    -- (Sep–Feb youth, Mar–Jul adult in school year 2026/27). Active Alice Drumles agreement for Stripe check.
    ('50000000-0019-0000-0000-000000000000'::uuid, '2006-02-14'::date),
    ('50000000-0020-0000-0000-000000000000'::uuid, '2005-01-10'::date), -- ~21 adult
    -- 021–032 Bob Bas/Keyboard
    ('50000000-0021-0000-0000-000000000000'::uuid, '2011-04-03'::date), -- ~15
    ('50000000-0022-0000-0000-000000000000'::uuid, '1999-11-19'::date), -- ~27
    ('50000000-0023-0000-0000-000000000000'::uuid, '2006-06-25'::date), -- ~20
    ('50000000-0024-0000-0000-000000000000'::uuid, '1985-08-14'::date), -- ~41
    ('50000000-0025-0000-0000-000000000000'::uuid, '2010-01-29'::date), -- ~16
    ('50000000-0026-0000-0000-000000000000'::uuid, '2002-03-07'::date), -- ~24
    ('50000000-0027-0000-0000-000000000000'::uuid, '2008-10-21'::date), -- ~18
    ('50000000-0028-0000-0000-000000000000'::uuid, '1996-12-12'::date), -- ~30
    ('50000000-0029-0000-0000-000000000000'::uuid, '2007-05-05'::date), -- ~19
    ('50000000-0030-0000-0000-000000000000'::uuid, '1990-02-18'::date), -- ~36
    ('50000000-0031-0000-0000-000000000000'::uuid, '2014-08-09'::date), -- ~12
    ('50000000-0032-0000-0000-000000000000'::uuid, '2000-09-30'::date), -- ~26
    -- 033–044 Charlie Sax / Henry Zang overlap students
    ('50000000-0033-0000-0000-000000000000'::uuid, '2009-02-14'::date), -- ~17
    ('50000000-0034-0000-0000-000000000000'::uuid, '1994-06-22'::date), -- ~32
    ('50000000-0035-0000-0000-000000000000'::uuid, '2006-04-11'::date), -- ~20
    ('50000000-0036-0000-0000-000000000000'::uuid, '1982-11-03'::date), -- ~44
    ('50000000-0037-0000-0000-000000000000'::uuid, '2012-07-17'::date), -- ~14
    ('50000000-0038-0000-0000-000000000000'::uuid, '2003-01-26'::date), -- ~23
    ('50000000-0039-0000-0000-000000000000'::uuid, '2008-05-08'::date), -- ~18
    ('50000000-0040-0000-0000-000000000000'::uuid, '1997-09-15'::date), -- ~29
    ('50000000-0041-0000-0000-000000000000'::uuid, '2006-10-02'::date), -- ~20
    ('50000000-0042-0000-0000-000000000000'::uuid, '1991-12-24'::date), -- ~35
    ('50000000-0043-0000-0000-000000000000'::uuid, '2015-11-11'::date), -- ~11
    ('50000000-0044-0000-0000-000000000000'::uuid, '2004-08-07'::date), -- ~22
    -- 045–052 Diana DJ / Iris Bas
    ('50000000-0045-0000-0000-000000000000'::uuid, '2010-06-19'::date), -- ~16
    ('50000000-0046-0000-0000-000000000000'::uuid, '1993-03-28'::date), -- ~33
    ('50000000-0047-0000-0000-000000000000'::uuid, '2007-09-01'::date), -- ~19
    ('50000000-0048-0000-0000-000000000000'::uuid, '1987-07-13'::date), -- ~39
    ('50000000-0049-0000-0000-000000000000'::uuid, '2013-02-27'::date), -- ~13
    ('50000000-0050-0000-0000-000000000000'::uuid, '2001-10-04'::date), -- ~25
    ('50000000-0051-0000-0000-000000000000'::uuid, '2006-01-22'::date), -- ~20
    ('50000000-0052-0000-0000-000000000000'::uuid, '1998-04-16'::date), -- ~28
    -- 053–060 Frank Gitaar (+ Iris for 053/054)
    ('50000000-0053-0000-0000-000000000000'::uuid, '2011-12-08'::date), -- ~15
    ('50000000-0054-0000-0000-000000000000'::uuid, '1999-08-31'::date), -- ~27
    ('50000000-0055-0000-0000-000000000000'::uuid, '2008-03-19'::date), -- ~18
    ('50000000-0056-0000-0000-000000000000'::uuid, '1989-05-23'::date), -- ~37
    ('50000000-0057-0000-0000-000000000000'::uuid, '2006-07-06'::date), -- ~20
    ('50000000-0058-0000-0000-000000000000'::uuid, '2002-11-29'::date), -- ~24
    ('50000000-0059-0000-0000-000000000000'::uuid, '2016-01-04'::date), -- ~10
    ('50000000-0060-0000-0000-000000000000'::uuid, '1994-09-21'::date), -- ~32
    -- 061–062 trial-only
    ('50000000-0061-0000-0000-000000000000'::uuid, '2012-05-16'::date), -- ~14
    ('50000000-0062-0000-0000-000000000000'::uuid, '2009-09-08'::date), -- ~17
    -- 063–064 Stripe pro-rata (youth)
    ('50000000-0063-0000-0000-000000000000'::uuid, '2012-03-10'::date), -- ~14
    ('50000000-0064-0000-0000-000000000000'::uuid, '2011-11-22'::date)  -- ~15
  ) AS t(user_id, date_of_birth)
) dob
WHERE p.user_id = dob.user_id;

-- Rewrite agreement price snapshots from lesson_type_options age tariffs.
-- Threshold matches app_settings.vat.age_threshold_years (bootstrap: 21).
UPDATE public.lesson_agreements la
SET price_per_lesson = priced.euros
FROM (
	SELECT
		la2.id AS agreement_id,
		ROUND(
			(
				CASE
					WHEN p.date_of_birth IS NULL THEN lto.price_per_lesson_adult_cents
					WHEN (p.date_of_birth + make_interval(years => COALESCE(
						(SELECT (value->>'age_threshold_years')::integer FROM public.app_settings WHERE key = 'vat'),
						21
					)))::date <= la2.start_date THEN lto.price_per_lesson_adult_cents
					ELSE lto.price_per_lesson_youth_cents
				END
			)::numeric / 100,
			2
		) AS euros
	FROM public.lesson_agreements la2
	INNER JOIN public.profiles p ON p.user_id = la2.student_user_id
	INNER JOIN public.lesson_type_options lto
		ON lto.lesson_type_id = la2.lesson_type_id
		AND lto.duration_minutes = la2.duration_minutes
		AND lto.frequency = la2.frequency
) priced
WHERE la.id = priced.agreement_id
	AND priced.euros IS NOT NULL;

-- Trial-only students have no lesson_agreement trigger; create student rows explicitly.
SELECT public.ensure_student_exists('50000000-0061-0000-0000-000000000000');
SELECT public.ensure_student_exists('50000000-0062-0000-0000-000000000000');

-- -----------------------------------------------------------------------------
-- MANUAL AGENDA EVENTS (for dev menu users)
-- -----------------------------------------------------------------------------
-- All users that appear in the Dev Tools login menu get:
-- - 1 one-off event on a day they DON'T have lessons
-- - 1 recurring weekly event on a different day they DON'T have lessons
-- - owner_user_id and created_by set to the creating user
-- Plus shared events with multiple participants (from dev menu) so the same
-- event appears in multiple users' agendas.
--
-- IMPORTANT: Events are scheduled to NOT overlap with teacher lessons:
-- - Teacher Alice: Monday mixed-duration Gitaar (from 08:00) + Drum (from 14:00)
-- - Teacher Eve: Monday 14:00-15:00 (Bandcoaching) — one consolidated multi-participant event
-- - Teacher Jack: NO lessons (no students)
-- - Non-teachers can have events on any day
--
-- Schedule per teacher:
-- - Alice: Tuesday + Thursday (avoids her Monday lessons)
-- - Eve: Tuesday + Wednesday (avoids her Monday Bandcoaching)
-- - Jack: Tuesday + Wednesday (no lessons, so any day works)
-- -----------------------------------------------------------------------------

-- Non-teacher users: Tuesday and Wednesday events (no lesson conflicts)
WITH
  non_teacher_dev_users AS (
    SELECT user_id FROM public.profiles WHERE email IN (
      'site-admin@test.nl', 'admin-one@test.nl', 'staff-one@test.nl',
      'student-001@test.nl', 'student-009@test.nl', 'student-010@test.nl',
      'student-061@test.nl', 'student-062@test.nl',
      'user-001@test.nl', 'user-002@test.nl', 'user-003@test.nl'
    )
  ),
  week_start AS (SELECT date_trunc('week', CURRENT_DATE)::date AS ws),
  inserted AS (
    INSERT INTO public.agenda_events (
      source_type, source_id, owner_user_id, title, description, start_date, start_time, end_date, end_time,
      is_all_day, recurring, recurring_frequency, recurring_end_date, color, created_by, updated_by
    )
    SELECT
      'manual',
      NULL,
      d.user_id,
      CASE n
        WHEN 0 THEN 'Persoonlijke afspraak'
        WHEN 1 THEN 'Terugkerende planning'
      END,
      CASE WHEN n = 1 THEN 'Terugkerende afspraak' END,
      -- n=0: Tuesday (+1), n=1: Wednesday (+2)
      (SELECT ws FROM week_start) + (CASE n WHEN 0 THEN 1 WHEN 1 THEN 2 END)::integer,
      (CASE n WHEN 0 THEN '10:00' WHEN 1 THEN '15:00' END)::time,
      (SELECT ws FROM week_start) + (CASE n WHEN 0 THEN 1 WHEN 1 THEN 2 END)::integer,
      (CASE n WHEN 0 THEN '11:00' WHEN 1 THEN '16:00' END)::time,
      false,
      n = 1,
      CASE WHEN n = 1 THEN 'weekly'::public.lesson_frequency END,
      CASE WHEN n = 1 THEN (CURRENT_DATE + interval '3 months')::date END,
      CASE n WHEN 0 THEN '#4ade80' WHEN 1 THEN '#86efac' END,
      d.user_id,
      d.user_id
    FROM non_teacher_dev_users d
    CROSS JOIN (VALUES (0), (1)) AS t(n)
    RETURNING id, owner_user_id
  )
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT id, owner_user_id FROM inserted;

-- Teacher Alice: Tuesday and Thursday events (avoids Monday + Wednesday lessons)
WITH
  alice AS (SELECT user_id FROM public.profiles WHERE email = 'teacher-alice@test.nl'),
  week_start AS (SELECT date_trunc('week', CURRENT_DATE)::date AS ws),
  inserted AS (
    INSERT INTO public.agenda_events (
      source_type, source_id, owner_user_id, title, description, start_date, start_time, end_date, end_time,
      is_all_day, recurring, recurring_frequency, recurring_end_date, color, created_by, updated_by
    )
    SELECT
      'manual',
      NULL,
      a.user_id,
      CASE n WHEN 0 THEN 'Persoonlijke afspraak' WHEN 1 THEN 'Terugkerende planning' END,
      CASE WHEN n = 1 THEN 'Terugkerende afspraak' END,
      -- n=0: Tuesday (+1), n=1: Thursday (+3) - avoids Monday and Wednesday lessons
      (SELECT ws FROM week_start) + (CASE n WHEN 0 THEN 1 WHEN 1 THEN 3 END)::integer,
      (CASE n WHEN 0 THEN '10:00' WHEN 1 THEN '15:00' END)::time,
      (SELECT ws FROM week_start) + (CASE n WHEN 0 THEN 1 WHEN 1 THEN 3 END)::integer,
      (CASE n WHEN 0 THEN '11:00' WHEN 1 THEN '16:00' END)::time,
      false,
      n = 1,
      CASE WHEN n = 1 THEN 'weekly'::public.lesson_frequency END,
      CASE WHEN n = 1 THEN (CURRENT_DATE + interval '3 months')::date END,
      CASE n WHEN 0 THEN '#4ade80' WHEN 1 THEN '#86efac' END,
      a.user_id,
      a.user_id
    FROM alice a
    CROSS JOIN (VALUES (0), (1)) AS t(n)
    RETURNING id, owner_user_id
  )
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT id, owner_user_id FROM inserted;

-- Teacher Eve: Tuesday and Wednesday events (avoids Monday Bandcoaching)
WITH
  eve AS (SELECT user_id FROM public.profiles WHERE email = 'teacher-eve@test.nl'),
  week_start AS (SELECT date_trunc('week', CURRENT_DATE)::date AS ws),
  inserted AS (
    INSERT INTO public.agenda_events (
      source_type, source_id, owner_user_id, title, description, start_date, start_time, end_date, end_time,
      is_all_day, recurring, recurring_frequency, recurring_end_date, color, created_by, updated_by
    )
    SELECT
      'manual',
      NULL,
      e.user_id,
      CASE n WHEN 0 THEN 'Persoonlijke afspraak' WHEN 1 THEN 'Terugkerende planning' END,
      CASE WHEN n = 1 THEN 'Terugkerende afspraak' END,
      -- n=0: Tuesday (+1), n=1: Wednesday (+2) - avoids Monday Bandcoaching
      (SELECT ws FROM week_start) + (CASE n WHEN 0 THEN 1 WHEN 1 THEN 2 END)::integer,
      (CASE n WHEN 0 THEN '10:00' WHEN 1 THEN '15:00' END)::time,
      (SELECT ws FROM week_start) + (CASE n WHEN 0 THEN 1 WHEN 1 THEN 2 END)::integer,
      (CASE n WHEN 0 THEN '11:00' WHEN 1 THEN '16:00' END)::time,
      false,
      n = 1,
      CASE WHEN n = 1 THEN 'weekly'::public.lesson_frequency END,
      CASE WHEN n = 1 THEN (CURRENT_DATE + interval '3 months')::date END,
      CASE n WHEN 0 THEN '#4ade80' WHEN 1 THEN '#86efac' END,
      e.user_id,
      e.user_id
    FROM eve e
    CROSS JOIN (VALUES (0), (1)) AS t(n)
    RETURNING id, owner_user_id
  )
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT id, owner_user_id FROM inserted;

-- Teacher Jack: Tuesday and Wednesday events (no lessons, any day works)
WITH
  jack AS (SELECT user_id FROM public.profiles WHERE email = 'teacher-jack@test.nl'),
  week_start AS (SELECT date_trunc('week', CURRENT_DATE)::date AS ws),
  inserted AS (
    INSERT INTO public.agenda_events (
      source_type, source_id, owner_user_id, title, description, start_date, start_time, end_date, end_time,
      is_all_day, recurring, recurring_frequency, recurring_end_date, color, created_by, updated_by
    )
    SELECT
      'manual',
      NULL,
      j.user_id,
      CASE n WHEN 0 THEN 'Persoonlijke afspraak' WHEN 1 THEN 'Terugkerende planning' END,
      CASE WHEN n = 1 THEN 'Terugkerende afspraak' END,
      -- n=0: Tuesday (+1), n=1: Wednesday (+2)
      (SELECT ws FROM week_start) + (CASE n WHEN 0 THEN 1 WHEN 1 THEN 2 END)::integer,
      (CASE n WHEN 0 THEN '10:00' WHEN 1 THEN '15:00' END)::time,
      (SELECT ws FROM week_start) + (CASE n WHEN 0 THEN 1 WHEN 1 THEN 2 END)::integer,
      (CASE n WHEN 0 THEN '11:00' WHEN 1 THEN '16:00' END)::time,
      false,
      n = 1,
      CASE WHEN n = 1 THEN 'weekly'::public.lesson_frequency END,
      CASE WHEN n = 1 THEN (CURRENT_DATE + interval '3 months')::date END,
      CASE n WHEN 0 THEN '#4ade80' WHEN 1 THEN '#86efac' END,
      j.user_id,
      j.user_id
    FROM jack j
    CROSS JOIN (VALUES (0), (1)) AS t(n)
    RETURNING id, owner_user_id
  )
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT id, owner_user_id FROM inserted;

-- Multi-participant event: Vergadering (site-admin, admin-one, staff-one)
WITH new_event AS (
  INSERT INTO public.agenda_events (
    source_type, source_id, owner_user_id, title, description, start_date, start_time, end_date, end_time,
    is_all_day, recurring, recurring_frequency, recurring_end_date, color, created_by, updated_by
  )
  SELECT
    'manual', NULL, p.user_id, 'Vergadering', NULL,
    date_trunc('week', CURRENT_DATE)::date + 1, '14:00'::time,
    date_trunc('week', CURRENT_DATE)::date + 1, '15:00'::time,
    false, false, NULL, NULL, '#60a5fa', p.user_id, p.user_id
  FROM public.profiles p WHERE p.email = 'site-admin@test.nl'
  RETURNING id
)
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT e.id, p.user_id FROM new_event e
CROSS JOIN public.profiles p WHERE p.email IN ('site-admin@test.nl', 'admin-one@test.nl', 'staff-one@test.nl');

-- Multi-participant recurring event: Wekelijks overleg (teacher-alice + haar student-012)
-- Teacher-student pairs can see each other via lesson_agreements RLS
WITH new_event AS (
  INSERT INTO public.agenda_events (
    source_type, source_id, owner_user_id, title, description, start_date, start_time, end_date, end_time,
    is_all_day, recurring, recurring_frequency, recurring_end_date, color, created_by, updated_by
  )
  SELECT
    'manual', NULL, p.user_id, 'Wekelijks overleg', 'Terugkerende afspraak',
    date_trunc('week', CURRENT_DATE)::date + 3, '09:00'::time,  -- Thursday (+3)
    date_trunc('week', CURRENT_DATE)::date + 3, '10:00'::time,
    false, true, 'weekly'::public.lesson_frequency, (CURRENT_DATE + interval '3 months')::date, '#facc15', p.user_id, p.user_id
  FROM public.profiles p WHERE p.email = 'teacher-alice@test.nl'
  RETURNING id
)
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT e.id, p.user_id FROM new_event e
CROSS JOIN public.profiles p WHERE p.email IN ('teacher-alice@test.nl', 'student-012@test.nl');

-- Multi-participant recurring event: Team sync (site_admin, admin-one, staff-one)
WITH new_event AS (
  INSERT INTO public.agenda_events (
    source_type, source_id, owner_user_id, title, description, start_date, start_time, end_date, end_time,
    is_all_day, recurring, recurring_frequency, recurring_end_date, color, created_by, updated_by
  )
  SELECT
    'manual', NULL, p.user_id, 'Team sync', 'Wekelijkse teamsync',
    date_trunc('week', CURRENT_DATE)::date + 2, '10:00'::time,
    date_trunc('week', CURRENT_DATE)::date + 2, '11:00'::time,
    false, true, 'weekly'::public.lesson_frequency, (CURRENT_DATE + interval '3 months')::date, '#60a5fa', p.user_id, p.user_id
  FROM public.profiles p WHERE p.email = 'site-admin@test.nl'
  RETURNING id
)
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT e.id, p.user_id FROM new_event e
CROSS JOIN public.profiles p WHERE p.email IN ('site-admin@test.nl', 'admin-one@test.nl', 'staff-one@test.nl');

-- Multi-participant event 2: Lesoverleg (teacher-eve + student-001 who have Bandcoaching agreement)
-- Scheduled on Tuesday at 16:00 to avoid any conflict with Bandcoaching (Monday 14:00)
WITH new_event AS (
  INSERT INTO public.agenda_events (
    source_type, source_id, owner_user_id, title, description, start_date, start_time, end_date, end_time,
    is_all_day, recurring, recurring_frequency, recurring_end_date, color, created_by, updated_by
  )
  SELECT
    'manual', NULL, p.user_id, 'Lesoverleg', 'Overleg docent en leerling',
    date_trunc('week', CURRENT_DATE)::date + 1, '16:00'::time,  -- Tuesday (+1) at 16:00
    date_trunc('week', CURRENT_DATE)::date + 1, '17:00'::time,
    false, false, NULL, NULL, '#4ade80', p.user_id, p.user_id
  FROM public.profiles p WHERE p.email = 'teacher-eve@test.nl'
  RETURNING id
)
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT e.id, p.user_id FROM new_event e
CROSS JOIN public.profiles p WHERE p.email IN ('teacher-eve@test.nl', 'student-001@test.nl');

-- Multi-participant event 3: Project kick-off (privileged users only)
WITH new_event AS (
  INSERT INTO public.agenda_events (
    source_type, source_id, owner_user_id, title, description, start_date, start_time, end_date, end_time,
    is_all_day, recurring, recurring_frequency, recurring_end_date, color, created_by, updated_by
  )
  SELECT
    'manual', NULL, p.user_id, 'Project kick-off', 'Gezamenlijke kick-off',
    date_trunc('week', CURRENT_DATE)::date + 4, '09:00'::time,
    date_trunc('week', CURRENT_DATE)::date + 4, '10:30'::time,
    false, false, NULL, NULL, '#facc15', p.user_id, p.user_id
  FROM public.profiles p WHERE p.email = 'staff-one@test.nl'
  RETURNING id
)
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT e.id, p.user_id FROM new_event e
CROSS JOIN public.profiles p WHERE p.email IN ('staff-one@test.nl', 'admin-one@test.nl');

-- -----------------------------------------------------------------------------
-- EXTRA AGENDA EVENTS FOR SITE_ADMIN (Jan Willem)
-- More events across past month, current month, and next month
-- Recurring events that started weeks ago
-- -----------------------------------------------------------------------------

-- One-off events in the past month for site_admin
WITH site_admin AS (
  SELECT user_id FROM public.profiles WHERE email = 'site-admin@test.nl'
),
past_events AS (
  INSERT INTO public.agenda_events (
    source_type, source_id, owner_user_id, title, description, start_date, start_time, end_date, end_time,
    is_all_day, recurring, recurring_frequency, recurring_end_date, color, created_by, updated_by
  )
  SELECT
    'manual', NULL, sa.user_id,
    CASE n
      WHEN 0 THEN 'Klantgesprek'
      WHEN 1 THEN 'Review meeting'
      WHEN 2 THEN 'Training sessie'
      WHEN 3 THEN 'Presentatie'
    END,
    'Afgelopen event',
    (CURRENT_DATE - interval '3 weeks')::date + n,
    (CASE n WHEN 0 THEN '09:00' WHEN 1 THEN '11:00' WHEN 2 THEN '14:00' WHEN 3 THEN '16:00' END)::time,
    (CURRENT_DATE - interval '3 weeks')::date + n,
    (CASE n WHEN 0 THEN '10:00' WHEN 1 THEN '12:00' WHEN 2 THEN '15:30' WHEN 3 THEN '17:00' END)::time,
    false, false, NULL, NULL,
    CASE n WHEN 0 THEN '#94a3b8' WHEN 1 THEN '#a78bfa' WHEN 2 THEN '#fb923c' WHEN 3 THEN '#38bdf8' END,
    sa.user_id, sa.user_id
  FROM site_admin sa
  CROSS JOIN generate_series(0, 3) n
  RETURNING id, owner_user_id
)
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT id, owner_user_id FROM past_events;

-- One-off events in the next month for site_admin
WITH site_admin AS (
  SELECT user_id FROM public.profiles WHERE email = 'site-admin@test.nl'
),
future_events AS (
  INSERT INTO public.agenda_events (
    source_type, source_id, owner_user_id, title, description, start_date, start_time, end_date, end_time,
    is_all_day, recurring, recurring_frequency, recurring_end_date, color, created_by, updated_by
  )
  SELECT
    'manual', NULL, sa.user_id,
    CASE n
      WHEN 0 THEN 'Strategie sessie'
      WHEN 1 THEN 'Product launch'
      WHEN 2 THEN 'Team building'
      WHEN 3 THEN 'Kwartaal review'
      WHEN 4 THEN 'Planning Q3'
    END,
    'Toekomstig event',
    (CURRENT_DATE + interval '2 weeks')::date + n * 2,
    (CASE n WHEN 0 THEN '10:00' WHEN 1 THEN '13:00' WHEN 2 THEN '09:00' WHEN 3 THEN '15:00' WHEN 4 THEN '11:00' END)::time,
    (CURRENT_DATE + interval '2 weeks')::date + n * 2,
    (CASE n WHEN 0 THEN '12:00' WHEN 1 THEN '14:30' WHEN 2 THEN '17:00' WHEN 3 THEN '16:30' WHEN 4 THEN '12:30' END)::time,
    false, false, NULL, NULL,
    CASE n WHEN 0 THEN '#22c55e' WHEN 1 THEN '#ec4899' WHEN 2 THEN '#14b8a6' WHEN 3 THEN '#f97316' WHEN 4 THEN '#8b5cf6' END,
    sa.user_id, sa.user_id
  FROM site_admin sa
  CROSS JOIN generate_series(0, 4) n
  RETURNING id, owner_user_id
)
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT id, owner_user_id FROM future_events;

-- Multi-participant recurring event: Standup (site-admin, admin-one, staff-one)
WITH new_event AS (
  INSERT INTO public.agenda_events (
    source_type, source_id, owner_user_id, title, description, start_date, start_time, end_date, end_time,
    is_all_day, recurring, recurring_frequency, recurring_end_date, color, created_by, updated_by
  )
  SELECT
    'manual', NULL, p.user_id, 'Standup', 'Recurring event gestart 4 weken geleden',
    (date_trunc('week', CURRENT_DATE) - interval '4 weeks')::date, '09:30'::time,
    (date_trunc('week', CURRENT_DATE) - interval '4 weeks')::date, '10:00'::time,
    false, true, 'weekly'::public.lesson_frequency, (CURRENT_DATE + interval '2 months')::date, '#06b6d4', p.user_id, p.user_id
  FROM public.profiles p WHERE p.email = 'site-admin@test.nl'
  RETURNING id
)
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT e.id, p.user_id FROM new_event e
CROSS JOIN public.profiles p WHERE p.email IN ('site-admin@test.nl', 'admin-one@test.nl', 'staff-one@test.nl');

-- Multi-participant recurring event: Sprint review (privileged users only)
WITH new_event AS (
  INSERT INTO public.agenda_events (
    source_type, source_id, owner_user_id, title, description, start_date, start_time, end_date, end_time,
    is_all_day, recurring, recurring_frequency, recurring_end_date, color, created_by, updated_by
  )
  SELECT
    'manual', NULL, p.user_id, 'Sprint review', 'Recurring event gestart 4 weken geleden',
    (date_trunc('week', CURRENT_DATE) - interval '4 weeks')::date + 4, '10:00'::time,
    (date_trunc('week', CURRENT_DATE) - interval '4 weeks')::date + 4, '11:30'::time,
    false, true, 'biweekly'::public.lesson_frequency, (CURRENT_DATE + interval '2 months')::date, '#84cc16', p.user_id, p.user_id
  FROM public.profiles p WHERE p.email = 'site-admin@test.nl'
  RETURNING id
)
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT e.id, p.user_id FROM new_event e
CROSS JOIN public.profiles p WHERE p.email IN ('site-admin@test.nl', 'admin-one@test.nl', 'staff-one@test.nl');

-- Multi-participant recurring event: 1-on-1 (site-admin, admin-one) - biweekly
WITH new_event AS (
  INSERT INTO public.agenda_events (
    source_type, source_id, owner_user_id, title, description, start_date, start_time, end_date, end_time,
    is_all_day, recurring, recurring_frequency, recurring_end_date, color, created_by, updated_by
  )
  SELECT
    'manual', NULL, p.user_id, '1-on-1', 'Recurring event gestart 4 weken geleden',
    (date_trunc('week', CURRENT_DATE) - interval '4 weeks')::date + 2, '14:00'::time,
    (date_trunc('week', CURRENT_DATE) - interval '4 weeks')::date + 2, '15:00'::time,
    false, true, 'biweekly'::public.lesson_frequency, (CURRENT_DATE + interval '2 months')::date, '#d946ef', p.user_id, p.user_id
  FROM public.profiles p WHERE p.email = 'site-admin@test.nl'
  RETURNING id
)
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT e.id, p.user_id FROM new_event e
CROSS JOIN public.profiles p WHERE p.email IN ('site-admin@test.nl', 'admin-one@test.nl');

-- -----------------------------------------------------------------------------
-- PROJECT DOMAINS, LABELS, PROJECTS
-- -----------------------------------------------------------------------------
-- UUID structure:
--   70000000 = project_domain
--   71000000 = project_label
--   72000000 = project

INSERT INTO public.project_domains (id, name, created_by) VALUES
  ('70000000-0001-0000-0000-000000000000', 'Muziek', '10000000-0001-0000-0000-000000000000'),
  ('70000000-0002-0000-0000-000000000000', 'Dans', '10000000-0001-0000-0000-000000000000'),
  ('70000000-0003-0000-0000-000000000000', 'Theater', '10000000-0001-0000-0000-000000000000');

INSERT INTO public.project_labels (id, domain_id, name, created_by) VALUES
  ('71000000-0001-0000-0000-000000000000', '70000000-0001-0000-0000-000000000000', 'Gitaarles', '10000000-0001-0000-0000-000000000000'),
  ('71000000-0002-0000-0000-000000000000', '70000000-0001-0000-0000-000000000000', 'Pianoles', '10000000-0001-0000-0000-000000000000'),
  ('71000000-0003-0000-0000-000000000000', '70000000-0002-0000-0000-000000000000', 'Ballet', '10000000-0001-0000-0000-000000000000'),
  ('71000000-0004-0000-0000-000000000000', '70000000-0002-0000-0000-000000000000', 'Streetdance', '10000000-0001-0000-0000-000000000000'),
  ('71000000-0005-0000-0000-000000000000', '70000000-0003-0000-0000-000000000000', 'Impro', '10000000-0001-0000-0000-000000000000'),
  ('71000000-0006-0000-0000-000000000000', '70000000-0003-0000-0000-000000000000', 'Musical', '10000000-0001-0000-0000-000000000000');

INSERT INTO public.projects (id, label_id, name, owner_user_id, cost_center, created_by) VALUES
  ('72000000-0001-0000-0000-000000000000', '71000000-0001-0000-0000-000000000000', 'Gitaarproject Voorjaar', '20000000-0001-0000-0000-000000000000', 'KC-101', '10000000-0001-0000-0000-000000000000'),
  ('72000000-0002-0000-0000-000000000000', '71000000-0003-0000-0000-000000000000', 'Ballet Beginners', '40000000-0001-0000-0000-000000000000', 'KC-202', '10000000-0001-0000-0000-000000000000'),
  ('72000000-0003-0000-0000-000000000000', '71000000-0005-0000-0000-000000000000', 'Impro Workshop', '30000000-0001-0000-0000-000000000000', NULL, '10000000-0001-0000-0000-000000000000'),
  ('72000000-0004-0000-0000-000000000000', '71000000-0002-0000-0000-000000000000', 'Piano Masterclass', '40000000-0002-0000-0000-000000000000', 'KC-303', '10000000-0001-0000-0000-000000000000');

-- -----------------------------------------------------------------------------
-- PROJECT APPOINTMENTS (agenda_events with source_type = 'project')
-- Each project has at least one or more scheduled appointments.
-- -----------------------------------------------------------------------------
WITH week_start AS (SELECT date_trunc('week', CURRENT_DATE)::date AS ws),
project_events AS (
  INSERT INTO public.agenda_events (
    source_type, source_id, owner_user_id, title, description,
    start_date, start_time, end_date, end_time,
    is_all_day, recurring, recurring_frequency, recurring_end_date,
    color, created_by, updated_by
  )
  SELECT
    'project'::public.agenda_event_source_type,
    p.id,
    p.owner_user_id,
    (CASE n.n WHEN 1 THEN 'Voorbereiding' WHEN 2 THEN 'Les' WHEN 3 THEN 'Nabespreking' END),
    NULL,
    (SELECT ws FROM week_start) + 5 + ((n.n - 1) * 7),  -- Saturday (no lesson_agreements in seed), then +7 per occurrence
    (CASE (n.n % 3) WHEN 0 THEN '10:00' WHEN 1 THEN '14:00' ELSE '16:00' END)::time,
    (SELECT ws FROM week_start) + 5 + ((n.n - 1) * 7),
    (CASE (n.n % 3) WHEN 0 THEN '12:00' WHEN 1 THEN '16:00' ELSE '18:00' END)::time,
    false,
    false,
    NULL,
    NULL,
    '#6366F1',
    p.owner_user_id,
    p.owner_user_id
  FROM public.projects p
  CROSS JOIN (VALUES (1), (2), (3)) AS n(n)
  RETURNING id, owner_user_id
)
INSERT INTO public.agenda_participants (event_id, user_id)
SELECT id, owner_user_id FROM project_events;

-- -----------------------------------------------------------------------------
-- LESSON GROUP (Bandcoaching)
-- -----------------------------------------------------------------------------
-- One group for Eve's existing Monday 14:00 Bandcoaching slot.
-- Link the 8 agreements before inserting members. The member trigger inserts
-- a new agreement when none exists yet for that group and student.
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_group_id uuid := '73000000-0001-0000-0000-000000000000';
  v_eve uuid := '40000000-0005-0000-0000-000000000000';
  v_site_admin uuid := '10000000-0001-0000-0000-000000000000';
  v_lt uuid;
  v_linked integer;
BEGIN
  SELECT id INTO v_lt FROM public.lesson_types WHERE name = 'Bandcoaching';
  IF v_lt IS NULL THEN
    RAISE EXCEPTION 'Bandcoaching lesson type missing from bootstrap seed';
  END IF;

  INSERT INTO public.lesson_groups (
    id, name, lesson_type_id, teacher_user_id,
    duration_minutes, frequency, price_per_lesson,
    day_of_week, start_time, start_date, is_active, created_by
  ) VALUES (
    v_group_id, 'Bandcoaching maandag', v_lt, v_eve,
    60, 'biweekly'::public.lesson_frequency, 60,
    1, '14:00'::time, CURRENT_DATE - 45, true, v_site_admin
  );

  UPDATE public.lesson_agreements
  SET lesson_group_id = v_group_id
  WHERE teacher_user_id = v_eve AND lesson_type_id = v_lt;

  GET DIAGNOSTICS v_linked = ROW_COUNT;
  IF v_linked <> 8 THEN
    RAISE EXCEPTION 'expected 8 Bandcoaching agreements, linked %', v_linked;
  END IF;

  INSERT INTO public.lesson_group_members (lesson_group_id, student_user_id, joined_date)
  SELECT v_group_id, la.student_user_id, la.start_date
  FROM public.lesson_agreements la
  WHERE la.lesson_group_id = v_group_id;

  GET DIAGNOSTICS v_linked = ROW_COUNT;
  IF v_linked <> 8 THEN
    RAISE EXCEPTION 'expected 8 lesson group members, inserted %', v_linked;
  END IF;

  -- Point the earlier consolidated Bandcoaching calendar series at this group.
  UPDATE public.agenda_events
  SET source_type = 'lesson_group', source_id = v_group_id
  WHERE owner_user_id = v_eve
    AND source_type = 'manual'
    AND title = 'Bandcoaching'
    AND recurring = true
    AND start_time = '14:00'::time;
END $$;

-- -----------------------------------------------------------------------------
-- SIGNUP REQUESTS
-- -----------------------------------------------------------------------------
-- Every signup_request_status appears at least once. Trial-linked rows (0002,
-- 0011–0015) own the corresponding trial_lessons rows. 0014–0015 are trial-only
-- students (061–062, no lesson_agreement). rejected (0004) uses a non-profile
-- email (reject before user create). RLS email-match tests seed their own rows.
-- -----------------------------------------------------------------------------
INSERT INTO public.lesson_signup_requests (
  id, lesson_type_id, first_name, last_name, email, phone_number,
  date_of_birth, parent_name, parent_email, parent_phone_number,
  notes, status, confirmation_token_hash, confirmation_expires_at,
  student_decision_at, processed_by, processed_at, created_at, created_by
)
SELECT
  v.id,
  lt.id,
  v.first_name,
  v.last_name,
  v.email,
  v.phone_number,
  v.date_of_birth,
  v.parent_name,
  v.parent_email,
  v.parent_phone_number,
  v.notes,
  v.status::public.signup_request_status,
  v.confirmation_token_hash,
  v.confirmation_expires_at,
  v.student_decision_at,
  v.processed_by,
  v.processed_at,
  v.created_at,
  '10000000-0001-0000-0000-000000000000'
FROM (VALUES
  -- pending (In afwachting)
  (
    '74000000-0001-0000-0000-000000000000'::uuid,
    'Gitaarles',
    'Lucas',
    'van der Berg',
    'student-001@test.nl',
    '0656789012',
    '2016-03-12'::date,
    'Karin van der Berg',
    'karin.vandenberg@example.nl',
    '0612340001',
    'Wil graag op maandag.',
    'pending',
    NULL::text,
    NULL::timestamptz,
    NULL::timestamptz,
    NULL::uuid,
    NULL::timestamptz,
    now() - interval '2 hours'
  ),
  -- trial_scheduled (linked to trial 75000000-0001)
  (
    '74000000-0002-0000-0000-000000000000'::uuid,
    'Bandcoaching',
    'Lucas',
    'van der Berg',
    'student-001@test.nl',
    '0656789012',
    '2016-03-12'::date,
    'Karin van der Berg',
    'karin.vandenberg@example.nl',
    '0612340001',
    'Proefles Bandcoaching.',
    'trial_scheduled',
    NULL::text,
    NULL::timestamptz,
    NULL::timestamptz,
    NULL::uuid,
    NULL::timestamptz,
    now() - interval '5 days'
  ),
  -- agreement_created (no active trial)
  (
    '74000000-0003-0000-0000-000000000000'::uuid,
    'Zangles',
    'Milan',
    'Mulder',
    'student-008@test.nl',
    '0656789017',
    '1998-09-03'::date,
    NULL,
    NULL,
    NULL,
    'Akkoord, overeenkomst volgt.',
    'agreement_created',
    NULL::text,
    NULL::timestamptz,
    NULL::timestamptz,
    '10000000-0001-0000-0000-000000000000'::uuid,
    now() - interval '3 days',
    now() - interval '8 days'
  ),
  -- rejected (no profile for this email)
  (
    '74000000-0004-0000-0000-000000000000'::uuid,
    'Drumles',
    'Eva',
    'Smit',
    'eva.smit@example.nl',
    '0687650005',
    '1998-02-20'::date,
    NULL,
    NULL,
    NULL,
    'Geen plek op het gewenste tijdstip.',
    'rejected',
    NULL::text,
    NULL::timestamptz,
    NULL::timestamptz,
    '20000000-0001-0000-0000-000000000000'::uuid,
    now() - interval '10 days',
    now() - interval '12 days'
  ),
  -- awaiting_confirmation
  (
    '74000000-0005-0000-0000-000000000000'::uuid,
    'Basles',
    'Bram',
    'van Dijk',
    'student-010@test.nl',
    '0656789019',
    '2013-04-18'::date,
    'Sandra van Dijk',
    'sandra.vandijk@example.nl',
    '0612340010',
    'Bevestigingsmail nog open.',
    'awaiting_confirmation',
    'seed_awaiting_confirmation_token_0005',
    now() + interval '2 days',
    NULL::timestamptz,
    NULL::uuid,
    NULL::timestamptz,
    now() - interval '45 minutes'
  ),
  -- pending fill
  (
    '74000000-0006-0000-0000-000000000000'::uuid,
    'Keyboardles',
    'Noah',
    'de Jong',
    'student-002@test.nl',
    NULL,
    '2014-07-22'::date,
    'Petra de Jong',
    'petra.dejong@example.nl',
    '0612340002',
    'Liever ''s ochtends.',
    'pending',
    NULL::text,
    NULL::timestamptz,
    NULL::timestamptz,
    NULL::uuid,
    NULL::timestamptz,
    now() - interval '1 day' - interval '3 hours'
  ),
  (
    '74000000-0007-0000-0000-000000000000'::uuid,
    'Saxofoonles',
    'Sem',
    'Bakker',
    'student-003@test.nl',
    '0656789013',
    '2012-11-05'::date,
    'Mark Bakker',
    'mark.bakker@example.nl',
    '0612340003',
    NULL,
    'pending',
    NULL::text,
    NULL::timestamptz,
    NULL::timestamptz,
    NULL::uuid,
    NULL::timestamptz,
    now() - interval '2 days' - interval '6 hours'
  ),
  (
    '74000000-0008-0000-0000-000000000000'::uuid,
    'DJ / Beats',
    'Daan',
    'Visser',
    'student-004@test.nl',
    NULL,
    '2009-05-18'::date,
    'Ingrid Visser',
    'ingrid.visser@example.nl',
    '0612340004',
    'Heeft al wat Ableton-ervaring.',
    'pending',
    NULL::text,
    NULL::timestamptz,
    NULL::timestamptz,
    NULL::uuid,
    NULL::timestamptz,
    now() - interval '4 days' - interval '1 hour'
  ),
  -- agreement_requested (no trial row — decision after trial path cleared)
  (
    '74000000-0009-0000-0000-000000000000'::uuid,
    'Gitaarles',
    'Finn',
    'Smit',
    'student-005@test.nl',
    '0656789014',
    '2007-02-09'::date,
    NULL,
    NULL,
    NULL,
    'Wil doorgaan na proefles.',
    'agreement_requested',
    NULL::text,
    NULL::timestamptz,
    now() - interval '1 day',
    NULL::uuid,
    NULL::timestamptz,
    now() - interval '6 days' - interval '9 hours'
  ),
  -- agreement_declined
  (
    '74000000-0010-0000-0000-000000000000'::uuid,
    'Zangles',
    'Liam',
    'Meijer',
    'student-006@test.nl',
    '0656789015',
    '2006-08-30'::date,
    NULL,
    NULL,
    NULL,
    'Stopt na proefles.',
    'agreement_declined',
    NULL::text,
    NULL::timestamptz,
    now() - interval '2 days',
    NULL::uuid,
    NULL::timestamptz,
    now() - interval '9 days' - interval '14 hours'
  ),
  -- trial_given (linked to trial 75000000-0002)
  (
    '74000000-0011-0000-0000-000000000000'::uuid,
    'Basles',
    'Gijs',
    'van der Ven',
    'student-021@test.nl',
    '0656789030',
    '2011-04-03'::date,
    NULL,
    NULL,
    NULL,
    'Proefles gegeven.',
    'trial_given',
    NULL::text,
    NULL::timestamptz,
    NULL::timestamptz,
    NULL::uuid,
    NULL::timestamptz,
    now() - interval '20 days'
  ),
  -- pending again after cancelled trial (linked to cancelled trial 75000000-0003)
  (
    '74000000-0012-0000-0000-000000000000'::uuid,
    'Saxofoonles',
    'Emma',
    'van der Weide',
    'student-033@test.nl',
    '0656789042',
    '2009-02-14'::date,
    NULL,
    NULL,
    NULL,
    'Proefles geannuleerd; weer in afwachting.',
    'pending',
    NULL::text,
    NULL::timestamptz,
    NULL::timestamptz,
    NULL::uuid,
    NULL::timestamptz,
    now() - interval '8 days'
  ),
  -- agreement_created via trial path (linked to trial 75000000-0004)
  (
    '74000000-0013-0000-0000-000000000000'::uuid,
    'DJ / Beats',
    'Ivy',
    'van der Zwartewijk',
    'student-045@test.nl',
    '0656789054',
    '2010-06-19'::date,
    NULL,
    NULL,
    NULL,
    'Overeenkomst na proefles.',
    'agreement_created',
    NULL::text,
    NULL::timestamptz,
    NULL::timestamptz,
    '10000000-0001-0000-0000-000000000000'::uuid,
    now() - interval '25 days',
    now() - interval '35 days'
  ),
  -- trial_scheduled trial-only student-061 (linked to trial 75000000-0005)
  (
    '74000000-0014-0000-0000-000000000000'::uuid,
    'Gitaarles',
    'Otto',
    'Peters',
    'student-061@test.nl',
    '0656789070',
    '2012-05-16'::date,
    'Marieke Peters',
    'marieke.peters@example.nl',
    '0612340061',
    'Proefles Gitaar — alleen proefles, geen overeenkomst.',
    'trial_scheduled',
    NULL::text,
    NULL::timestamptz,
    NULL::timestamptz,
    NULL::uuid,
    NULL::timestamptz,
    now() - interval '3 days'
  ),
  -- trial_given trial-only student-062 (linked to trial 75000000-0006)
  (
    '74000000-0015-0000-0000-000000000000'::uuid,
    'Bandcoaching',
    'Pip',
    'Vos',
    'student-062@test.nl',
    '0656789071',
    '2009-09-08'::date,
    'Helen Vos',
    'helen.vos@example.nl',
    '0612340062',
    'Proefles Bandcoaching gegeven — alleen proefles, geen overeenkomst.',
    'trial_given',
    NULL::text,
    NULL::timestamptz,
    NULL::timestamptz,
    NULL::uuid,
    NULL::timestamptz,
    now() - interval '12 days'
  )
) AS v(
  id, lesson_type_name, first_name, last_name, email, phone_number,
  date_of_birth, parent_name, parent_email, parent_phone_number,
  notes, status, confirmation_token_hash, confirmation_expires_at,
  student_decision_at, processed_by, processed_at, created_at
)
JOIN public.lesson_types lt ON lt.name = v.lesson_type_name;

-- -----------------------------------------------------------------------------
-- TRIAL LESSONS
-- -----------------------------------------------------------------------------
-- Every trial row has a signup_request_id. Active trials use cancelled_at NULL;
-- given/cancelled use given_at / cancelled_at. /my-trial reads 0001 (student-001)
-- and trial-only 0005/0006 (student-061/062).
--
-- Dates use ISO week Monday (date_trunc('week')) so each slot lands on a
-- teacher_availability day that has a room (not an "extra" NULL-room block):
--   Eve Mon Studio, Bob Tue Oefenruimte, Charlie Mon Opnameruimte,
--   Diana Tue Productieruimte, Alice Mon Drumlokaal.
-- -----------------------------------------------------------------------------
INSERT INTO public.trial_lessons (
  id, signup_request_id, student_user_id, teacher_user_id, lesson_type_id,
  scheduled_date, scheduled_start_time, duration_minutes, given_at, cancelled_at,
  notes, created_by
)
SELECT
  v.id,
  v.signup_request_id,
  v.student_user_id,
  v.teacher_user_id,
  lt.id,
  v.scheduled_date,
  v.scheduled_start_time,
  v.duration_minutes,
  v.given_at,
  v.cancelled_at,
  v.notes,
  '10000000-0001-0000-0000-000000000000'
FROM (VALUES
  -- Eve Mon Studio 09:00–17:00 — next Monday
  (
    '75000000-0001-0000-0000-000000000000'::uuid,
    '74000000-0002-0000-0000-000000000000'::uuid,
    '50000000-0001-0000-0000-000000000000'::uuid,
    '40000000-0005-0000-0000-000000000000'::uuid,
    'Bandcoaching',
    (date_trunc('week', CURRENT_DATE)::date + 7),
    '16:00'::time,
    60,
    NULL::timestamptz,
    NULL::timestamptz,
    'Proefles na aanmelding.'
  ),
  -- Bob Tue Oefenruimte 09:00–18:00 — Tuesday two weeks ago
  (
    '75000000-0002-0000-0000-000000000000'::uuid,
    '74000000-0011-0000-0000-000000000000'::uuid,
    '50000000-0021-0000-0000-000000000000'::uuid,
    '40000000-0002-0000-0000-000000000000'::uuid,
    'Basles',
    (date_trunc('week', CURRENT_DATE)::date - 13),
    '11:00'::time,
    30,
    now() - interval '14 days',
    NULL::timestamptz,
    NULL
  ),
  -- Charlie Mon Opnameruimte 12:00–19:00 — last Monday
  (
    '75000000-0003-0000-0000-000000000000'::uuid,
    '74000000-0012-0000-0000-000000000000'::uuid,
    '50000000-0033-0000-0000-000000000000'::uuid,
    '40000000-0003-0000-0000-000000000000'::uuid,
    'Saxofoonles',
    (date_trunc('week', CURRENT_DATE)::date - 7),
    '15:00'::time,
    30,
    NULL::timestamptz,
    now() - interval '2 days',
    'Leerling afgemeld.'
  ),
  -- Diana Tue Productieruimte 10:00–20:00 — Tuesday four weeks ago
  (
    '75000000-0004-0000-0000-000000000000'::uuid,
    '74000000-0013-0000-0000-000000000000'::uuid,
    '50000000-0045-0000-0000-000000000000'::uuid,
    '40000000-0004-0000-0000-000000000000'::uuid,
    'DJ / Beats',
    (date_trunc('week', CURRENT_DATE)::date - 27),
    '18:00'::time,
    45,
    now() - interval '28 days',
    NULL::timestamptz,
    NULL
  ),
  -- Trial-only: Otto Peters ↔ Alice Mon Drumlokaal 08:00–18:00 — next Monday
  (
    '75000000-0005-0000-0000-000000000000'::uuid,
    '74000000-0014-0000-0000-000000000000'::uuid,
    '50000000-0061-0000-0000-000000000000'::uuid,
    '40000000-0001-0000-0000-000000000000'::uuid,
    'Gitaarles',
    (date_trunc('week', CURRENT_DATE)::date + 7),
    '10:00'::time,
    30,
    NULL::timestamptz,
    NULL::timestamptz,
    'Trial-only student; no lesson_agreement.'
  ),
  -- Trial-only: Pip Vos ↔ Eve Mon Studio 09:00–17:00 — last Monday (given; decide on /my-trial)
  (
    '75000000-0006-0000-0000-000000000000'::uuid,
    '74000000-0015-0000-0000-000000000000'::uuid,
    '50000000-0062-0000-0000-000000000000'::uuid,
    '40000000-0005-0000-0000-000000000000'::uuid,
    'Bandcoaching',
    (date_trunc('week', CURRENT_DATE)::date - 7),
    '16:00'::time,
    60,
    now() - interval '5 days',
    NULL::timestamptz,
    'Trial-only student; no lesson_agreement.'
  )
) AS v(
  id, signup_request_id, student_user_id, teacher_user_id, lesson_type_name,
  scheduled_date, scheduled_start_time, duration_minutes, given_at, cancelled_at, notes
)
JOIN public.lesson_types lt ON lt.name = v.lesson_type_name;

-- -----------------------------------------------------------------------------
-- TRIAL LESSON AGENDA EVENTS
-- -----------------------------------------------------------------------------
-- Mirrors schedule-trial-lesson: agenda_events (source_type=trial_lesson) +
-- teacher/student participants + trial_lessons.agenda_event_id.
-- Skip cancelled trial 0003 (cancel removes the calendar row).
-- -----------------------------------------------------------------------------
INSERT INTO public.agenda_events (
  id, source_type, source_id, owner_user_id, title, description,
  start_date, start_time, end_date, end_time,
  is_all_day, recurring, color, created_by, updated_by
)
SELECT
  v.event_id,
  'trial_lesson'::public.agenda_event_source_type,
  v.trial_id,
  tl.teacher_user_id,
  v.title,
  v.description,
  tl.scheduled_date,
  tl.scheduled_start_time,
  tl.scheduled_date,
  (tl.scheduled_start_time + make_interval(mins => tl.duration_minutes))::time,
  false,
  false,
  lt.color,
  '10000000-0001-0000-0000-000000000000',
  '10000000-0001-0000-0000-000000000000'
FROM (VALUES
  -- Eve ↔ Lucas (active, next Monday 16:00)
  (
    '78000000-0001-0000-0000-000000000000'::uuid,
    '75000000-0001-0000-0000-000000000000'::uuid,
    'Proefles Lucas van der Berg',
    'Proefles voor Lucas van der Berg'
  ),
  -- Bob ↔ Gijs (given)
  (
    '78000000-0002-0000-0000-000000000000'::uuid,
    '75000000-0002-0000-0000-000000000000'::uuid,
    'Proefles Gijs van der Ven',
    'Proefles voor Gijs van der Ven'
  ),
  -- Diana ↔ Ivy (given)
  (
    '78000000-0004-0000-0000-000000000000'::uuid,
    '75000000-0004-0000-0000-000000000000'::uuid,
    'Proefles Ivy van der Zwartewijk',
    'Proefles voor Ivy van der Zwartewijk'
  ),
  -- Alice ↔ Otto (active, next Monday 10:00)
  (
    '78000000-0005-0000-0000-000000000000'::uuid,
    '75000000-0005-0000-0000-000000000000'::uuid,
    'Proefles Otto Peters',
    'Proefles voor Otto Peters'
  ),
  -- Eve ↔ Pip (given, last Monday 16:00)
  (
    '78000000-0006-0000-0000-000000000000'::uuid,
    '75000000-0006-0000-0000-000000000000'::uuid,
    'Proefles Pip Vos',
    'Proefles voor Pip Vos'
  )
) AS v(event_id, trial_id, title, description)
JOIN public.trial_lessons tl ON tl.id = v.trial_id
JOIN public.lesson_types lt ON lt.id = tl.lesson_type_id;

INSERT INTO public.agenda_participants (event_id, user_id)
SELECT *
FROM (VALUES
  ('78000000-0001-0000-0000-000000000000'::uuid, '40000000-0005-0000-0000-000000000000'::uuid),
  ('78000000-0001-0000-0000-000000000000'::uuid, '50000000-0001-0000-0000-000000000000'::uuid),
  ('78000000-0002-0000-0000-000000000000'::uuid, '40000000-0002-0000-0000-000000000000'::uuid),
  ('78000000-0002-0000-0000-000000000000'::uuid, '50000000-0021-0000-0000-000000000000'::uuid),
  ('78000000-0004-0000-0000-000000000000'::uuid, '40000000-0004-0000-0000-000000000000'::uuid),
  ('78000000-0004-0000-0000-000000000000'::uuid, '50000000-0045-0000-0000-000000000000'::uuid),
  ('78000000-0005-0000-0000-000000000000'::uuid, '40000000-0001-0000-0000-000000000000'::uuid),
  ('78000000-0005-0000-0000-000000000000'::uuid, '50000000-0061-0000-0000-000000000000'::uuid),
  ('78000000-0006-0000-0000-000000000000'::uuid, '40000000-0005-0000-0000-000000000000'::uuid),
  ('78000000-0006-0000-0000-000000000000'::uuid, '50000000-0062-0000-0000-000000000000'::uuid)
) AS v(event_id, user_id);

UPDATE public.trial_lessons AS tl
SET agenda_event_id = v.event_id
FROM (VALUES
  ('75000000-0001-0000-0000-000000000000'::uuid, '78000000-0001-0000-0000-000000000000'::uuid),
  ('75000000-0002-0000-0000-000000000000'::uuid, '78000000-0002-0000-0000-000000000000'::uuid),
  ('75000000-0004-0000-0000-000000000000'::uuid, '78000000-0004-0000-0000-000000000000'::uuid),
  ('75000000-0005-0000-0000-000000000000'::uuid, '78000000-0005-0000-0000-000000000000'::uuid),
  ('75000000-0006-0000-0000-000000000000'::uuid, '78000000-0006-0000-0000-000000000000'::uuid)
) AS v(trial_id, event_id)
WHERE tl.id = v.trial_id;

-- -----------------------------------------------------------------------------
-- DEV LOGIN TEACHER FUNNEL FIXTURES
-- -----------------------------------------------------------------------------
-- Teachers 01–09 (Alice–Iris) get 10 signup requests linked via trial_lessons.
-- Jack is omitted: no lesson types / no students in seed (RLS fixtures rely on that).
--   slots 1–5: pending + cancelled trial (no active proefles / no agenda)
--   slots 6–8: trial_scheduled + active trial
--   slots 9–10: trial_given + given trial
-- Scheduled on each teacher's free/extra availability day (no lesson_agreements),
-- with non-overlapping start times within that day. Avoids showcase trials on
-- teaching days (e.g. Alice Mon / Eve Mon).
-- Cancelled slots use students 040–059. Active/given slots reuse students the
-- teacher already teaches (keeps TEACHER_LINKED_STUDENTS + STUDENT_001/012
-- agenda participation counts stable).
-- UUIDs: 7410… signup, 7510… trial, 7810… agenda (teacher × slot).
-- -----------------------------------------------------------------------------
CREATE TEMP TABLE dev_teacher_funnel AS
WITH teacher_specs AS (
  -- free_dow + free_start = roomy availability without regular lessons
  -- link_student_base: first agreement student number for active/given slots 6–10
  -- (avoids STUDENT_001 / STUDENT_012 whose agenda participation counts are asserted)
  SELECT *
  FROM (VALUES
    (1, 'teacher-alice@test.nl', 'Gitaarles', 5, '09:00'::time, 30, 15),   -- Fri extra; 015–019
    (2, 'teacher-bob@test.nl', 'Basles', 6, '10:00'::time, 30, 27),         -- Sat extra; 027–031
    (3, 'teacher-charlie@test.nl', 'Saxofoonles', 3, '14:00'::time, 30, 39), -- Wed extra; 039–043
    (4, 'teacher-diana@test.nl', 'DJ / Beats', 6, '09:00'::time, 30, 48),    -- Sat extra; 048–052
    (5, 'teacher-eve@test.nl', 'Bandcoaching', 4, '14:00'::time, 60, 3),     -- Thu extra; 003–007
    (6, 'teacher-frank@test.nl', 'Gitaarles', 1, '14:00'::time, 30, 55),     -- Mon extra; 055–059
    (7, 'teacher-grace@test.nl', 'Drumles', 5, '10:00'::time, 30, 25),       -- Fri extra; 025–029
    (8, 'teacher-henry@test.nl', 'Zangles', 3, '15:00'::time, 30, 35),       -- Wed extra; 035–039
    (9, 'teacher-iris@test.nl', 'Basles', 2, '14:00'::time, 30, 48)          -- Tue extra; 048–052
  ) AS t(teacher_idx, teacher_email, lesson_type_name, free_dow, free_start, duration_minutes, link_student_base)
),
person_names AS (
  SELECT *
  FROM (VALUES
    (1, 'Thijs', 'de Groot'),
    (2, 'Emma', 'van Leeuwen'),
    (3, 'Lars', 'Bakker'),
    (4, 'Sofie', 'Jansen'),
    (5, 'Noah', 'Visser'),
    (6, 'Fleur', 'Smit'),
    (7, 'Daan', 'Meijer'),
    (8, 'Lotte', 'de Vries'),
    (9, 'Sem', 'Mulder'),
    (10, 'Isa', 'de Boer')
  ) AS n(slot_idx, first_name, last_name)
)
SELECT
  ts.teacher_idx,
  ts.teacher_email,
  ts.lesson_type_name,
  ts.free_dow,
  ts.free_start,
  ts.duration_minutes,
  pn.slot_idx,
  CASE
    WHEN pn.slot_idx <= 5 THEN 'pending'::public.signup_request_status
    WHEN pn.slot_idx <= 8 THEN 'trial_scheduled'::public.signup_request_status
    ELSE 'trial_given'::public.signup_request_status
  END AS signup_status,
  -- Same calendar day within a group; restart the clock per group so slots never overlap.
  CASE
    WHEN pn.slot_idx <= 5 THEN date_trunc('week', CURRENT_DATE)::date - 14 + (ts.free_dow - 1)
    WHEN pn.slot_idx <= 8 THEN date_trunc('week', CURRENT_DATE)::date + 7 + (ts.free_dow - 1)
    ELSE date_trunc('week', CURRENT_DATE)::date - 7 + (ts.free_dow - 1)
  END AS scheduled_date,
  (
    ts.free_start
    + make_interval(
      mins => ts.duration_minutes * (
        CASE
          WHEN pn.slot_idx <= 5 THEN pn.slot_idx - 1
          WHEN pn.slot_idx <= 8 THEN pn.slot_idx - 6
          ELSE pn.slot_idx - 9
        END
      )
    )
  )::time AS scheduled_start_time,
  format(
    '74100000-%s-0000-0000-%s',
    lpad(ts.teacher_idx::text, 4, '0'),
    lpad(pn.slot_idx::text, 12, '0')
  )::uuid AS signup_id,
  format(
    '75100000-%s-0000-0000-%s',
    lpad(ts.teacher_idx::text, 4, '0'),
    lpad(pn.slot_idx::text, 12, '0')
  )::uuid AS trial_id,
  format(
    '78100000-%s-0000-0000-%s',
    lpad(ts.teacher_idx::text, 4, '0'),
    lpad(pn.slot_idx::text, 12, '0')
  )::uuid AS agenda_event_id,
  format(
    '50000000-%s-0000-0000-000000000000',
    lpad((
      CASE
        WHEN pn.slot_idx <= 5 THEN 40 + ((ts.teacher_idx - 1) * 5 + (pn.slot_idx - 1)) % 20
        ELSE ts.link_student_base + (pn.slot_idx - 6)
      END
    )::text, 4, '0')
  )::uuid AS student_user_id,
  lower(format(
    '%s.%s.t%s@example.nl',
    pn.first_name,
    replace(pn.last_name, ' ', ''),
    lpad(ts.teacher_idx::text, 2, '0')
  )) AS email,
  pn.first_name,
  pn.last_name,
  -- Almost everyone has a phone (~91%); skip roughly 1 in 11.
  CASE
    WHEN (ts.teacher_idx + pn.slot_idx) % 11 = 0 THEN NULL
    ELSE '06' || lpad(((ts.teacher_idx * 17 + pn.slot_idx * 31) % 100000000)::text, 8, '0')
  END AS phone_number,
  (
    DATE '2010-01-01'
    + ((ts.teacher_idx * 37 + pn.slot_idx * 11) % 4000)
  ) AS date_of_birth,
  -- Some have parent/guardian (~slots 2/4/7, plus ~1 in 5 otherwise).
  CASE
    WHEN pn.slot_idx IN (2, 4, 7) OR (ts.teacher_idx + pn.slot_idx) % 5 = 0 THEN
      format(
        '%s %s',
        (ARRAY['Karin', 'Mark', 'Sandra', 'Peter', 'Linda', 'Johan'])[
          ((ts.teacher_idx + pn.slot_idx) % 6) + 1
        ],
        pn.last_name
      )
    ELSE NULL
  END AS parent_name,
  CASE
    WHEN pn.slot_idx IN (2, 4, 7) OR (ts.teacher_idx + pn.slot_idx) % 5 = 0 THEN
      lower(format(
        'ouder.%s.t%s.n%s@example.nl',
        replace(pn.last_name, ' ', ''),
        lpad(ts.teacher_idx::text, 2, '0'),
        lpad(pn.slot_idx::text, 2, '0')
      ))
    ELSE NULL
  END AS parent_email,
  CASE
    WHEN pn.slot_idx IN (2, 4, 7) OR (ts.teacher_idx + pn.slot_idx) % 5 = 0 THEN
      '06' || lpad(((ts.teacher_idx * 41 + pn.slot_idx * 13 + 7) % 100000000)::text, 8, '0')
    ELSE NULL
  END AS parent_phone_number,
  CASE pn.slot_idx
    WHEN 1 THEN format('Wil graag beginnen met %s, het liefst in de middag.', lower(ts.lesson_type_name))
    WHEN 2 THEN format('Heeft al een beetje ervaring; geïnteresseerd in %s.', lower(ts.lesson_type_name))
    WHEN 3 THEN format('Op zoek naar een rustige instap bij %s.', lower(ts.lesson_type_name))
    WHEN 4 THEN format('Ouder belt mee: kind wil graag %s proberen.', lower(ts.lesson_type_name))
    WHEN 5 THEN format('Eerdere proefles ging niet door; opnieuw aanmelden voor %s.', lower(ts.lesson_type_name))
    WHEN 6 THEN format('Proefles %s ingepland; graag rekening houden met beginnersniveau.', lower(ts.lesson_type_name))
    WHEN 7 THEN format('Komt voor een kennismaking %s na schooltijd.', lower(ts.lesson_type_name))
    WHEN 8 THEN format('Wil vooral kijken of %s bij hem/haar past.', lower(ts.lesson_type_name))
    WHEN 9 THEN format('Proefles %s is gegeven; wacht op keuze om door te gaan.', lower(ts.lesson_type_name))
    ELSE format('Proefles %s positief verlopen; vervolg volgt.', lower(ts.lesson_type_name))
  END AS signup_notes,
  CASE
    WHEN pn.slot_idx <= 5 THEN 'Proefles geannuleerd door leerling.'
    WHEN pn.slot_idx <= 8 THEN format('Ingeplande proefles %s.', lower(ts.lesson_type_name))
    ELSE format('Proefles %s afgerond.', lower(ts.lesson_type_name))
  END AS trial_notes
FROM teacher_specs ts
CROSS JOIN person_names pn;

INSERT INTO public.lesson_signup_requests (
  id, lesson_type_id, first_name, last_name, email, phone_number,
  date_of_birth, parent_name, parent_email, parent_phone_number,
  notes, status, created_at, created_by
)
SELECT
  g.signup_id,
  lt.id,
  g.first_name,
  g.last_name,
  g.email,
  g.phone_number,
  g.date_of_birth,
  g.parent_name,
  g.parent_email,
  g.parent_phone_number,
  g.signup_notes,
  g.signup_status,
  now() - make_interval(days => g.teacher_idx + g.slot_idx),
  '10000000-0001-0000-0000-000000000000'
FROM dev_teacher_funnel g
JOIN public.lesson_types lt ON lt.name = g.lesson_type_name;

INSERT INTO public.trial_lessons (
  id, signup_request_id, student_user_id, teacher_user_id, lesson_type_id,
  scheduled_date, scheduled_start_time, duration_minutes, given_at, cancelled_at,
  notes, created_by
)
SELECT
  g.trial_id,
  g.signup_id,
  g.student_user_id,
  p.user_id,
  lt.id,
  g.scheduled_date,
  g.scheduled_start_time,
  g.duration_minutes,
  CASE WHEN g.slot_idx >= 9 THEN now() - make_interval(days => g.slot_idx) ELSE NULL END,
  CASE WHEN g.slot_idx <= 5 THEN now() - make_interval(days => g.slot_idx + 3) ELSE NULL END,
  g.trial_notes,
  '10000000-0001-0000-0000-000000000000'
FROM dev_teacher_funnel g
JOIN public.lesson_types lt ON lt.name = g.lesson_type_name
JOIN public.profiles p ON p.email = g.teacher_email;

INSERT INTO public.agenda_events (
  id, source_type, source_id, owner_user_id, title, description,
  start_date, start_time, end_date, end_time,
  is_all_day, recurring, color, created_by, updated_by
)
SELECT
  g.agenda_event_id,
  'trial_lesson'::public.agenda_event_source_type,
  g.trial_id,
  p.user_id,
  format('Proefles %s %s', g.first_name, g.last_name),
  format('Proefles %s voor %s %s', lower(g.lesson_type_name), g.first_name, g.last_name),
  tl.scheduled_date,
  tl.scheduled_start_time,
  tl.scheduled_date,
  (tl.scheduled_start_time + make_interval(mins => tl.duration_minutes))::time,
  false,
  false,
  lt.color,
  '10000000-0001-0000-0000-000000000000',
  '10000000-0001-0000-0000-000000000000'
FROM dev_teacher_funnel g
JOIN public.trial_lessons tl ON tl.id = g.trial_id
JOIN public.lesson_types lt ON lt.id = tl.lesson_type_id
JOIN public.profiles p ON p.email = g.teacher_email
WHERE g.slot_idx >= 6;

INSERT INTO public.agenda_participants (event_id, user_id)
SELECT g.agenda_event_id, p.user_id
FROM dev_teacher_funnel g
JOIN public.profiles p ON p.email = g.teacher_email
WHERE g.slot_idx >= 6
UNION ALL
SELECT g.agenda_event_id, g.student_user_id
FROM dev_teacher_funnel g
WHERE g.slot_idx >= 6;

UPDATE public.trial_lessons AS tl
SET agenda_event_id = g.agenda_event_id
FROM (
  SELECT trial_id, agenda_event_id
  FROM dev_teacher_funnel
  WHERE slot_idx >= 6
) AS g
WHERE tl.id = g.trial_id;

DROP TABLE IF EXISTS dev_teacher_funnel;

-- -----------------------------------------------------------------------------
-- NO-LESSON PERIODS
-- Regio Midden 2026-2027 (rijksoverheid.nl schoolvakantie-overzicht).
-- -----------------------------------------------------------------------------
INSERT INTO public.no_lesson_periods (id, name, start_date, end_date, description, created_by)
VALUES
  (
    '76000000-0001-0000-0000-000000000000',
    'Herfstvakantie',
    '2026-10-17',
    '2026-10-25',
    'Regio Midden 2026-2027.',
    '10000000-0001-0000-0000-000000000000'
  ),
  (
    '76000000-0002-0000-0000-000000000000',
    'Kerstvakantie',
    '2026-12-19',
    '2027-01-03',
    'Regio Midden 2026-2027.',
    '10000000-0001-0000-0000-000000000000'
  ),
  (
    '76000000-0003-0000-0000-000000000000',
    'Voorjaarsvakantie',
    '2027-02-20',
    '2027-02-28',
    'Regio Midden 2026-2027.',
    '10000000-0001-0000-0000-000000000000'
  ),
  (
    '76000000-0004-0000-0000-000000000000',
    'Meivakantie',
    '2027-04-24',
    '2027-05-02',
    'Regio Midden 2026-2027.',
    '10000000-0001-0000-0000-000000000000'
  ),
  (
    '76000000-0005-0000-0000-000000000000',
    'Zomervakantie',
    '2027-07-17',
    '2027-08-29',
    'Regio Midden 2026-2027.',
    '10000000-0001-0000-0000-000000000000'
  );

-- -----------------------------------------------------------------------------
-- ANNOUNCEMENTS
-- -----------------------------------------------------------------------------
-- One published row shows on the dashboard. The inactive row is only in beheer.
-- -----------------------------------------------------------------------------
INSERT INTO public.announcements (id, title, body, audience, published_at, is_active, created_by)
VALUES
  (
    '77000000-0001-0000-0000-000000000000',
    'Extra repetitie bandcoaching',
    'Volgende week repeteren we extra op maandag. Neem je instrument mee.',
    ARRAY['teachers', 'students']::text[],
    now() - interval '2 days',
    true,
    '10000000-0001-0000-0000-000000000000'
  ),
  (
    '77000000-0002-0000-0000-000000000000',
    'Concept: zomervakantie',
    'Dit bericht is nog niet gepubliceerd.',
    ARRAY['students']::text[],
    NULL,
    false,
    '10000000-0001-0000-0000-000000000000'
  );

-- -----------------------------------------------------------------------------
-- PARENT CONTACT (sample under-18 students for UI / RLS)
-- -----------------------------------------------------------------------------
UPDATE public.students SET
  parent_name = 'Karin van der Berg',
  parent_email = 'karin.vandenberg@example.nl',
  parent_phone_number = '0612340001'
WHERE user_id = '50000000-0001-0000-0000-000000000000';

UPDATE public.students SET
  parent_name = 'Peter de Jong',
  parent_email = 'peter.dejong@example.nl',
  parent_phone_number = '0612340002'
WHERE user_id = '50000000-0002-0000-0000-000000000000';

UPDATE public.students SET
  parent_name = 'Sandra Bakker',
  parent_email = 'sandra.bakker@example.nl',
  parent_phone_number = '0612340003'
WHERE user_id = '50000000-0003-0000-0000-000000000000';

UPDATE public.students SET
  parent_name = 'Mark Vermeer',
  parent_email = 'mark.vermeer@example.nl',
  parent_phone_number = '0612340004'
WHERE user_id = '50000000-0004-0000-0000-000000000000';

UPDATE public.students SET
  parent_name = 'Linda Hofman',
  parent_email = 'linda.hofman@example.nl',
  parent_phone_number = '0612340009'
WHERE user_id = '50000000-0009-0000-0000-000000000000';

UPDATE public.students SET
  parent_name = 'Tom Janssen',
  parent_email = 'tom.janssen@example.nl',
  parent_phone_number = '0612340015'
WHERE user_id = '50000000-0015-0000-0000-000000000000';

UPDATE public.students SET
  parent_name = 'Marieke Peters',
  parent_email = 'marieke.peters@example.nl',
  parent_phone_number = '0612340061'
WHERE user_id = '50000000-0061-0000-0000-000000000000';

UPDATE public.students SET
  parent_name = 'Helen Vos',
  parent_email = 'helen.vos@example.nl',
  parent_phone_number = '0612340062'
WHERE user_id = '50000000-0062-0000-0000-000000000000';

-- =============================================================================
-- END SEED
-- =============================================================================
