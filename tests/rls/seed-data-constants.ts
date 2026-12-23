/**
 * Seed data constants for RLS tests.
 * These values reflect the exact counts from supabase/seeds/test.sql (and lesson-types.sql for lesson types).
 * Update this file when seed data changes, and all tests will automatically use the new values.
 */

import { EMAIL_TEMPLATE_BOOTSTRAP } from '../../src/lib/email/emailTemplateDefaults';

/**
 * app_settings rows from supabase/seeds/bootstrap.sql.
 * Keep in sync with src/lib/settings/appSettingsDefaults.ts.
 */
export const APP_SETTINGS = {
	/** Keys seeded in bootstrap.sql */
	KEY_COUNT: 7,
	SCHOOL_YEAR: {
		start_month: 9,
		end_month: 7,
		lesson_weeks: 40,
	},
	AGENDA: {
		start_hour: 8,
		end_hour: 21,
		slot_minutes: 30,
	},
	VAT: {
		age_threshold_years: 21,
		standard_rate_percent: 21,
	},
	BRANDING: {
		primary_hex: '#c4ab7c',
	},
	TRIAL_LESSONS: {
		horizon_days: 30,
		default_duration_minutes: 30,
	},
	AGREEMENTS: {
		default_start_offset_days: 1,
		default_payment_method: 'stripe' as const,
		min_commitment_months: 6,
		cancellation_notice_days: 30,
	},
	TIPS: {
		enabled: false,
		auto_interval_minutes: 10,
	},
} as const;

/**
 * email_templates rows from supabase/seeds/bootstrap.sql.
 * Bodies/subjects must match EMAIL_TEMPLATE_BOOTSTRAP in src/lib/email/emailTemplateDefaults.ts.
 */
export const EMAIL_TEMPLATES = {
	TOTAL: 6,
	/** Alphabetical order matching `.order('event_key')`. */
	EVENT_KEYS: [
		'agreement_created',
		'agreement_created_teacher',
		'signup_confirm',
		'signup_received',
		'trial_scheduled',
		'trial_scheduled_teacher',
	] as const,
	BY_KEY: EMAIL_TEMPLATE_BOOTSTRAP,
} as const;

/**
 * scheduled_classes from supabase/seeds/test.sql.
 * Band class: teacher Eve, members student-001..008 share one class.
 * Remaining agreements are 1-op-1 (one class each): 1 + (102 − 8) = 95.
 * Extra forming fixtures: Gitaar Duo, Band 8–11 / 12–14 / 15–18 / 18+, Klankenpaleis 0,5–1,5 / 2–4.
 */
export const SCHEDULED_CLASSES = {
	TOTAL: 102,
	BAND_ID: '73000000-0001-0000-0000-000000000000',
	DUO_ID: '73000000-0002-0000-0000-000000000000',
	KLANKENPALEIS_TODDLER_ID: '73000000-0006-0000-0000-000000000000',
	BAND_MEMBER_COUNT: 8,
	TEACHER_ALICE: 17,
	TEACHER_EVE: 5,
	TEACHER_ALICE_AGENDA: 12,
	TEACHER_EVE_AGENDA: 1,
	STUDENT_001: 1,
	STUDENT_009: 2,
} as const;

/**
 * no_lesson_periods rows from supabase/seeds/test.sql
 * (Rijksoverheid regio Midden 2026-2027).
 */
export const NO_LESSON_PERIODS = {
	HERFST_ID: '76000000-0001-0000-0000-000000000000',
	CHRISTMAS_ID: '76000000-0002-0000-0000-000000000000',
	VOORJAAR_ID: '76000000-0003-0000-0000-000000000000',
	MEI_ID: '76000000-0004-0000-0000-000000000000',
	ZOMER_ID: '76000000-0005-0000-0000-000000000000',
	/** Alphabetical order matching `.order('name')`. */
	NAMES: ['Herfstvakantie', 'Kerstvakantie', 'Meivakantie', 'Voorjaarsvakantie', 'Zomervakantie'] as const,
} as const;

/**
 * announcements rows from supabase/seeds/test.sql: one published + active, one inactive draft.
 */
export const ANNOUNCEMENTS = {
	TOTAL: 2,
	PUBLISHED_ID: '77000000-0001-0000-0000-000000000000',
	DRAFT_ID: '77000000-0002-0000-0000-000000000000',
} as const;

/**
 * Catalog counts from supabase/seeds/lesson-types.sql.
 * Standard grid: 30 and 60 min × weekly/biweekly = 4 options per lesson form.
 */
export const LESSON_TYPES = {
	/** All lesson types in lesson-types.sql (all seeded active). */
	TOTAL: 17,
	ACTIVE: 17,
} as const;

export const LESSON_FORMS = {
	/** All school-wide lesson forms in lesson-types.sql (all seeded active). */
	TOTAL: 23,
	ACTIVE: 23,
} as const;

export const LESSON_FORM_OPTIONS = {
	FULL_GRID_ROW_COUNT: 4,
	/** All option rows across lesson forms in lesson-types.sql (23 × 4). */
	TOTAL: 92,
} as const;

export const LESSON_TYPE_LESSON_FORMS = {
	/** Subject-to-form links in lesson-types.sql (all seeded active). */
	TOTAL: 39,
	ACTIVE: 39,
} as const;

/**
 * Lesson agreements counts
 */
export const LESSON_AGREEMENTS = {
	// Total number of lesson agreements in seed data
	// 8 (Band class) + 14 (Alice) + 12 (Bob) + 12 (Charlie) + 8 (Diana) + 12 (Frank) + 12 (Grace) + 12 (Henry) + 12 (Iris) = 102
	TOTAL: 102,
	/** Open-ended rows (`end_date` NULL) in seeds/test.sql (~⅔ of TOTAL). */
	OPEN_ENDED: 69,
	/** Finite end_date rows (~⅓ of TOTAL): ended, near-end, at commitment floor, or +8 months. */
	WITH_END_DATE: 33,
	/** Subset of WITH_END_DATE where `end_date = commitment_end` (exact minimum-term floor). */
	AT_COMMITMENT_END: 12,

	// Per teacher (from seeds/test.sql)
	TEACHER_ALICE: 14, // students 009-020 (Gitaar 6, Drums 6) + 063/064 mid-month pro-rata
	TEACHER_BOB: 12, // students 021-032 (Bas 6, Keyboard 6)
	TEACHER_CHARLIE: 12, // students 033-044 (Saxofoon 12)
	TEACHER_DIANA: 8, // students 045-052 (DJ/Beats)
	TEACHER_EVE: 8, // students 001-008 (shared Band class)
	TEACHER_FRANK: 12, // students 053-060, 009-012 (Gitaar 12)
	TEACHER_GRACE: 12, // students 013-014, 021-030 (Drums 12)
	TEACHER_HENRY: 12, // students 031-042 (Zang 12)
	TEACHER_IRIS: 12, // students 043-054 (Bas 12)

	// Per student (from seeds/test.sql)
	STUDENT_001: 1, // Band with Teacher Eve
	STUDENT_009: 2, // Gitaar with Teacher Alice, Gitaar with Teacher Frank
	STUDENT_010: 2, // Gitaar with Teacher Alice, Gitaar with Teacher Frank
	STUDENT_026: 2, // Bas with Teacher Bob, Drums with Teacher Grace
} as const;

/**
 * Students visible to a teacher via lesson_agreement OR active trial (seed).
 * Trial-only: student-061 → Alice, student-062 → Eve.
 */
export const TEACHER_LINKED_STUDENTS = {
	TEACHER_ALICE: LESSON_AGREEMENTS.TEACHER_ALICE + 1, // + student-061
	TEACHER_EVE: LESSON_AGREEMENTS.TEACHER_EVE + 1, // + student-062
} as const;

/**
 * Teacher availability counts
 */
export const TEACHER_AVAILABILITY = {
	// Total number of availability slots in seed data
	// Alice: 3, Bob: 3, Charlie: 3, Diana: 3, Eve: 2, Frank: 3, Grace: 3, Henry: 3, Iris: 3, Jack: 2 = 28
	TOTAL: 28,

	// Per teacher (from seeds/test.sql) - Extended availability slots
	TEACHER_ALICE: 3, // Mon 08:00-18:00, Wed 10:00-20:00, Fri 09:00-13:00
	TEACHER_BOB: 3, // Tue 09:00-18:00, Thu 08:00-18:00, Sat 10:00-14:00
	TEACHER_CHARLIE: 3, // Mon 12:00-19:00, Wed 14:00-18:00, Fri 08:00-14:00
	TEACHER_DIANA: 3, // Tue 10:00-20:00, Thu 09:00-14:00, Sat 09:00-12:00
	TEACHER_EVE: 2, // Mon 09:00-17:00, Thu 14:00-18:00
	TEACHER_FRANK: 3, // Mon 14:00-17:00, Wed 09:00-14:00, Fri 12:00-19:00
	TEACHER_GRACE: 3, // Mon 09:00-15:00, Thu 09:00-15:00, Fri 10:00-14:00
	TEACHER_HENRY: 3, // Tue 09:00-14:00, Wed 15:00-19:00, Fri 09:00-15:00
	TEACHER_IRIS: 3, // Tue 14:00-17:00, Wed 09:00-15:00, Thu 12:00-19:00
	TEACHER_JACK: 2, // Tue 10:00-14:00, Thu 10:00-14:00 (no students but has availability)

	/** Lesson-day slots in seeds/test.sql that reference a room. Extra slots stay unassigned. */
	WITH_ROOM: 17,
} as const;

/** Room ids from supabase/seeds/rooms.sql used by teacher availability. */
export const ROOMS = {
	DRUMLOKAAL: '707ee156-f622-450f-8c57-413177cc9cb4',
	STUDIO: '7fb2f1c0-3588-4722-bc4b-b0ccd259bd01',
} as const;

/** Room display names from supabase/seeds/rooms.sql. */
export const ROOM_NAMES = {
	DRUMLOKAAL: 'Drumlokaal',
	STUDIO: 'Studio',
} as const;

/** Seed trial lesson ids from supabase/seeds/test.sql. */
export const SEED_TRIAL_LESSONS = {
	STUDENT_001_EVE: '75000000-0001-0000-0000-000000000000',
} as const;

/**
 * lesson_signup_requests + trial_lessons from supabase/seeds/test.sql
 * (showcase rows + 9 teachers × 10 funnel slots).
 */
export const SIGNUP_REQUESTS = {
	TOTAL: 105,
	/** pending + trial_scheduled + trial_given + agreement_requested */
	OPEN: 100,
	/** Rows with a non-cancelled trial_lessons row (unique active signup index). */
	WITH_ACTIVE_TRIAL: 50,
} as const;

export const TRIAL_LESSONS = {
	TOTAL: 96,
	ACTIVE: 50,
	/** Active (non-cancelled) funnel/showcase trials per teacher email. */
	ACTIVE_BY_TEACHER: {
		ALICE: 6,
		BOB: 6,
		CHARLIE: 5,
		DIANA: 6,
		EVE: 7,
		FRANK: 5,
		GRACE: 5,
		HENRY: 5,
		IRIS: 5,
		JACK: 0,
	},
} as const;

/**
 * Teacher lesson types counts
 */
export const TEACHER_LESSON_TYPES = {
	// Total number of teacher-lesson type links in seed data
	TOTAL: 13, // 9 teachers: 4+2+1+1+1+1+1+1+1, teacher 10 has none

	// Per teacher (from seeds/test.sql)
	TEACHER_ALICE: 4, // Gitaar, Drums, Zang, Klankenpaleis
	TEACHER_BOB: 2, // Bas, Toetsen
	TEACHER_CHARLIE: 1, // Saxofoon
	TEACHER_DIANA: 1, // DJ
	TEACHER_EVE: 1, // Band
	TEACHER_FRANK: 1, // Gitaar
	TEACHER_GRACE: 1, // Drums
	TEACHER_HENRY: 1, // Zang
	TEACHER_IRIS: 1, // Bas
} as const;

/**
 * Teacher viewed by student counts
 */
export const TEACHER_VIEWED_BY_STUDENT = {
	// Per student (number of unique teachers they have agreements with)
	STUDENT_001: 1, // Only Teacher Eve (Band)
	STUDENT_009: 2, // Teacher Alice (Gitaar) and Teacher Diana (DJ/Beats)
} as const;

/**
 * Students counts
 */
export const STUDENTS = {
	// Total number of students in seed data
	TOTAL: 64, // 001-060 agreements + 061-062 trial-only + 063-064 mid-month pro-rata
	/** First email when sorted by display_name ASC (Adam van der Wal) */
	FIRST_EMAIL_BY_DISPLAY_NAME_ASC: 'student-017@test.nl',
} as const;

/**
 * student-019 Benjamin Hendriks — mid-year 21+ Stripe fixture (seeds/test.sql).
 * Turns 21 on 2027-02-14 → adult tariff from 2027-03-01 (Sep–Feb youth, Mar–Jul adult).
 */
export const MID_YEAR_AGE_TARIFF_STUDENT = {
	EMAIL: 'student-019@test.nl',
	USER_ID: '50000000-0019-0000-0000-000000000000',
	DATE_OF_BIRTH: '2006-02-14',
	ADULT_TARIFF_FROM: '2027-03-01',
} as const;

/**
 * Mid-month Stripe pro-rata fixtures (Alice Friday 11:00/11:30 Zangles, open-ended).
 * Pinned dates in seeds/test.sql (Fri 09:00 left free for dev_teacher_funnel).
 * 063: 2026-10-15 → catch_up (+ pro-rata start month) when mandate is later.
 * 064: 2027-01-15 → first_month pro-rata when mandate is on/before that month.
 */
export const MID_MONTH_PRORATA_STUDENTS = {
	PAST: {
		EMAIL: 'student-063@test.nl',
		USER_ID: '50000000-0063-0000-0000-000000000000',
		TEACHER_EMAIL: 'teacher-alice@test.nl',
		START_DATE: '2026-10-15',
	},
	FUTURE: {
		EMAIL: 'student-064@test.nl',
		USER_ID: '50000000-0064-0000-0000-000000000000',
		TEACHER_EMAIL: 'teacher-alice@test.nl',
		START_DATE: '2027-01-15',
	},
} as const;

/**
 * Teachers counts
 */
export const TEACHERS = {
	// Total number of teachers in seed data
	TOTAL: 10, // teachers 001-010 (Alice, Bob, Charlie, Diana, Eve, Frank, Grace, Henry, Iris, Jack)
	// All teachers are active by default (is_active DEFAULT true)
	ACTIVE: 10,
	INACTIVE: 0,
	/** Teachers with coc_issued_on set (Alice–Grace) */
	WITH_COC: 7,
	/** Teachers without VOG (Henry, Iris, Jack) */
	WITHOUT_COC: 3,
	/** first_name order for display_name ASC (first + last from seeds/test.sql) */
	SORTED_FIRST_NAMES_ASC: [
		'Alice',
		'Bob',
		'Charlotte',
		'Diana',
		'Eva',
		'Frank',
		'Grace',
		'Hendrik',
		'Iris',
		'Jacques',
	] as const,
} as const;

/**
 * Agenda events counts (from seeds/test.sql)
 */
export const AGENDA_EVENTS = {
	// manual + scheduled_class + project + trial_lesson appointments
	TOTAL: 199, // 45 manual + 92 scheduled_class + 12 project + 50 trial
	MANUAL_TOTAL: 45, // includes DevLogin agenda seeds for trial-only students 061–062
	SCHEDULED_CLASS_TOTAL: 92,
	PROJECT_TOTAL: 12,
	TRIAL_LESSON_TOTAL: 50, // 5 showcase + 45 active/given DevLogin teacher fixtures (cancelled have no agenda)

	// Participations per student (agenda_participants rows)
	STUDENT_001_PARTICIPATIONS: 4, // 3 manual + Eve trial (78000000-0001); Band seat ended
	STUDENT_012_PARTICIPATIONS: 3, // Wekelijks overleg (manual) + 2 Gitaar (scheduled_class)

	// Students 002/003 participate in 1 manual event (shared?) + scheduled_class
	NON_PARTICIPATING_MANUAL_FOR_STUDENT_002: 45,

	// Alice-owned rows: scheduled classes + manual + projects + Otto trial + 5 DevLogin funnel trials
	TEACHER_ALICE_OWNED: 24,
} as const;

/**
 * Pagination test constants (page size used in pagination tests)
 */
export const PAGINATION = {
	PAGE_SIZE: 10,
} as const;

/**
 * user_roles table (explicit app_role rows only; teachers/students have no row here)
 */
export const USER_ROLES = {
	/** site_admin (1) + admin (2) + staff (5) */
	EXPLICIT_ROW_COUNT: 8,
} as const;

/**
 * Users counts
 */
export const USERS = {
	// Total number of users in seed data
	TOTAL: 92, // 1 site_admin, 2 admins, 5 staff, 10 teachers, 64 students, 10 users without role
	// Per role (from seeds/test.sql)
	SITE_ADMIN: 1,
	ADMIN: 2,
	STAFF: 5,
	// Users without app_role (teachers, students, and regular users)
	// 10 teachers + 64 students + 10 users without role = 84
	WITHOUT_ROLE: 84,
	/** Profiles matching user-*.test.nl (no teacher/student row, no user_roles) */
	PLAIN_USERS: 10,
	/** First email when sorted by display_name ASC (Adam van der Wal) */
	FIRST_EMAIL_BY_DISPLAY_NAME_ASC: 'student-017@test.nl',
} as const;
