import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import {
	closeScheduledClass,
	fetchScheduledClassTableRows,
	type ScheduledClassTableRow,
} from '@/lib/lesson-groups/lessonGroupsPageHelpers';

interface UseLessonGroupsPageControllerParams {
	isLoading: boolean;
	canView: boolean;
}

export function useLessonGroupsPageController(params: UseLessonGroupsPageControllerParams) {
	const [rows, setRows] = useState<ScheduledClassTableRow[]>([]);
	const [loading, setLoading] = useState(true);
	const [search, setSearch] = useState('');
	const [closeDialog, setCloseDialog] = useState<ScheduledClassTableRow | null>(null);

	const load = useCallback(async () => {
		if (!params.canView) return;
		setLoading(true);
		try {
			const tableRows = await fetchScheduledClassTableRows(supabase);
			setRows(tableRows);
		} catch (error) {
			const message = error instanceof Error ? error.message : 'Onbekende fout';
			toast.error('Fout bij laden klassen', { description: message });
		} finally {
			setLoading(false);
		}
	}, [params.canView]);

	useEffect(() => {
		if (!params.isLoading) {
			void load();
		}
	}, [params.isLoading, load]);

	const confirmClose = useCallback(async () => {
		if (!closeDialog) return;
		const { error } = await closeScheduledClass(supabase, closeDialog.id);
		if (error) {
			toast.error('Fout bij sluiten van de klas', { description: error.message });
			return;
		}
		toast.success('Klas gesloten');
		setCloseDialog(null);
		await load();
	}, [closeDialog, load]);

	return {
		rows,
		loading,
		search,
		setSearch,
		closeDialog,
		setCloseDialog,
		confirmClose,
	};
}
