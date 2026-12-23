import type { Tables } from '@/integrations/supabase/types';
import { membershipIdsFromRows } from '@/lib/layout/commandPaletteSearchHelpers';
import {
	buildOptionLabelMap,
	buildSignupApplicantEmailOrFilter,
	buildSignupApplicantMap,
	buildTeacherProfileMap,
	buildTrialMap,
	collectSignupApplicantUserIds,
	collectTeacherUserIds,
	collectUniqueOfferingIds,
	collectUniqueOptionIds,
	collectUniqueScheduledClassIds,
	enrichSignupRequestRow,
	formatSignupScheduledClassLabel,
	type SignupApplicantProfile,
	type SignupTrialTeacherProfile,
	signupApplicantForEmail,
} from '@/lib/signup-requests/signupRequestEnrichmentHelpers';
import { getDefaultSignupStatusFilter, type SignupRequestsView } from '@/lib/signup-requests/signupRequestStatuses';
import { executePaginatedRpcLoad } from '@/lib/supabase/paginatedRpc';
import { buildBasePaginatedRpcParams, type PaginatedLoadOutcome } from '@/lib/supabase/paginatedRpcHelpers';
import { unwrapRelation } from '@/lib/supabase/unwrapRelationHelpers';
import {
	groupAvailabilityByTeacher,
	resolveTrialRoomName,
	type TeacherAvailabilityRoomRow,
} from '@/lib/trial-lessons/trialLessonRoomHelpers';

export function buildAgreementWizardUrl(input: {
	requestId: string;
	studentUserId: string;
	lessonTypeId: string;
	lessonFormId: string;
	lessonFormOptionId: string | null;
	scheduledClassId: string | null;
	returnTo?: '/signup-requests' | '/trial-lessons';
}): string {
	const offeringParam = `&lessonFormId=${input.lessonFormId}`;
	const optionParam = input.lessonFormOptionId ? `&optionId=${input.lessonFormOptionId}` : '';
	const classParam = input.scheduledClassId ? `&scheduledClassId=${input.scheduledClassId}` : '';
	const returnParam = input.returnTo ? `&returnTo=${encodeURIComponent(input.returnTo)}` : '';
	return `/agreements/new?fromRequest=${input.requestId}&studentUserId=${input.studentUserId}&lessonTypeId=${input.lessonTypeId}${offeringParam}${optionParam}${classParam}${returnParam}`;
}

/** Seat succeeded when approve created an agreement on the requested class. */
export function shouldSkipAgreementWizard(createdAgreementId: string | null | undefined): boolean {
	return Boolean(createdAgreementId);
}

export type SignupRequestTrialOverlay = {
	id: string;
	scheduled_date: string;
	scheduled_start_time: string;
	duration_minutes: number;
	teacher_user_id: string;
	agenda_event_id: string | null;
	given_at: string | null;
	cancelled_at: string | null;
	room_name: string;
};

export type SignupRequestTrialFields = {
	trial_id: string | null;
	trial_scheduled_date: string | null;
	trial_scheduled_time: string | null;
	trial_duration_minutes: number | null;
	trial_teacher: SignupTrialTeacherProfile | null;
	trial_agenda_event_id: string | null;
	trial_given_at: string | null;
	trial_cancelled_at: string | null;
	trial_room_name: string | null;
};

const EMPTY_SIGNUP_REQUEST_TRIAL_FIELDS: SignupRequestTrialFields = {
	trial_id: null,
	trial_scheduled_date: null,
	trial_scheduled_time: null,
	trial_duration_minutes: null,
	trial_teacher: null,
	trial_agenda_event_id: null,
	trial_given_at: null,
	trial_cancelled_at: null,
	trial_room_name: null,
};

export type SignupRequestRowBase = Tables<'lesson_signup_requests'> &
	SignupRequestTrialFields & {
		lesson_type_name: string | null;
		lesson_form_name: string | null;
		signup_policy: Tables<'lesson_forms'>['signup_policy'] | null;
		payment_mode: Tables<'lesson_forms'>['payment_mode'] | null;
		scheduled_class_label: string | null;
		option_label: string | null;
		applicant: SignupApplicantProfile | null;
	};

type SignupRequestRelationRow = {
	lesson_types:
		| { id: string; name: string; lesson_form_name?: string | null }
		| { id: string; name: string; lesson_form_name?: string | null }[]
		| null;
	lesson_forms?:
		| {
				id: string;
				name: string;
				signup_policy: Tables<'lesson_forms'>['signup_policy'];
				payment_mode: Tables<'lesson_forms'>['payment_mode'];
		  }
		| {
				id: string;
				name: string;
				signup_policy: Tables<'lesson_forms'>['signup_policy'];
				payment_mode: Tables<'lesson_forms'>['payment_mode'];
		  }[]
		| null;
	scheduled_classes?:
		| {
				id: string;
				day_of_week?: number;
				start_time?: string;
				duration_minutes?: number;
				frequency?: Tables<'scheduled_classes'>['frequency'];
		  }
		| {
				id: string;
				day_of_week?: number;
				start_time?: string;
				duration_minutes?: number;
				frequency?: Tables<'scheduled_classes'>['frequency'];
		  }[]
		| null;
};

/** RPC omits confirmation token columns; mapper fills nulls for Tables shape. */
type SignupRequestPaginatedRpcRow = Omit<
	Tables<'lesson_signup_requests'>,
	'confirmation_token_hash' | 'confirmation_expires_at'
> &
	SignupRequestRelationRow & {
		confirmation_token_hash?: string | null;
		confirmation_expires_at?: string | null;
	};

export function resolveSignupRequestsStatusFilterParam(filtersStatus: unknown): string | null {
	if (filtersStatus === undefined) return getDefaultSignupStatusFilter();
	return filtersStatus as string | null;
}

export function buildSignupRequestsPaginatedRpcParams(input: {
	limit: number;
	offset: number;
	search: string;
	status: string | null;
	view: SignupRequestsView;
	sortColumn: string | null;
	sortDirection: 'asc' | 'desc' | null;
}) {
	const base = buildBasePaginatedRpcParams({
		limit: input.limit,
		offset: input.offset,
		search: input.search,
		sortColumn: input.sortColumn,
		sortDirection: input.sortDirection,
		defaultSortDirection: 'desc',
	});
	return {
		...base,
		p_status: input.status ?? undefined,
		p_view: input.view,
	};
}

export function mapSignupRequestBaseRow(
	row: (Tables<'lesson_signup_requests'> | SignupRequestPaginatedRpcRow) & SignupRequestRelationRow,
): SignupRequestRowBase {
	const lessonType = unwrapRelation(row.lesson_types);
	const offering = unwrapRelation(row.lesson_forms);
	return {
		...row,
		confirmation_token_hash: row.confirmation_token_hash ?? null,
		confirmation_expires_at: row.confirmation_expires_at ?? null,
		lesson_type_name: lessonType?.name ?? null,
		lesson_form_name: offering?.name ?? lessonType?.lesson_form_name ?? null,
		signup_policy: offering?.signup_policy ?? null,
		payment_mode: offering?.payment_mode ?? null,
		scheduled_class_label: null,
		option_label: null,
		...EMPTY_SIGNUP_REQUEST_TRIAL_FIELDS,
		applicant: null,
	};
}

async function loadSignupTrialOverlayMaps(requestIds: string[]): Promise<{
	trialMap: Map<string, SignupRequestTrialOverlay>;
	teacherProfiles: Map<string, SignupTrialTeacherProfile>;
}> {
	if (requestIds.length === 0) {
		return { trialMap: new Map(), teacherProfiles: new Map() };
	}

	const { supabase } = await import('@/integrations/supabase/client');
	const { data: trials } = await supabase
		.from('trial_lessons')
		.select(
			'id, signup_request_id, scheduled_date, scheduled_start_time, duration_minutes, teacher_user_id, agenda_event_id, given_at, cancelled_at',
		)
		.in('signup_request_id', requestIds)
		.order('scheduled_date', { ascending: false });
	const teacherIdsFromTrials = [...new Set((trials ?? []).map((trial) => trial.teacher_user_id))];
	let availabilityByTeacher = new Map<string, TeacherAvailabilityRoomRow[]>();
	if (teacherIdsFromTrials.length > 0) {
		const { data: availabilityRows } = await supabase
			.from('teacher_availability')
			.select('teacher_user_id, day_of_week, start_time, end_time, rooms(name)')
			.in('teacher_user_id', teacherIdsFromTrials);
		availabilityByTeacher = groupAvailabilityByTeacher((availabilityRows ?? []) as TeacherAvailabilityRoomRow[]);
	}
	const trialMap = buildTrialMap(
		(trials ?? []).map((trial) => ({
			...trial,
			room_name: resolveTrialRoomName(trial, availabilityByTeacher),
		})),
	);
	const teacherIds = collectTeacherUserIds(trialMap);
	if (teacherIds.length === 0) {
		return { trialMap, teacherProfiles: new Map() };
	}

	const { data: profs } = await supabase
		.from('profiles')
		.select('user_id, first_name, last_name, email, avatar_url')
		.in('user_id', teacherIds);
	return { trialMap, teacherProfiles: buildTeacherProfileMap(profs) };
}

async function loadSignupOptionRows(optionIds: string[]) {
	if (optionIds.length === 0) return [];
	const { supabase } = await import('@/integrations/supabase/client');
	const { data: opts } = await supabase
		.from('lesson_form_options')
		.select('id, duration_minutes, frequency, price_youth_cents, price_adult_cents')
		.in('id', optionIds);
	return opts ?? [];
}

async function loadSignupOfferingMap(lessonFormIds: string[]) {
	const offeringMap = new Map<
		string,
		{
			name: string;
			signup_policy: Tables<'lesson_forms'>['signup_policy'];
			payment_mode: Tables<'lesson_forms'>['payment_mode'];
		}
	>();
	if (lessonFormIds.length === 0) return offeringMap;
	const { supabase } = await import('@/integrations/supabase/client');
	const { data: lessonFormRows } = await supabase
		.from('lesson_forms')
		.select('id, name, signup_policy, payment_mode')
		.in('id', lessonFormIds);
	for (const offering of lessonFormRows ?? []) {
		offeringMap.set(offering.id, offering);
	}
	return offeringMap;
}

async function loadSignupClassLabelMap(classIds: string[]) {
	const classLabelMap = new Map<string, string>();
	if (classIds.length === 0) return classLabelMap;
	const { supabase } = await import('@/integrations/supabase/client');
	const { data: classRows } = await supabase
		.from('scheduled_classes')
		.select('id, day_of_week, start_time')
		.in('id', classIds);
	for (const scheduledClass of classRows ?? []) {
		const label = formatSignupScheduledClassLabel(scheduledClass);
		if (label) classLabelMap.set(scheduledClass.id, label);
	}
	return classLabelMap;
}

async function loadSignupApplicantMap(emails: string[]) {
	const applicantFilter = buildSignupApplicantEmailOrFilter(emails);
	if (!applicantFilter) return new Map<string, SignupApplicantProfile>();
	const { supabase } = await import('@/integrations/supabase/client');
	const { data: profiles } = await supabase
		.from('profiles')
		.select('user_id, first_name, last_name, email, avatar_url')
		.or(applicantFilter);
	const applicantUserIds = collectSignupApplicantUserIds(profiles);
	if (applicantUserIds.length === 0) {
		return buildSignupApplicantMap(profiles, new Set(), new Set());
	}
	const [studentsResult, teachersResult] = await Promise.all([
		supabase.from('students').select('user_id').in('user_id', applicantUserIds),
		supabase.from('teachers').select('user_id').in('user_id', applicantUserIds),
	]);
	return buildSignupApplicantMap(
		profiles,
		membershipIdsFromRows(studentsResult.data),
		membershipIdsFromRows(teachersResult.data),
	);
}

async function enrichSignupRequestRows(baseRows: SignupRequestRowBase[]): Promise<SignupRequestRowBase[]> {
	const optionRows = await loadSignupOptionRows(collectUniqueOptionIds(baseRows));
	const offeringMap = await loadSignupOfferingMap(collectUniqueOfferingIds(baseRows));
	const classLabelMap = await loadSignupClassLabelMap(collectUniqueScheduledClassIds(baseRows));
	const { trialMap, teacherProfiles } = await loadSignupTrialOverlayMaps(baseRows.map((r) => r.id));
	const applicantMap = await loadSignupApplicantMap(baseRows.map((row) => row.email));

	return baseRows.map((row) =>
		mapEnrichedSignupRequestRow(row, {
			offering: offeringMap.get(row.lesson_form_id),
			optionRows,
			trialMap,
			teacherProfiles,
			classLabelMap,
			applicantMap,
		}),
	);
}

function mapEnrichedSignupRequestRow(
	row: SignupRequestRowBase,
	ctx: {
		offering:
			| {
					name: string;
					signup_policy: Tables<'lesson_forms'>['signup_policy'];
					payment_mode: Tables<'lesson_forms'>['payment_mode'];
			  }
			| undefined;
		optionRows: Awaited<ReturnType<typeof loadSignupOptionRows>>;
		trialMap: Awaited<ReturnType<typeof loadSignupTrialOverlayMaps>>['trialMap'];
		teacherProfiles: Awaited<ReturnType<typeof loadSignupTrialOverlayMaps>>['teacherProfiles'];
		classLabelMap: Map<string, string>;
		applicantMap: Map<string, SignupApplicantProfile>;
	},
): SignupRequestRowBase {
	const offeringPaymentMode = ctx.offering ? ctx.offering.payment_mode : row.payment_mode;
	const optionMap = buildOptionLabelMap(ctx.optionRows, row.date_of_birth, offeringPaymentMode);
	return {
		...enrichSignupRequestRow(row, optionMap, ctx.trialMap, ctx.teacherProfiles),
		lesson_form_name: ctx.offering ? ctx.offering.name : row.lesson_form_name,
		signup_policy: ctx.offering ? ctx.offering.signup_policy : row.signup_policy,
		payment_mode: offeringPaymentMode,
		scheduled_class_label: signupClassLabel(row, ctx.classLabelMap),
		applicant: signupApplicantForEmail(row.email, ctx.applicantMap),
	};
}

function signupClassLabel(row: SignupRequestRowBase, classLabelMap: Map<string, string>): string | null {
	if (!row.scheduled_class_id) return null;
	const mapped = classLabelMap.get(row.scheduled_class_id);
	if (mapped) return mapped;
	return row.scheduled_class_label;
}

export async function loadEnrichedSignupRequestsPage(
	input: {
		limit: number;
		offset: number;
		search: string;
		status: string | null;
		view: SignupRequestsView;
		sortColumn: string | null;
		sortDirection: 'asc' | 'desc' | null;
	},
	options?: { isCurrent?: () => boolean },
): Promise<PaginatedLoadOutcome<SignupRequestRowBase>> {
	const { supabase } = await import('@/integrations/supabase/client');
	return executePaginatedRpcLoad<SignupRequestPaginatedRpcRow, SignupRequestRowBase>({
		hasAccess: true,
		errorToast: 'Fout bij laden aanmeldingen',
		logLabel: 'signup requests',
		isCurrent: options?.isCurrent,
		invoke: () => supabase.rpc('get_signup_requests_paginated', buildSignupRequestsPaginatedRpcParams(input)),
		mapRow: mapSignupRequestBaseRow,
		enrichRows: enrichSignupRequestRows,
	});
}

export async function loadEnrichedSignupRequestById(requestId: string): Promise<SignupRequestRowBase | null> {
	const { supabase } = await import('@/integrations/supabase/client');
	const { data, error } = await supabase
		.from('lesson_signup_requests')
		.select(
			'*, lesson_types(id, name), lesson_forms(id, name, signup_policy, payment_mode), scheduled_classes(id, day_of_week, start_time, duration_minutes, frequency)',
		)
		.eq('id', requestId)
		.maybeSingle();
	if (error || !data) return null;
	const [enriched] = await enrichSignupRequestRows([mapSignupRequestBaseRow(data)]);
	return enriched ?? null;
}

export async function loadEnrichedSignupRequestByTrialId(trialId: string): Promise<SignupRequestRowBase | null> {
	const { supabase } = await import('@/integrations/supabase/client');
	const { data: trial, error: trialError } = await supabase
		.from('trial_lessons')
		.select('signup_request_id')
		.eq('id', trialId)
		.maybeSingle();
	if (trialError || !trial?.signup_request_id) return null;
	return loadEnrichedSignupRequestById(trial.signup_request_id);
}
