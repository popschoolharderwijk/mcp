import { useCallback, useEffect, useState } from 'react';
import { type NavigateFunction, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { type EnrichedTrialLessonStaff, enrichTrialLessons } from '@/lib/trial-lessons/enrichTrialLessons';
import {
	buildTrialLessonConvertParams,
	buildTrialLessonConvertSearchParams,
	buildTrialLessonDetailSearchParams,
	findTrialLessonById,
	parseTrialLessonDetailId,
} from '@/lib/trial-lessons/trialLessonsPageHelpers';
import { buildTrialLessonsColumns } from '@/lib/trial-lessons/trialLessonsTableColumns';

type TrialLessonRow = EnrichedTrialLessonStaff;

interface UseTrialLessonsPageControllerParams {
	isPrivileged: boolean;
	navigate: NavigateFunction;
}

export function useTrialLessonsPageController(params: UseTrialLessonsPageControllerParams) {
	const [searchParams, setSearchParams] = useSearchParams();
	const [rows, setRows] = useState<TrialLessonRow[]>([]);
	const [loading, setLoading] = useState(true);
	const [openSchedule, setOpenSchedule] = useState(false);

	const trialIdFromUrl = parseTrialLessonDetailId(searchParams);
	const selected = findTrialLessonById(rows, trialIdFromUrl);

	const setSelected = useCallback(
		(row: TrialLessonRow | null) => {
			setSearchParams(
				(prev) => {
					const next = buildTrialLessonDetailSearchParams(prev, row?.id ?? null);
					return next.toString() === prev.toString() ? prev : next;
				},
				{ replace: true },
			);
		},
		[setSearchParams],
	);

	const load = useCallback(async () => {
		setLoading(true);
		const { data, error } = await supabase
			.from('trial_lessons')
			.select('*')
			.order('scheduled_date', { ascending: false });
		if (error) {
			setLoading(false);
			toast.error('Fout bij laden proeflessen');
			return;
		}
		const trials = data ?? [];
		setRows((await enrichTrialLessons(trials, { includeStudent: true })) as TrialLessonRow[]);
		setLoading(false);
	}, []);

	useEffect(() => {
		if (params.isPrivileged) {
			void load();
		}
	}, [params.isPrivileged, load]);

	// Drop a stale ?trial= once rows are loaded and the id is unknown.
	useEffect(() => {
		if (loading || !trialIdFromUrl) return;
		if (findTrialLessonById(rows, trialIdFromUrl)) return;
		setSearchParams(
			(prev) => {
				const next = buildTrialLessonDetailSearchParams(prev, null);
				return next.toString() === prev.toString() ? prev : next;
			},
			{ replace: true },
		);
	}, [loading, rows, trialIdFromUrl, setSearchParams]);

	const setStatus = useCallback(
		async (row: TrialLessonRow, status: TrialLessonRow['status']) => {
			const { error } = await supabase
				.from('trial_lessons')
				.update({ status, admin_processed_at: new Date().toISOString() })
				.eq('id', row.id);
			if (error) {
				toast.error('Kon status niet bijwerken');
				throw error;
			}
			toast.success('Status bijgewerkt');
			setSelected(null);
			void load();
		},
		[load, setSelected],
	);

	const convert = useCallback(
		(row: TrialLessonRow) => {
			const convertSearchParams = buildTrialLessonConvertSearchParams(buildTrialLessonConvertParams(row));
			params.navigate(`/agreements/new?${convertSearchParams.toString()}`);
		},
		[params.navigate],
	);

	const columns = buildTrialLessonsColumns();

	return {
		rows,
		loading,
		openSchedule,
		setOpenSchedule,
		selected,
		setSelected,
		setStatus,
		convert,
		load,
		columns,
	};
}
