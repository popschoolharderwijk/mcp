# Architecture

## Tech Stack

- **Frontend**: React 18, Vite, TypeScript, Tailwind CSS
- **Backend**: Supabase (Auth, Database, Edge Functions)
- **Testing**: Bun test runner
- **Linting**: Biome
- **CI/CD**: GitHub Actions

---

## Database Schema

### Overview

```
auth.users
    ├── profiles        (1:1, via trigger on_auth_user_created)
    ├── user_roles      (0..1:1, optional — only for site_admin/admin/staff)
    ├── students        (0..1:1, optional — student registration)
    └── teachers        (0..1:1, optional — teacher registration)

lesson_types ── lesson_type_lesson_forms ── lesson_forms ── lesson_form_options
                                                    │
                                                    └── scheduled_classes (teacher, slot, capacity)
                                                              │
students ── lesson_agreements ┘

project_domains ── project_labels ── projects (owner: auth.users)
agenda_events (source: manual | scheduled_class | project | trial_lesson) ── agenda_participants
```

Agenda: `agenda_events` can be linked to a scheduled class (`source_type = 'scheduled_class'`), a project (`source_type = 'project'`), a trial lesson (`source_type = 'trial_lesson'`), or created manually (`source_type = 'manual'`). Participants go through `agenda_participants`. Lesson agreements point at a `scheduled_classes` row for teacher and timetable; they are not agenda sources.

### Tables

| Table                                               | Description                                                                                                                                                                                                                                                                         |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`                                          | User profile (name, email, phone, avatar). Created automatically via trigger on registration.                                                                                                                                                                                       |
| `user_roles`                                        | Explicit roles (`site_admin`, `admin`, `staff`). One role per user.                                                                                                                                                                                                                 |
| `students`                                          | Student registration. **Managed automatically** via triggers on `lesson_agreements`. Includes `date_of_birth` for VAT age logic.                                                                                                                                                    |
| `teachers`                                          | Teacher registration. Links an `auth.users` row to a teacher record.                                                                                                                                                                                                                |
| `lesson_types`                                      | Lesson subjects (Guitar, Piano, …). Reference data, visible to all signed-in users.                                                                                                                                                                                                 |
| `lesson_forms`                                      | School-wide lesson forms: payment mode (`subscription` / `one_off`), capacity, event mode, age range, and signup policy (`join_class` / `staff_assigned`). Shared across subjects.                                                                                                  |
| `lesson_type_lesson_forms`                          | Subject-to-form links. A lesson type opts into school-wide forms via `(lesson_type_id, lesson_form_id)`.                                                                                                                                                                            |
| `lesson_form_options`                               | Duration, frequency, and tariffs per lesson form (`lesson_form_id`), with `price_youth_cents` and `price_adult_cents`.                                                                                                                                                              |
| `scheduled_classes`                                 | Timetable instances of a subject + lesson form: teacher, day/time, duration, frequency, capacity, `class_status`, `lesson_form_id`, and `lesson_form_option_id`.                                                                                                                    |
| `lesson_agreements`                                 | Student enrollment on a scheduled class. Holds `scheduled_class_id`, `lesson_type_id`, `lesson_form_option_id`, snapshot prices, start/end date, notes, and `stripe_schedule_id`. Teacher, slot, and form come from the class join.                                                 |
| `no_lesson_periods`                                 | School holidays / no-lesson periods. Triggers **shift logic** in `calculateYearlyAmount` and `eventGenerators`.                                                                                                                                                                     |
| `project_domains` / `project_labels` / `projects`   | Hierarchical project structure with cost centre. Managed by admin/site_admin only.                                                                                                                                                                                                  |
| `agenda_events`                                     | Agenda items (manual, scheduled class, project, or trial). Contains `source_type` / `source_id`, start/end, recurring.                                                                                                                                                              |
| `agenda_participants`                               | Links participants (`auth.users`) to agenda events.                                                                                                                                                                                                                                 |
| `agenda_event_deviations`                           | Deviations on recurring events (reschedule, cancel, including `cancellation_type`).                                                                                                                                                                                                 |
| `email_templates`                                   | App-level transactional mail templates (`event_key`, `subject`, `body_markdown`). Managed via Instellingen → E-mailtemplates (`site_admin` writes).                                                                                                                                 |
| `stripe_customers`                                  | 1:1 `auth.users.id` ↔ Stripe customer.                                                                                                                                                                                                                                              |
| `subscriptions` / `subscription_invoices`           | Stripe mirrors per `lesson_agreement_id`.                                                                                                                                                                                                                                           |
| `stripe_checkout_invitations`                       | Audit of payment-link mails (`agreement_created` / re-mail).                                                                                                                                                                                                                        |
| `agreement_payment_links` / `payment_link_requests` | Current `/pay` token hash; public re-link rate limit.                                                                                                                                                                                                                               |
| `agreement_one_off_payments`                        | One-off payment record per agreement (`agreement_id`, amount, status, provider id). Separate from subscription / mandate tables.                                                                                                                                                    |
| `announcements`                                     | Dashboard news (`title`, `body`, `audience[]`, `published_at`, `is_active`). Publicly readable once active and published; only staff/admin/site_admin can manage. Optional images in the `announcement-images` storage bucket (public, max 5 MB; only privileged users can upload). |

### Views

| View                              | Description                                                                                              |
| --------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `view_profiles_with_display_name` | Profile data with computed `display_name`. Uses `security_invoker = on` so RLS on profiles is respected. |

---

## Roles and Permissions

The application uses role-based access control (RBAC) with these roles:

| Role         | Description                                     |
| ------------ | ----------------------------------------------- |
| `site_admin` | Full access; can manage all roles               |
| `admin`      | Can manage users and roles (except site_admin)  |
| `staff`      | Can view user data and manage lesson agreements |
| _(no role)_  | Default user; own profile only                  |

> 📝 **Teachers and students** are **not** identified via `user_roles`, but via the `teachers` and `students` tables. A user can have both a role (admin/staff) and a teacher/student record.

### Role Management Permissions

| Action                | admin               | site_admin |
| --------------------- | ------------------- | ---------- |
| Assign roles (INSERT) | ✅ (not site_admin) | ✅         |
| Change roles (UPDATE) | ✅ (not site_admin) | ✅         |
| Remove roles (DELETE) | ✅ (not site_admin) | ✅         |
| Change own role       | ❌                  | ❌         |

> ⚠️ **Protection**: The last `site_admin` cannot be removed or demoted (database trigger).

---

## RLS Permissions per Table

### profiles

| Action |         student         |         teacher         |    staff     |    admin     |  site_admin  |
| ------ | :---------------------: | :---------------------: | :----------: | :----------: | :----------: |
| SELECT | ✅ (own + own teachers) | ✅ (own + own students) |   ✅ (all)   |   ✅ (all)   |   ✅ (all)   |
| UPDATE |        ✅ (own)         |        ✅ (own)         |   ✅ (all)   |   ✅ (all)   |   ✅ (all)   |
| INSERT |      ❌ (trigger)       |      ❌ (trigger)       | ❌ (trigger) | ❌ (trigger) | ❌ (trigger) |
| DELETE |      ❌ (cascade)       |      ❌ (cascade)       | ❌ (cascade) | ❌ (cascade) | ❌ (cascade) |

> **Own teachers** = profiles of teachers with whom the student has a lesson agreement. **Own students** = profiles of students with whom the teacher has a lesson agreement.

### students

| Action | student  |      teacher      | staff | admin | site_admin |
| ------ | :------: | :---------------: | :---: | :---: | :--------: |
| SELECT | ✅ (own) | ✅ (own students) |  ✅   |  ✅   |     ✅     |
| INSERT |    ❌    |        ❌         |  ❌   |  ❌   |     ❌     |
| UPDATE |    ❌    |        ❌         |  ❌   |  ✅   |     ✅     |
| DELETE |    ❌    |        ❌         |  ❌   |  ❌   |     ❌     |

> **Own students** = students with whom the teacher has a lesson agreement. Students **cannot** be deleted manually; they are created/removed automatically via triggers on lesson_agreements.

### teachers

| Action |      student      | teacher  | staff | admin | site_admin |
| ------ | :---------------: | :------: | :---: | :---: | :--------: |
| SELECT | ✅ (own teachers) | ✅ (own) |  ✅   |  ✅   |     ✅     |
| INSERT |        ❌         |    ❌    |  ❌   |  ✅   |     ✅     |
| UPDATE |        ❌         |    ❌    |  ❌   |  ✅   |     ✅     |
| DELETE |        ❌         |    ❌    |  ❌   |  ✅   |     ✅     |

> **Own teachers** = teachers with whom the student has a lesson agreement.

### lesson_types

| Action | everyone (signed in) | staff | admin | site_admin |
| ------ | :------------------: | :---: | :---: | :--------: |
| SELECT |          ✅          |  ✅   |  ✅   |     ✅     |
| INSERT |          ❌          |  ❌   |  ✅   |     ✅     |
| UPDATE |          ❌          |  ❌   |  ✅   |     ✅     |
| DELETE |          ❌          |  ❌   |  ✅   |     ✅     |

### lesson_agreements

| Action | student  | teacher  |  staff   |  admin   | site_admin |
| ------ | :------: | :------: | :------: | :------: | :--------: |
| SELECT | ✅ (own) | ✅ (own) | ✅ (all) | ✅ (all) |  ✅ (all)  |
| INSERT |    ❌    |    ❌    |    ✅    |    ✅    |     ✅     |
| UPDATE |    ❌    |    ❌    |    ✅    |    ✅    |     ✅     |
| DELETE |    ❌    |    ❌    |    ✅    |    ✅    |     ✅     |

> **Own** = a student only sees agreements where they are the student; a teacher only sees agreements whose `scheduled_classes.teacher_user_id` is that teacher.

### lesson_forms / lesson_form_options / lesson_type_lesson_forms

| Action | everyone (signed in) | public (active) | admin | site_admin |
| ------ | :------------------: | :-------------: | :---: | :--------: |
| SELECT |          ✅          |       ✅        |  ✅   |     ✅     |
| INSERT |          ❌          |       ❌        |  ✅   |     ✅     |
| UPDATE |          ❌          |       ❌        |  ✅   |     ✅     |
| DELETE |          ❌          |       ❌        |  ✅   |     ✅     |

### scheduled_classes

| Action |        student         |     teacher      | staff | admin | site_admin |
| ------ | :--------------------: | :--------------: | :---: | :---: | :--------: |
| SELECT | ✅ (own class members) | ✅ (own classes) |  ✅   |  ✅   |     ✅     |
| INSERT |           ❌           |        ❌        |  ✅   |  ✅   |     ✅     |
| UPDATE |           ❌           |        ❌        |  ✅   |  ✅   |     ✅     |
| DELETE |           ❌           |        ❌        |  ✅   |  ✅   |     ✅     |

---

## Helper Functions

| Function                                                            | Schema / exposure                                              | Description                                                                                                        | Security           |
| ------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------ |
| `is_site_admin()`                                                   | `public` (PostgREST)                                           | Whether the **signed-in** user is site_admin                                                                       | `SECURITY INVOKER` |
| `is_admin()`                                                        | `public`                                                       | Whether the signed-in user is admin                                                                                | `SECURITY INVOKER` |
| `is_staff()`                                                        | `public`                                                       | Whether the signed-in user is staff                                                                                | `SECURITY INVOKER` |
| `is_privileged()`                                                   | `public`                                                       | Staff, admin, or site_admin for the signed-in user (single query)                                                  | `SECURITY INVOKER` |
| `_has_role(uuid, app_role)`                                         | `private` (not API-exposed); **no** `GRANT` to `authenticated` | Internal; only from other `SECURITY DEFINER` functions                                                             | `SECURITY DEFINER` |
| `is_student(uuid)` / `is_teacher(uuid)`                             | `private` (RLS helpers; not PostgREST-exposed)                 | Check for a student/teacher record                                                                                 | `SECURITY DEFINER` |
| `get_teacher_user_id(uuid)`                                         | `private`                                                      | Resolve teacher user_id from user_id                                                                               | `SECURITY DEFINER` |
| `can_manage_agenda_event(ev_id)` / agenda participant helpers       | `private`                                                      | May the current session manage a specific agenda event? / participant/owner lookups for RLS                        | `SECURITY DEFINER` |
| `can_delete_user(uuid)`                                             | `public`                                                       | May the current session delete the given `user_id`?                                                                | `SECURITY INVOKER` |
| `get_hours_report(start_date, end_date, user_id)`                   | `public`                                                       | Hours report plus financial breakdown per teacher/student, including VAT by age on the lesson date.                | `SECURITY INVOKER` |
| `get_class_roster_display_names(class_id, on_date)`                 | `public`                                                       | Classmate display names for a seated student, the class teacher, or staff. No peer email, phone, or date of birth. | `SECURITY DEFINER` |
| `get_public_signup_joinable_classes(lesson_form_id, date_of_birth)` | `public`                                                       | Joinable `keep` classes for anonymous signup: teacher display name, slot, duration, price, age range, seats left.  | `SECURITY DEFINER` |
| `is_valid_phone_number(text)`                                       | `public`                                                       | `IMMUTABLE`: NL mobile `06` + 8 digits; used by CHECK on e.g. `profiles.phone_number`                              | —                  |

> Public role checks (`is_admin()`, `is_privileged()`, …) are **`SECURITY INVOKER`** with a single `EXISTS` on `user_roles`. RLS helpers live in schema **`private`** (not in PostgREST exposed schemas) so they are not callable via `/rest/v1/rpc`, while policies still `GRANT EXECUTE` to `authenticated`. Intentional client `SECURITY DEFINER` RPCs (pagination, trial, deviations) stay in `public` with authz in the function body. `profiles.email` is `UNIQUE` and follows `auth.users.email`. Phone rules are centralised in **`is_valid_phone_number`**.

---

## Automatic Lifecycle Management

### Students

Students are **managed automatically** via database triggers:

- **Create**: When a `lesson_agreement` is inserted, a `student` record is created for `student_user_id` if it does not already exist.
- **Delete**: When all `lesson_agreements` for a student are removed, the `student` record is deleted automatically.
- **No manual management**: Students **cannot** be created or deleted by hand, even by `site_admin`. There are no INSERT or DELETE policies on the `students` table.

**Design rationale**: Students are a **consequence** of lesson agreements, not a prerequisite. That avoids orphaned student records and keeps lifecycle automatic.

**CASCADE behaviour**:

- If an `auth.users` record is deleted, all related `lesson_agreements` are deleted (`ON DELETE CASCADE`).
- When all `lesson_agreements` are gone, the `student` is removed by the trigger.

---

## Security: SECURITY DEFINER Views and Functions

### Overview

PostgreSQL views and functions can use `SECURITY DEFINER`, which means they run with the owner's privileges (usually `postgres`) instead of the calling user. That can bypass RLS and is therefore a security risk.

### Mitigations

1. **Whitelist in baseline tests**: All SECURITY DEFINER views must be added explicitly to `ALLOWED_SECURITY_DEFINER_VIEWS` in `tests/rls/system/baseline.security.test.ts`. New views without `security_invoker = on` will fail CI.

2. **Required documentation**: Every SECURITY DEFINER view/function must document:
    - Why SECURITY DEFINER is needed
    - Which `auth.uid()` checks run
    - Which columns are exposed
    - A pointer to the relevant tests

3. **Automated tests**: Baseline security tests verify that:
    - No unexpected SECURITY DEFINER views exist
    - All allowed SECURITY DEFINER views are documented
    - Views with `security_invoker = on` respect RLS

### Allowed SECURITY DEFINER Views

None. All views use `security_invoker = on` or have been removed; students see their teachers via RLS on the `teachers` and `profiles` tables.

### Linter Warnings

Lint **0029** (`authenticated_security_definer_function_executable`) flags `SECURITY DEFINER` functions in **exposed** schemas that `authenticated` can `EXECUTE`. RLS helpers in **`private`** are outside PostgREST `db_schemas`, so they do not trigger that lint. Intentional `public` DEFINER RPCs (pagination, trial, agenda deviations) still warn; that is accepted when authz lives in the function body and RLS tests cover allow/deny.

For SECURITY DEFINER **views** on a whitelist: security is implemented via explicit `auth.uid()` checks, `tests/rls/` block unauthorized access, and a whitelist entry requires explicit approval.

---

## Supabase Environments

Project refs for remote targets live in root [`supabase.json`](../supabase.json) (`targets.*.projectRef`). `supabase/config.toml` `[remotes.*].project_id` must match those refs (`dev` → development, `test` → test, `prod` → production).

| Environment    | Target / host                                                     | Use                                                             |
| -------------- | ----------------------------------------------------------------- | --------------------------------------------------------------- |
| **Local**      | Native runtime `127.0.0.1:54421` (fixed ports; see `config.toml`) | `supabase start --runtime native --eager` + `bun run dev:local` |
| **mcp-test**   | `targets.test` / `[remotes.test]`                                 | **CI/PR checks** + optional `bun run dev:test`                  |
| **mcp-dev**    | `targets.development` / `[remotes.dev]`                           | Default / Lovable: `bun dev`                                    |
| **Production** | `targets.production` / `[remotes.prod]`                           | Production deployment (`bun prod`)                              |

### How this works

1. **Lovable** and default `bun dev` use **mcp-dev** (`.env.development`, Vite mode `development` so `lovable-tagger` loads).
2. **Local stack** comes up when the workspace container starts (`supabase start --runtime native --eager` plus loopback port forwards for Docker publishes), then `bun run dev:local` (Vite mode `localdev` + committed `.env.localdev`). Mode name `local` is forbidden by Vite. Branch-scoped stacks share fixed ports; `bun run supabase:restart` stops reachable stacks for this project root before starting the current branch.
3. **RLS/auth tests** locally: mcp-test, mcp-dev, or local via `.env.test.local` / shell (`SUPABASE_URL`, etc.).
4. **CI on a PR**: the **PR - Supabase** workflow (`pull-request-supabase.yml`) targets **mcp-test** via `--remote=$SUPABASE_PROJECT_REF`, runs `supabase db reset --remote=<ref> --yes`, and runs RLS/auth/e2e there when `supabase/**` or non-code tests change. See [secrets.md](./secrets.md) and [cicd-workflows.md](./cicd-workflows.md).
5. On **merge to main**, migrations are applied to production via the Supabase GitHub Integration / `db push --remote=…`.
