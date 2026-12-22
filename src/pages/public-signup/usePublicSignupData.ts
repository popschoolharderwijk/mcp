import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
	fetchPublicSignupJoinableClasses,
	fetchPublicSignupLessonTypes,
	fetchPublicSignupOfferingOptions,
	fetchPublicSignupOfferings,
} from '@/lib/public-signup/publicSignupDataHelpers';
import { filterOfferingsForAudience, publicSignupToday } from '@/lib/signup/publicSignupHelpers';
import type { JoinableClassOption, LessonType, PublicSignupOffering, PublicSignupOfferingOption } from './types';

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

export function usePublicSignupOfferings(selectedType: LessonType | null, dateOfBirth: string) {
	const [offerings, setOfferings] = useState<PublicSignupOffering[]>([]);
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		if (!selectedType) {
			setOfferings([]);
			setLoading(false);
			return;
		}

		let cancelled = false;
		setLoading(true);
		void fetchPublicSignupOfferings(supabase, selectedType.id).then((rows) => {
			if (cancelled) return;
			setOfferings(rows);
			setLoading(false);
		});
		return () => {
			cancelled = true;
		};
	}, [selectedType]);

	return {
		offerings: filterOfferingsForAudience(offerings, dateOfBirth, publicSignupToday()),
		allOfferings: offerings,
		loading,
	};
}

export function usePublicSignupJoinableClasses(offering: PublicSignupOffering | null, dateOfBirth: string) {
	const [joinableClasses, setJoinableClasses] = useState<JoinableClassOption[]>([]);
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		if (offering?.signup_policy !== 'join_class' || !dateOfBirth.trim()) {
			setJoinableClasses([]);
			setLoading(false);
			return;
		}

		let cancelled = false;
		setLoading(true);
		void fetchPublicSignupJoinableClasses(supabase, offering.id, dateOfBirth).then((rows) => {
			if (cancelled) return;
			setJoinableClasses(rows);
			setLoading(false);
		});
		return () => {
			cancelled = true;
		};
	}, [offering, dateOfBirth]);

	return { joinableClasses, loading };
}

export function usePublicSignupOfferingOptions(offering: PublicSignupOffering | null) {
	const [offeringOptions, setOfferingOptions] = useState<PublicSignupOfferingOption[]>([]);

	useEffect(() => {
		if (offering?.signup_policy !== 'staff_assigned') {
			setOfferingOptions([]);
			return;
		}

		let cancelled = false;
		void fetchPublicSignupOfferingOptions(supabase, offering.id).then((rows) => {
			if (cancelled) return;
			setOfferingOptions(rows);
		});
		return () => {
			cancelled = true;
		};
	}, [offering]);

	return offeringOptions;
}
