import type { Tables } from '../../src/integrations/supabase/types';
import { createClientBypassRLS } from '../db';
import type { LessonAgreementInsert, ScheduledClassInsert } from '../types';
import { unwrap } from '../utils';
import type { TestUser } from './test-users';

const dbNoRLS = createClientBypassRLS();

// Fetch ground truth data once
const { data: allProfiles, error: profilesError } = await dbNoRLS.from('profiles').select('*');
const { data: allUserRoles, error: rolesError } = await dbNoRLS.from('user_roles').select('*');
const { data: allStudents, error: studentsError } = await dbNoRLS.from('students').select('*');
const { data: allTeachers, error: teachersError } = await dbNoRLS.from('teachers').select('*');
const { data: allLessonTypes, error: lessonTypesError } = await dbNoRLS.from('lesson_types').select('*');
const { data: allLessonForms, error: lessonFormsError } = await dbNoRLS.from('lesson_forms').select('*');
const { data: allLessonFormOptions, error: lessonFormOptionsError } = await dbNoRLS
	.from('lesson_form_options')
	.select('*');
const { data: allLessonTypeLessonForms, error: lessonTypeLessonFormsError } = await dbNoRLS
	.from('lesson_type_lesson_forms')
	.select('*');
const { data: allScheduledClasses, error: scheduledClassesError } = await dbNoRLS.from('scheduled_classes').select('*');
const { data: allLessonAgreements, error: agreementsError } = await dbNoRLS.from('lesson_agreements').select('*');
const { data: allProjectDomains, error: domainsError } = await dbNoRLS.from('project_domains').select('*');
const { data: allProjectLabels, error: labelsError } = await dbNoRLS.from('project_labels').select('*');
const { data: allProjects, error: projectsError } = await dbNoRLS.from('projects').select('*');

if (profilesError || !allProfiles) {
	throw new Error(`Failed to fetch profiles: ${profilesError?.message}`);
}

if (rolesError || !allUserRoles) {
	throw new Error(`Failed to fetch user roles: ${rolesError?.message}`);
}

if (studentsError || !allStudents) {
	throw new Error(`Failed to fetch students: ${studentsError?.message}`);
}

if (teachersError || !allTeachers) {
	throw new Error(`Failed to fetch teachers: ${teachersError?.message}`);
}

if (lessonTypesError || !allLessonTypes) {
	throw new Error(`Failed to fetch lesson types: ${lessonTypesError?.message}`);
}

if (lessonFormsError || !allLessonForms) {
	throw new Error(`Failed to fetch lesson forms: ${lessonFormsError?.message}`);
}

if (lessonFormOptionsError || !allLessonFormOptions) {
	throw new Error(`Failed to fetch lesson form options: ${lessonFormOptionsError?.message}`);
}

if (lessonTypeLessonFormsError || !allLessonTypeLessonForms) {
	throw new Error(`Failed to fetch lesson type lesson forms: ${lessonTypeLessonFormsError?.message}`);
}

if (scheduledClassesError || !allScheduledClasses) {
	throw new Error(`Failed to fetch scheduled classes: ${scheduledClassesError?.message}`);
}

if (agreementsError || !allLessonAgreements) {
	throw new Error(`Failed to fetch lesson agreements: ${agreementsError?.message}`);
}

if (domainsError || !allProjectDomains) {
	throw new Error(`Failed to fetch project domains: ${domainsError?.message}`);
}

if (labelsError || !allProjectLabels) {
	throw new Error(`Failed to fetch project labels: ${labelsError?.message}`);
}

if (projectsError || !allProjects) {
	throw new Error(`Failed to fetch projects: ${projectsError?.message}`);
}

// Build lookup maps for fast access
const profileByEmail = new Map(allProfiles.map((p) => [p.email, p]));
const studentByUserId = new Map(allStudents.map((s) => [s.user_id, s]));
const teacherByUserId = new Map(allTeachers.map((t) => [t.user_id, t]));
const classById = new Map(allScheduledClasses.map((row) => [row.id, row]));

export type ScheduledClassRow = Tables<'scheduled_classes'>;
type LessonFormRow = Tables<'lesson_forms'>;
type LessonFormOptionRow = Tables<'lesson_form_options'>;
type LessonAgreementRow = Tables<'lesson_agreements'>;

const DEFAULT_LESSON_FORM_BY_TYPE: Record<string, string> = {
	Band: 'Bandcoaching',
	Klankenpaleis: 'Klankenpaleis tot 4 jaar',
	Muziekclub: 'De Muziekclub',
	Anders: 'Maatwerk',
	'Meerdere instrumenten': 'Intake',
};

export const fixtures = {
	allProfiles,
	allUserRoles,
	allStudents,
	allTeachers,
	allLessonTypes,
	allLessonForms,
	allLessonFormOptions,
	allLessonTypeLessonForms,
	allScheduledClasses,
	allLessonAgreements,
	allProjectDomains,
	allProjectLabels,
	allProjects,

	userRoleMap: new Map(allUserRoles.map((ur) => [ur.user_id, ur.role])),

	// --- Soft helpers (return undefined if not found) ---

	getProfile: (user: TestUser) => profileByEmail.get(user),

	getUserId: (user: TestUser) => profileByEmail.get(user)?.user_id,

	getRole: (user: TestUser) => {
		const profile = profileByEmail.get(user);
		if (!profile) return undefined;
		return allUserRoles.find((ur) => ur.user_id === profile.user_id);
	},

	// --- Strict helpers (throw if not found) ---

	requireProfile: (user: TestUser) => {
		const profile = profileByEmail.get(user);
		if (!profile) {
			throw new Error(`Profile not found for ${user}`);
		}
		return profile;
	},

	requireUserId: (user: TestUser) => {
		const profile = profileByEmail.get(user);
		if (!profile) {
			throw new Error(`Profile not found for ${user}`);
		}
		return profile.user_id;
	},

	requireRole: (user: TestUser) => {
		const profile = profileByEmail.get(user);
		if (!profile) {
			throw new Error(`Profile not found for ${user}`);
		}
		const role = allUserRoles.find((ur) => ur.user_id === profile.user_id);
		if (!role) {
			throw new Error(`Role not found for ${user}`);
		}
		return role;
	},

	requireStudent: (user: TestUser) => {
		const profile = profileByEmail.get(user);
		if (!profile) {
			throw new Error(`Profile not found for ${user}`);
		}
		const student = studentByUserId.get(profile.user_id);
		if (!student) {
			throw new Error(`Student record not found for ${user}`);
		}
		return student;
	},

	requireStudentId: (user: TestUser) => {
		return fixtures.requireStudent(user).user_id;
	},

	requireTeacherId: (user: TestUser) => {
		const profile = profileByEmail.get(user);
		if (!profile) {
			throw new Error(`Profile not found for ${user}`);
		}
		const teacher = teacherByUserId.get(profile.user_id);
		if (!teacher) {
			throw new Error(`Teacher record not found for ${user}`);
		}
		return teacher.user_id;
	},

	requireLessonTypeId: (name: string) => {
		const lt = allLessonTypes.find((l) => l.name === name);
		if (!lt) {
			throw new Error(`Lesson type not found: ${name}`);
		}
		return lt.id;
	},

	requireLessonFormByName: (lessonFormName: string): LessonFormRow => {
		const form = allLessonForms.find((row) => row.name === lessonFormName);
		if (!form) {
			throw new Error(`Lesson form not found: ${lessonFormName}`);
		}
		return form;
	},

	requireLessonForm: (lessonTypeName: string, lessonFormName: string): LessonFormRow => {
		const lessonTypeId = fixtures.requireLessonTypeId(lessonTypeName);
		const form = fixtures.requireLessonFormByName(lessonFormName);
		const linked = allLessonTypeLessonForms.some(
			(row) => row.lesson_type_id === lessonTypeId && row.lesson_form_id === form.id,
		);
		if (!linked) {
			throw new Error(`Lesson form not linked: ${lessonTypeName} / ${lessonFormName}`);
		}
		return form;
	},

	requireLessonFormId: (lessonTypeName: string, lessonFormName: string) => {
		return fixtures.requireLessonForm(lessonTypeName, lessonFormName).id;
	},

	requireDefaultLessonFormId: (lessonTypeName: string) => {
		const lessonTypeId = fixtures.requireLessonTypeId(lessonTypeName);
		const preferredName = DEFAULT_LESSON_FORM_BY_TYPE[lessonTypeName] ?? 'Privé';
		const form = allLessonForms.find((row) => row.name === preferredName);
		const linked =
			form &&
			allLessonTypeLessonForms.some(
				(row) => row.lesson_type_id === lessonTypeId && row.lesson_form_id === form.id,
			);
		if (linked && form) return form.id;
		const fallbackLink = allLessonTypeLessonForms.find((row) => row.lesson_type_id === lessonTypeId);
		if (!fallbackLink) {
			throw new Error(`No lesson form found for lesson type: ${lessonTypeName}`);
		}
		return fallbackLink.lesson_form_id;
	},

	requireLessonFormOption: (
		lessonFormId: string,
		durationMinutes: number,
		frequency: LessonFormOptionRow['frequency'],
	): LessonFormOptionRow => {
		const option = allLessonFormOptions.find(
			(row) =>
				row.lesson_form_id === lessonFormId &&
				row.duration_minutes === durationMinutes &&
				row.frequency === frequency,
		);
		if (!option) {
			throw new Error(`Lesson form option not found: ${lessonFormId} ${durationMinutes} ${frequency}`);
		}
		return option;
	},

	requireScheduledClass: (classId: string): ScheduledClassRow => {
		const row = classById.get(classId);
		if (!row) {
			throw new Error(`Scheduled class not found: ${classId}`);
		}
		return row;
	},

	requireClassForAgreement: (agreement: LessonAgreementRow): ScheduledClassRow => {
		return fixtures.requireScheduledClass(agreement.scheduled_class_id);
	},

	requireAgreement: (studentUser: TestUser, teacherUser: TestUser): LessonAgreementRow => {
		const studentUserId = fixtures.requireUserId(studentUser);
		const teacherUserId = fixtures.requireTeacherId(teacherUser);
		const agreement = allLessonAgreements.find((row) => {
			if (row.student_user_id !== studentUserId) return false;
			return fixtures.requireClassForAgreement(row).teacher_user_id === teacherUserId;
		});
		if (!agreement) {
			throw new Error(`Lesson agreement not found for ${studentUser} with ${teacherUser}`);
		}
		return agreement;
	},

	requireAgreementId: (studentUser: TestUser, teacherUser: TestUser) => {
		return fixtures.requireAgreement(studentUser, teacherUser).id;
	},
};

export function agreementInsertFromClass(
	studentUserId: string,
	scheduledClass: ScheduledClassRow,
	startDate: string,
	extra: Partial<LessonAgreementInsert> = {},
): LessonAgreementInsert {
	return {
		student_user_id: studentUserId,
		scheduled_class_id: scheduledClass.id,
		lesson_type_id: scheduledClass.lesson_type_id,
		lesson_form_option_id: scheduledClass.lesson_form_option_id,
		price_youth_cents: scheduledClass.price_youth_cents,
		price_adult_cents: scheduledClass.price_adult_cents,
		start_date: startDate,
		...extra,
	};
}

export type TempClassSlot = {
	teacherUserId: string;
	lessonTypeName: string;
	lessonFormName: string;
	durationMinutes: number;
	frequency: LessonFormOptionRow['frequency'];
	dayOfWeek: number;
	startTime: string;
	startDate: string;
	endDate?: string | null;
};

export function scheduledClassInsertFromSlot(slot: TempClassSlot): ScheduledClassInsert {
	const form = fixtures.requireLessonForm(slot.lessonTypeName, slot.lessonFormName);
	const option = fixtures.requireLessonFormOption(form.id, slot.durationMinutes, slot.frequency);
	return {
		lesson_type_id: fixtures.requireLessonTypeId(slot.lessonTypeName),
		lesson_form_id: form.id,
		lesson_form_option_id: option.id,
		teacher_user_id: slot.teacherUserId,
		day_of_week: slot.dayOfWeek,
		start_time: slot.startTime,
		duration_minutes: option.duration_minutes,
		frequency: option.frequency,
		price_youth_cents: option.price_youth_cents,
		price_adult_cents: option.price_adult_cents,
		start_date: slot.startDate,
		end_date: slot.endDate ?? null,
		empty_class_policy: form.empty_class_policy,
		min_participants: form.min_participants,
		max_participants: form.max_participants,
	};
}

export async function insertTempScheduledClass(slot: TempClassSlot): Promise<ScheduledClassRow> {
	const [row] = unwrap(
		await dbNoRLS.from('scheduled_classes').insert(scheduledClassInsertFromSlot(slot)).select('*'),
	);
	return row;
}

export async function deleteTempScheduledClass(classId: string): Promise<void> {
	unwrap(await dbNoRLS.from('lesson_agreements').delete().eq('scheduled_class_id', classId).select('id'));
	unwrap(await dbNoRLS.from('scheduled_classes').delete().eq('id', classId).select('id'));
}

export async function insertTempClassAndAgreement(options: {
	studentUserId: string;
	slot: TempClassSlot;
	startDate: string;
	endDate?: string | null;
	isActive?: boolean;
}): Promise<{ classId: string; agreementId: string; scheduledClass: ScheduledClassRow }> {
	const scheduledClass = await insertTempScheduledClass(options.slot);
	const [agreement] = unwrap(
		await dbNoRLS
			.from('lesson_agreements')
			.insert(
				agreementInsertFromClass(options.studentUserId, scheduledClass, options.startDate, {
					end_date: options.endDate ?? null,
					is_active: options.isActive ?? true,
				}),
			)
			.select('id'),
	);
	return { classId: scheduledClass.id, agreementId: agreement.id, scheduledClass };
}
