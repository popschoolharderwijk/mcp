import { useEffect } from 'react';
import type { WizardFormState } from '@/components/agreements/wizard/wizardFormTypes';
import { supabase } from '@/integrations/supabase/client';
import type { User } from '@/types/users';

function profileToUser(profile: {
	user_id: string;
	first_name: string;
	last_name: string;
	email: string;
	avatar_url: string | null;
	phone_number: string | null;
	date_of_birth: string | null;
}): User {
	return {
		user_id: profile.user_id,
		first_name: profile.first_name,
		last_name: profile.last_name,
		email: profile.email,
		avatar_url: profile.avatar_url,
		phone_number: profile.phone_number,
		date_of_birth: profile.date_of_birth,
	};
}

function applyWizardStudentPrefill(
	form: WizardFormState,
	prefillStudentUserId: string,
	prefillLessonTypeId: string | null,
	user: User | null,
): WizardFormState {
	return {
		...form,
		studentUserId: prefillStudentUserId,
		studentUserIds: prependUniqueId(form.studentUserIds, prefillStudentUserId),
		lessonTypeId: prefillLessonTypeId ?? form.lessonTypeId,
		user: user ?? form.user,
		students: prependUniqueStudent(form.students, user),
	};
}

function prependUniqueId(ids: string[], id: string): string[] {
	if (ids.includes(id)) return ids;
	return [id, ...ids];
}

function prependUniqueStudent(students: User[], user: User | null): User[] {
	if (!user) return students;
	return [user, ...students.filter((student) => student.user_id !== user.user_id)];
}

export function useWizardStudentPrefill(
	prefillStudentUserId: string | null,
	prefillLessonTypeId: string | null,
	setForm: React.Dispatch<React.SetStateAction<WizardFormState>>,
) {
	useEffect(() => {
		if (!prefillStudentUserId) return;
		void supabase
			.from('profiles')
			.select('user_id, first_name, last_name, email, avatar_url, phone_number, date_of_birth')
			.eq('user_id', prefillStudentUserId)
			.maybeSingle()
			.then(({ data: profile }) => {
				const user = profile ? profileToUser(profile) : null;
				setForm((f) => applyWizardStudentPrefill(f, prefillStudentUserId, prefillLessonTypeId, user));
			});
	}, [prefillStudentUserId, prefillLessonTypeId, setForm]);
}

export function useWizardScheduledClassPrefill(
	scheduledClassId: string | null,
	setForm: React.Dispatch<React.SetStateAction<WizardFormState>>,
) {
	useEffect(() => {
		if (!scheduledClassId) return;
		void supabase
			.from('scheduled_classes')
			.select(
				'id, lesson_form_id, lesson_form_option_id, teacher_user_id, day_of_week, start_time, duration_minutes, frequency, price_youth_cents, price_adult_cents',
			)
			.eq('id', scheduledClassId)
			.maybeSingle()
			.then(({ data }) => {
				if (!data) return;
				setForm((f) => {
					if (f.scheduledClassId && f.scheduledClassId !== scheduledClassId) return f;
					return {
						...f,
						scheduledClassId,
						lessonFormId: f.lessonFormId ?? data.lesson_form_id,
						lessonFormOptionId: data.lesson_form_option_id,
						teacherUserId: data.teacher_user_id,
						selectedOptionSnapshot: {
							id: data.lesson_form_option_id,
							lesson_form_id: data.lesson_form_id,
							duration_minutes: data.duration_minutes,
							frequency: data.frequency,
							price_youth_cents: data.price_youth_cents,
							price_adult_cents: data.price_adult_cents,
						},
						slot: {
							day_of_week: data.day_of_week,
							start_time: data.start_time,
							end_time: data.start_time,
							status: 'free',
							totalOccurrences: 0,
							occupiedOccurrences: 0,
						},
					};
				});
			});
	}, [scheduledClassId, setForm]);
}

export function useWizardUrlCatalogPrefill(
	urlParams: {
		prefillOfferingId: string | null;
		prefillOptionId: string | null;
		prefillScheduledClassId: string | null;
	},
	setForm: React.Dispatch<React.SetStateAction<WizardFormState>>,
) {
	useEffect(() => {
		if (!urlParams.prefillOfferingId && !urlParams.prefillOptionId && !urlParams.prefillScheduledClassId) {
			return;
		}
		setForm((f) => ({
			...f,
			lessonFormId: f.lessonFormId ?? urlParams.prefillOfferingId,
			lessonFormOptionId: f.lessonFormOptionId ?? urlParams.prefillOptionId,
			scheduledClassId: f.scheduledClassId ?? urlParams.prefillScheduledClassId,
		}));
	}, [urlParams.prefillOfferingId, urlParams.prefillOptionId, urlParams.prefillScheduledClassId, setForm]);
}

export function useWizardSignupRequestPrefill(
	fromRequestId: string | null,
	setForm: React.Dispatch<React.SetStateAction<WizardFormState>>,
) {
	useEffect(() => {
		if (!fromRequestId) return;
		void supabase
			.from('lesson_signup_requests')
			.select('lesson_type_id, lesson_form_id, lesson_form_option_id, scheduled_class_id')
			.eq('id', fromRequestId)
			.maybeSingle()
			.then(({ data }) => {
				if (!data) return;
				setForm((f) => ({
					...f,
					lessonTypeId: data.lesson_type_id,
					lessonFormId: data.lesson_form_id,
					lessonFormOptionId: data.lesson_form_option_id,
					scheduledClassId: data.scheduled_class_id,
				}));
			});
	}, [fromRequestId, setForm]);
}
