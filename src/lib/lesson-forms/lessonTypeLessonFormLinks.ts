import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

export async function setLessonTypeLessonFormLinked(params: {
	lessonTypeId: string;
	lessonFormId: string;
	linked: boolean;
}): Promise<boolean> {
	if (params.linked) {
		const { error } = await supabase.from('lesson_type_lesson_forms').insert({
			lesson_type_id: params.lessonTypeId,
			lesson_form_id: params.lessonFormId,
			is_active: true,
		});
		if (error) {
			toast.error('Koppelen mislukt', { description: error.message });
			return false;
		}
		return true;
	}

	const { error } = await supabase
		.from('lesson_type_lesson_forms')
		.delete()
		.eq('lesson_type_id', params.lessonTypeId)
		.eq('lesson_form_id', params.lessonFormId);
	if (error) {
		toast.error('Koppeling verwijderen mislukt', { description: error.message });
		return false;
	}
	return true;
}

export async function setLessonTypeLessonFormActive(params: {
	lessonTypeId: string;
	lessonFormId: string;
	isActive: boolean;
}): Promise<boolean> {
	const { error } = await supabase
		.from('lesson_type_lesson_forms')
		.update({ is_active: params.isActive })
		.eq('lesson_type_id', params.lessonTypeId)
		.eq('lesson_form_id', params.lessonFormId);
	if (error) {
		toast.error('Koppeling bijwerken mislukt', { description: error.message });
		return false;
	}
	return true;
}
