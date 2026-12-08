import { useEffect } from 'react';
import type { WizardFormState } from '@/components/agreements/wizard/wizardFormTypes';
import { supabase } from '@/integrations/supabase/client';
import type { User } from '@/types/users';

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
				setForm((f) => ({
					...f,
					studentUserId: prefillStudentUserId,
					lessonTypeId: prefillLessonTypeId ?? f.lessonTypeId,
					user: profile
						? ({
								user_id: profile.user_id,
								first_name: profile.first_name,
								last_name: profile.last_name,
								email: profile.email,
								avatar_url: profile.avatar_url,
								phone_number: profile.phone_number,
								date_of_birth: profile.date_of_birth,
							} satisfies User)
						: f.user,
				}));
			});
	}, [prefillStudentUserId, prefillLessonTypeId, setForm]);
}
