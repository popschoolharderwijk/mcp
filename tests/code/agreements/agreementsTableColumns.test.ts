import { describe, expect, it } from 'bun:test';
import { NAV_DESCRIPTIONS } from '../../../src/config/nav-items';
import {
	buildAgreementColumns,
	resolveAgreementsPageDescription,
	resolveAgreementsPageOmittedPersonColumns,
	resolveOmittedAgreementPersonColumns,
} from '../../../src/lib/agreements/agreementsTableColumns';

describe('buildAgreementColumns', () => {
	it('returns all columns when nothing is omitted', () => {
		expect(buildAgreementColumns().map((column) => column.key)).toEqual([
			'student',
			'teacher',
			'lesson_type',
			'lesson',
			'start_date',
			'end_date',
			'subscription_status',
			'created_at',
		]);
	});

	it('omits the student column for a student-scoped table and lets teacher absorb the free width', () => {
		const columns = buildAgreementColumns(resolveOmittedAgreementPersonColumns({ studentUserId: 's-1' }));
		expect(columns.map((column) => column.key)).toEqual([
			'teacher',
			'lesson_type',
			'lesson',
			'start_date',
			'end_date',
			'subscription_status',
			'created_at',
		]);
		expect(columns.find((column) => column.key === 'teacher')?.className).toBeUndefined();
		expect(columns.find((column) => column.key === 'lesson_type')?.className).toBe('w-[10%]');
	});

	it('omits the teacher column for a teacher-scoped table and lets student absorb the free width', () => {
		const columns = buildAgreementColumns(resolveOmittedAgreementPersonColumns({ teacherUserId: 't-1' }));
		expect(columns.map((column) => column.key)).toEqual([
			'student',
			'lesson_type',
			'lesson',
			'start_date',
			'end_date',
			'subscription_status',
			'created_at',
		]);
		expect(columns.find((column) => column.key === 'student')?.className).toBeUndefined();
	});
});

describe('resolveAgreementsPageOmittedPersonColumns', () => {
	it('keeps both person columns for privileged viewers', () => {
		expect(
			resolveAgreementsPageOmittedPersonColumns({
				isPrivileged: true,
				isTeacher: true,
				userId: 'u-1',
				teacherUserId: 't-1',
			}),
		).toEqual([]);
	});

	it('hides the teacher column for a plain teacher and the student column for a student', () => {
		expect(
			resolveAgreementsPageOmittedPersonColumns({
				isPrivileged: false,
				isTeacher: true,
				userId: 'u-1',
				teacherUserId: 't-1',
			}),
		).toEqual(['teacher']);
		expect(
			resolveAgreementsPageOmittedPersonColumns({
				isPrivileged: false,
				isTeacher: false,
				userId: 's-1',
				teacherUserId: null,
			}),
		).toEqual(['student']);
	});
});

describe('resolveAgreementsPageDescription', () => {
	it('uses the staff nav blurb for privileged viewers and distinct blurbs for teacher vs student', () => {
		const staff = resolveAgreementsPageDescription({ isPrivileged: true, isTeacher: false });
		const teacher = resolveAgreementsPageDescription({ isPrivileged: false, isTeacher: true });
		const student = resolveAgreementsPageDescription({ isPrivileged: false, isTeacher: false });
		expect(staff).toBe(NAV_DESCRIPTIONS.agreements);
		expect(teacher).not.toBe(staff);
		expect(student).not.toBe(staff);
		expect(teacher).not.toBe(student);
	});
});
