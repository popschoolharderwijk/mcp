import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { LuPlus } from 'react-icons/lu';
import { Navigate, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ActiveStatusIndicator } from '@/components/ui/active-status-indicator';
import { Button } from '@/components/ui/button';
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { NavPageShell } from '@/components/ui/nav-page-shell';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import {
	formatLessonFormAgeRange,
	formatLessonFormParticipants,
	formatLessonFormPaymentMode,
	formatLessonFormPlanning,
} from '@/lib/lesson-forms/lessonFormDisplayHelpers';
import type { LessonFormRow } from '@/types/lesson-agreements';

type LessonFormListItem = LessonFormRow & {
	linked_subject_count: number;
	option_count: number;
};

function countByLessonFormId(rows: Array<{ lesson_form_id: string }> | null): Map<string, number> {
	const counts = new Map<string, number>();
	for (const row of rows ?? []) {
		counts.set(row.lesson_form_id, (counts.get(row.lesson_form_id) ?? 0) + 1);
	}
	return counts;
}

function firstQueryError(errors: Array<{ message: string } | null>): string | null {
	for (const error of errors) {
		if (error) return error.message;
	}
	return null;
}

export async function fetchLessonFormsWithCounts(
	client: SupabaseClient,
): Promise<{ lessonForms: LessonFormListItem[]; error: string | null }> {
	const [formsResult, linksResult, optionsResult] = await Promise.all([
		client.from('lesson_forms').select('*').order('name'),
		client.from('lesson_type_lesson_forms').select('lesson_form_id'),
		client.from('lesson_form_options').select('lesson_form_id'),
	]);
	const error = firstQueryError([formsResult.error, linksResult.error, optionsResult.error]);
	if (error) return { lessonForms: [], error };

	const linkCounts = countByLessonFormId(linksResult.data);
	const optionCounts = countByLessonFormId(optionsResult.data);

	return {
		lessonForms: (formsResult.data ?? []).map((form) => ({
			...form,
			linked_subject_count: linkCounts.get(form.id) ?? 0,
			option_count: optionCounts.get(form.id) ?? 0,
		})),
		error: null,
	};
}

function lessonFormDeleteDescription(form: LessonFormListItem | null): string {
	if (!form) return '';
	return `Weet je zeker dat je ${form.name} wilt verwijderen?`;
}

export default function LessonForms() {
	const navigate = useNavigate();
	const { isAdmin, isSiteAdmin, isLoading: authLoading } = useAuth();
	const hasAccess = isAdmin || isSiteAdmin;
	const [lessonForms, setLessonForms] = useState<LessonFormListItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [searchQuery, setSearchQuery] = useState('');
	const [formToDelete, setFormToDelete] = useState<LessonFormListItem | null>(null);

	const loadLessonForms = useCallback(async () => {
		setLoading(true);
		const result = await fetchLessonFormsWithCounts(supabase);
		if (result.error) {
			toast.error('Fout bij laden lesvormen');
			setLessonForms([]);
		} else {
			setLessonForms(result.lessonForms);
		}
		setLoading(false);
	}, []);

	useEffect(() => {
		if (authLoading || !hasAccess) return;
		void loadLessonForms();
	}, [authLoading, hasAccess, loadLessonForms]);

	const columns = useMemo<DataTableColumn<LessonFormListItem>[]>(
		() => [
			{
				key: 'name',
				label: 'Naam',
				sortable: true,
				sortValue: (form) => form.name.toLowerCase(),
				render: (form) => <span className="font-medium">{form.name}</span>,
			},
			{
				key: 'summary',
				label: 'Betaling & planning',
				sortable: true,
				sortValue: (form) => `${form.payment_mode}-${form.event_mode}`,
				render: (form) =>
					`${formatLessonFormPaymentMode(form.payment_mode)} · ${formatLessonFormPlanning(form.event_mode, form.series_lesson_count)}`,
			},
			{
				key: 'participants',
				label: 'Deelnemers',
				sortable: true,
				sortValue: (form) => form.max_participants,
				render: (form) => formatLessonFormParticipants(form.min_participants, form.max_participants),
			},
			{
				key: 'age',
				label: 'Leeftijd',
				sortable: true,
				sortValue: (form) => form.min_age ?? -1,
				render: (form) => formatLessonFormAgeRange(form.min_age, form.max_age),
			},
			{
				key: 'linked_subject_count',
				label: 'Vakken',
				sortable: true,
				sortValue: (form) => form.linked_subject_count,
				render: (form) => form.linked_subject_count,
			},
			{
				key: 'option_count',
				label: 'Opties',
				sortable: true,
				sortValue: (form) => form.option_count,
				render: (form) => form.option_count,
			},
			{
				key: 'status',
				label: 'Status',
				sortable: true,
				sortValue: (form) => (form.is_active ? 1 : 0),
				render: (form) => <ActiveStatusIndicator active={form.is_active} />,
			},
		],
		[],
	);

	const confirmDelete = async () => {
		if (!formToDelete) return;
		const { error } = await supabase.from('lesson_forms').delete().eq('id', formToDelete.id);
		if (error) {
			toast.error('Verwijderen mislukt', { description: error.message });
			throw error;
		}
		toast.success('Lesvorm verwijderd');
		setLessonForms((current) => current.filter((form) => form.id !== formToDelete.id));
	};

	if (authLoading) return <PageSkeleton variant="header-and-cards" />;
	if (!hasAccess) return <Navigate to="/" replace />;

	return (
		<div>
			<NavPageShell
				item="lessonForms"
				actions={
					<Button onClick={() => navigate('/lesson-forms/new')}>
						<LuPlus className="mr-2 h-4 w-4" />
						Lesvorm toevoegen
					</Button>
				}
			>
				<DataTable
					data={lessonForms}
					columns={columns}
					searchQuery={searchQuery}
					onSearchChange={setSearchQuery}
					searchFields={[(form) => form.name]}
					loading={loading}
					getRowKey={(form) => form.id}
					emptyMessage="Geen lesvormen gevonden"
					initialSortColumn="name"
					initialSortDirection="asc"
					rowActions={{
						onEdit: (form) => navigate(`/lesson-forms/${form.id}`),
						onDelete: (form) => setFormToDelete(form),
					}}
				/>
			</NavPageShell>
			<ConfirmDeleteDialog
				open={formToDelete !== null}
				onOpenChange={(open) => {
					if (!open) setFormToDelete(null);
				}}
				title="Lesvorm verwijderen"
				description={lessonFormDeleteDescription(formToDelete)}
				onConfirm={confirmDelete}
			/>
		</div>
	);
}
