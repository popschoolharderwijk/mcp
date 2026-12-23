import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
	fetchPublicSignupJoinableClasses,
	fetchPublicSignupLessonFormOptions,
	fetchPublicSignupLessonForms,
	fetchPublicSignupLessonTypes,
} from '@/lib/public-signup/publicSignupDataHelpers';
import { filterOfferingsForAudience, publicSignupToday } from '@/lib/signup/publicSignupHelpers';
import type { JoinableClassOption, LessonType, PublicSignupLessonForm, PublicSignupLessonFormOption } from './types';

export function usePublicSignupLessonTypes() {
	const [lessonTypes, setLessonTypes] = useState<LessonType[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		let cancelled = false;
		void fetchPublicSignupLessonTypes(supabase).then((rows) => {
			if (cancelled) return;
			setLessonTypes(rows);
			setLoading(false);
		});
		return () => {
			cancelled = true;
		};
	}, []);

	return { lessonTypes, loading };
}

export function usePublicSignupLessonForms(selectedType: LessonType | null, dateOfBirth: string) {
	const [offerings, setLessonForms] = useState<PublicSignupLessonForm[]>([]);
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		if (!selectedType) {
			setLessonForms([]);
			setLoading(false);
			return;
		}

		let cancelled = false;
		setLoading(true);
		void fetchPublicSignupLessonForms(supabase, selectedType.id).then((rows) => {
			if (cancelled) return;
			setLessonForms(rows);
			setLoading(false);
		});
		return () => {
			cancelled = true;
		};
	}, [selectedType]);

	return {
		offerings: filterOfferingsForAudience(offerings, dateOfBirth, publicSignupToday()),
		allLessonForms: offerings,
		loading,
	};
}

function joinableLessonFormId(offering: PublicSignupLessonForm | null): string | null {
	if (offering?.signup_policy !== 'join_class') return null;
	return offering.id;
}

function joinableClassLoadArgs(
	lessonTypeId: string | null,
	offering: PublicSignupLessonForm | null,
	dateOfBirth: string,
): { lessonTypeId: string; lessonFormId: string; dateOfBirth: string } | null {
	const lessonFormId = joinableLessonFormId(offering);
	if (!lessonTypeId || !lessonFormId) return null;
	if (dateOfBirth.trim().length === 0) return null;
	return { lessonTypeId, lessonFormId, dateOfBirth };
}

export function usePublicSignupJoinableClasses(
	lessonTypeId: string | null,
	offering: PublicSignupLessonForm | null,
	dateOfBirth: string,
) {
	const [joinableClasses, setJoinableClasses] = useState<JoinableClassOption[]>([]);
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		const args = joinableClassLoadArgs(lessonTypeId, offering, dateOfBirth);
		if (!args) {
			setJoinableClasses([]);
			setLoading(false);
			return;
		}

		let cancelled = false;
		setLoading(true);
		void fetchPublicSignupJoinableClasses(supabase, args.lessonTypeId, args.lessonFormId, args.dateOfBirth).then(
			(rows) => {
				if (cancelled) return;
				setJoinableClasses(rows);
				setLoading(false);
			},
		);
		return () => {
			cancelled = true;
		};
	}, [lessonTypeId, offering, dateOfBirth]);

	return { joinableClasses, loading };
}

export function usePublicSignupLessonFormOptions(offering: PublicSignupLessonForm | null) {
	const [lessonFormOptions, setLessonFormOptions] = useState<PublicSignupLessonFormOption[]>([]);

	useEffect(() => {
		if (offering?.signup_policy !== 'staff_assigned') {
			setLessonFormOptions([]);
			return;
		}

		let cancelled = false;
		void fetchPublicSignupLessonFormOptions(supabase, offering.id).then((rows) => {
			if (cancelled) return;
			setLessonFormOptions(rows);
		});
		return () => {
			cancelled = true;
		};
	}, [offering]);

	return lessonFormOptions;
}
