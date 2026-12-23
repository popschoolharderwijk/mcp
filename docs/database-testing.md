# Database Testing (RLS + Auth)

## How it works

Tests usually run against a **remote** Supabase project; you can also point env at the **local** Docker stack (`http://127.0.0.1:54421`).

- **mcp-test** (`supabase.json` → `targets.test`): used by **CI when `supabase/**` or non-code tests change**, and optionally locally via `bun run dev:test` / `bun test tests/rls` (credentials in `$SECRETS_PATH/.env.test.local` or env).
- **mcp-dev** (`supabase.json` → `targets.development`): shared remote; you can also test against mcp-dev or local if your env points there.

**In CI** (`pull-request-supabase.yml`):

- Runs only when `supabase/**` or `tests/**` changes, excluding `tests/code/**`
- The workflow targets **mcp-test** via `--remote=$SUPABASE_PROJECT_REF`
- `supabase db reset --remote=<ref> --yes` (`seeds/bootstrap.sql` + `seeds/lesson-types.sql` + `seeds/test.sql` are applied)
- Credentials from GitHub secrets (must belong to mcp-test) → `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PUBLISHABLE_DEFAULT_KEY`
- Baseline security checks run first (fail fast), then `tests/rls` / `tests/auth` / `tests/e2e` against mcp-test

---

## Seed Data for RLS Tests

On remote `db reset --remote=<ref>`, these seed files are applied (see `supabase/config.toml`):

| File                                                                    | Purpose                                                                                                            |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| [`supabase/seeds/bootstrap.sql`](../supabase/seeds/bootstrap.sql)       | Production-safe reference data: email templates, accounting singleton                                              |
| [`supabase/seeds/lesson-types.sql`](../supabase/seeds/lesson-types.sql) | Default lesson types, school-wide lesson forms, form options, and subject links (dev/test only; not on production) |
| [`supabase/seeds/test.sql`](../supabase/seeds/test.sql)                 | RLS test data: test users, roles, agreements, agenda, projects                                                     |

`seeds/test.sql` includes:

| Type                | Users                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------- |
| **site_admin**      | `site-admin@test.nl` (1)                                                                  |
| **admin**           | `admin-one@test.nl`, `admin-two@test.nl` (2)                                              |
| **staff**           | `staff-one@test.nl` through `staff-five@test.nl` (5)                                      |
| **teachers**        | `teacher-alice@test.nl` through `teacher-jack@test.nl` (10)                               |
| **students**        | `student-001@test.nl`–`060` (+ `061`–`062` trial-only, `063`–`064` mid-month Stripe) (64) |
| **users (no role)** | `user-001@test.nl` through `user-010@test.nl` (10)                                        |

`seeds/test.sql` also contains (lesson-types.sql supplies the catalog):

- **Lesson types / lesson forms / form options / subject links**: Reference data in `seeds/lesson-types.sql` (not in test.sql)
- **Students**: Link student users to student records
- **Teachers**: Link teacher users to teacher records
- **Scheduled classes + lesson agreements**: Classes hold teacher and slot; agreements enroll students on those classes
- **Project domains / labels / projects**: Reference data for the projects module

---

## Test Structure

### Test Fixtures (`tests/rls/fixtures.ts`)

All seed data is fetched once and cached in `fixtures.ts`:

```typescript
fixtures.allProfiles; // All profiles
fixtures.allStudents; // All student records
fixtures.allTeachers; // All teacher records
fixtures.allLessonTypes; // All lesson types
fixtures.allLessonAgreements; // All lesson agreements

fixtures.requireUserId(email); // user_id from email
fixtures.requireStudentId(email); // student.id from email
fixtures.requireTeacherId(email); // teacher.id from email
fixtures.requireLessonTypeId(name); // lesson_type.id from name
fixtures.requireAgreementId(student, teacher); // agreement.id from student+teacher
fixtures.allProjectDomains / allProjectLabels / allProjects; // project reference data
```

---

## What is tested

### RLS Tests (`tests/rls/`)

#### System (`system/`)

- ✅ RLS is enabled on all expected tables
- ✅ All expected policies exist
- ✅ No unexpected policies
- ✅ Security helper functions exist (`is_admin`, `is_privileged`, etc.; RLS helpers such as `is_teacher` / `is_student` live in schema `private`)
- ✅ Seed data ground truth (correct user counts per type)
- ✅ Triggers work correctly (immutability, updated_at, site_admin protection)
- ✅ Anonymous users have no access to data

#### Profiles (`profiles/`)

- ✅ SELECT: student sees own profile + own teachers' profiles; teacher sees own profile + own students' profiles; staff/admin/site_admin see everything
- ✅ UPDATE: own profile editable; staff/admin/site_admin can update everything
- ✅ INSERT/DELETE: blocked for all roles (trigger/cascade)
- ✅ Validation: phone number (10 digits)

#### User Roles (`user-roles/`)

- ✅ SELECT: admin/staff/site_admin see all roles; other users do not
- ✅ INSERT: admin (not site_admin), site_admin (everything)
- ✅ UPDATE: admin (not site_admin roles), site_admin (everything)
- ✅ DELETE: admin (not site_admin roles), site_admin (everything)

#### Students (`students/`)

- ✅ SELECT: students see own record; teachers see own students (via lesson_agreements); staff/admin/site_admin see everything
- ✅ INSERT: blocked for all roles (created automatically via triggers on lesson_agreements)
- ✅ UPDATE: admin/site_admin only
- ✅ DELETE: blocked for all roles, including site_admin (removed automatically via triggers when all lesson_agreements are gone)

#### Teachers (`teachers/`)

- ✅ SELECT: students see own teachers (via lesson_agreements); teachers see own record; staff/admin/site_admin see everything
- ✅ INSERT/UPDATE/DELETE: admin/site_admin only

#### Lesson Types (`lesson-types/`)

- ✅ SELECT: all signed-in users (public reference data)
- ✅ INSERT/UPDATE/DELETE: admin/site_admin only

#### Lesson Forms (`lesson-forms/`, `lesson-form-options/`, `lesson-type-lesson-forms/`)

- ✅ SELECT: all signed-in users; anonymous users see active catalog rows
- ✅ INSERT/UPDATE/DELETE: admin/site_admin only
- ✅ Public signup joinable classes filter by both `lesson_type_id` and `lesson_form_id`

#### Lesson Agreements (`lesson-agreements/`)

- ✅ SELECT: students see own agreements, teachers see own agreements, staff/admin/site_admin see everything
- ✅ INSERT/UPDATE/DELETE: staff/admin/site_admin only
- ✅ Students and teachers cannot change agreements

#### Project Domains / Labels / Projects (`projects/`)

- ✅ SELECT: all signed-in users see domains, labels, and projects
- ✅ INSERT/UPDATE/DELETE domains and labels: admin/site_admin only
- ✅ INSERT/UPDATE/DELETE projects: admin/site_admin only (not staff)
- ✅ Anonymous users have no access

#### Users without a role (`users/`)

- ✅ SELECT: own profile only; no access to students/teachers/agreements/roles
- ✅ INSERT/UPDATE/DELETE: update own profile only, nothing else

### Auth Tests (`tests/auth/`)

- ✅ Password policy enforcement (min. 32 chars, letters+digits+symbols)
- ✅ Passwords without symbols/digits/letters are rejected
- ✅ Valid passwords are accepted (user unconfirmed)
- ✅ OTP/Magic Link sign-in flow
- ✅ User deletion (CASCADE behaviour, site_admin protection)

---

## Running tests locally

Locally you can test against **mcp-test** or **mcp-dev**. Put the project credentials in `$SECRETS_PATH/.env.test.local` (Bun preload loads it when `NODE_ENV=test`):

- `SUPABASE_URL` — URL of the Supabase project
- `SUPABASE_SERVICE_ROLE_KEY` — service role key (to bypass RLS in fixtures)
- `SUPABASE_PUBLISHABLE_DEFAULT_KEY` — anon key (for the client)
- `VITE_DEV_LOGIN_PASSWORD` — password of seed users (e.g. `password`)
- `SUPABASE_DB_PASSWORD` — for `bun run db:reset test`

```bash
# All database tests (use path prefixes — bare `auth` also matches tests/code/auth/)
bun test tests/rls tests/auth

# RLS tests only
bun test tests/rls

# Auth tests only
bun test tests/auth

# Specific test category
bun test tests/rls/lesson-agreements
bun test tests/rls/teachers
```

---

## Environment Variables

For local testing: put credentials in `.env.test` or export them in your shell (same variables as in "Running tests locally"). For CI they come from GitHub secrets; see [secrets.md](./secrets.md).
