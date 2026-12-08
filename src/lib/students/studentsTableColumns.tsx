import type { NavigateFunction } from 'react-router-dom';
import { ActiveStatusIndicator } from '@/components/ui/active-status-indicator';
import type { DataTableColumn } from '@/components/ui/data-table';
import { LessonTypeBadgeList } from '@/components/ui/lesson-type-badge-list';
import { UserDisplayStatic } from '@/components/ui/user-display';
import { formatAgeFromDateOfBirth } from '@/lib/date/date-format';
import { getDisplayName } from '@/lib/display-name';
import { getFrequencyLabel } from '@/lib/frequencies';
import { collectMyStudentLessonTypes } from '@/lib/students/myStudentsPageHelpers';
import { buildStudentDetailPath } from '@/lib/students/studentDetailTabsHelpers';
import type { StudentWithAgreements } from '@/types/students';

const STUDENT_SORT_COLUMNS: Record<string, string> = {
	student: 'name',
	phone_number: 'phone_number',
	status: 'status',
	agreements: 'agreements',
};

export function mapStudentSortColumn(sortColumn: string | null): string {
	if (!sortColumn) return 'name';
	return STUDENT_SORT_COLUMNS[sortColumn] ?? 'name';
}

function renderStudentIdentity(student: StudentWithAgreements) {
	return <UserDisplayStatic profile={student} showEmail />;
}

function renderStudentPhone(student: StudentWithAgreements) {
	return <span className="text-muted-foreground">{student.phone_number || '-'}</span>;
}

function renderStudentAge(student: StudentWithAgreements) {
	return <span className="text-muted-foreground">{formatAgeFromDateOfBirth(student.date_of_birth)}</span>;
}

function renderMyStudentLessonTypes(student: StudentWithAgreements) {
	return (
		<LessonTypeBadgeList lessonTypes={collectMyStudentLessonTypes(student).map(({ id, name }) => ({ id, name }))} />
	);
}

function renderStudentAgreements(student: StudentWithAgreements) {
	return (
		<LessonTypeBadgeList
			lessonTypes={student.agreements.map((agreement) => ({
				id: agreement.lesson_type.id,
				name: agreement.lesson_type.name,
				meta: `${getFrequencyLabel(agreement.frequency)} · ${getDisplayName(agreement.teacher)}`,
				inactive: !agreement.is_active,
			}))}
		/>
	);
}

export function buildStudentColumns(navigate: NavigateFunction): DataTableColumn<StudentWithAgreements>[] {
	return [
		{
			key: 'student',
			label: 'Leerling',
			sortable: true,
			// Under table-fixed, no width class absorbs leftover space for name + email.
			className: 'min-w-0',
			render: renderStudentIdentity,
		},
		{
			key: 'phone_number',
			label: 'Telefoon',
			sortable: true,
			render: renderStudentPhone,
			className: 'text-muted-foreground w-36',
		},
		{
			key: 'status',
			label: 'Status',
			sortable: true,
			render: (s) => <ActiveStatusIndicator active={s.active_agreements_count > 0} />,
			className: 'w-24',
		},
		{
			key: 'agreements',
			label: 'Overeenkomsten',
			sortable: true,
			className: 'w-[42%] min-w-0',
			render: (s) => {
				if (s.agreements.length === 0) {
					return renderStudentAgreements(s);
				}
				return (
					<button
						type="button"
						onClick={(e) => {
							e.stopPropagation();
							navigate(buildStudentDetailPath(s.user_id, 'agreements'));
						}}
						onKeyDown={(e) => {
							if (e.key === 'Enter' || e.key === ' ') {
								e.stopPropagation();
							}
						}}
						className="block w-full min-w-0 text-left outline-offset-[-2px] hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						{renderStudentAgreements(s)}
					</button>
				);
			},
		},
	];
}

export function buildMyStudentColumns(): DataTableColumn<StudentWithAgreements>[] {
	return [
		{
			key: 'student',
			label: 'Leerling',
			sortable: false,
			className: 'min-w-0',
			render: renderStudentIdentity,
		},
		{
			key: 'lesson_types',
			label: 'Lestypen',
			sortable: false,
			className: 'w-[28%] min-w-0',
			render: renderMyStudentLessonTypes,
		},
		{
			key: 'phone_number',
			label: 'Telefoon',
			sortable: false,
			render: renderStudentPhone,
			className: 'text-muted-foreground w-36',
		},
		{
			key: 'age',
			label: 'Leeftijd',
			sortable: false,
			render: renderStudentAge,
			className: 'text-muted-foreground w-20',
		},
	];
}
