import { describe, expect, it } from 'bun:test';
import {
	buildLessonAgreementTeacherName,
	buildLessonAgreementTitlePartyName,
	type LessonAgreementStudentInfo,
} from '../../../src/lib/agenda/enrichLessonAgreementHelpers';

const studentA = {
	user_id: 'stu-a',
	first_name: 'Anna',
	last_name: 'Bakker',
	email: 'anna@example.com',
	avatar_url: null,
	phone_number: null,
};

const studentB = {
	user_id: 'stu-b',
	first_name: 'Bram',
	last_name: 'Jansen',
	email: 'bram@example.com',
	avatar_url: null,
	phone_number: null,
};

const teacher = {
	user_id: 'tea-1',
	first_name: 'Piet',
	last_name: 'Docent',
	email: 'piet@example.com',
	avatar_url: null,
	phone_number: null,
};

const soloInfo: LessonAgreementStudentInfo = {
	hasMultipleStudents: false,
	studentName: 'Anna Bakker',
	studentUsers: [],
	user: studentA,
};

const duoInfo: LessonAgreementStudentInfo = {
	hasMultipleStudents: true,
	studentName: 'Anna Bakker & Bram Jansen',
	studentUsers: [studentA, studentB],
	user: undefined,
};

describe('buildLessonAgreementTeacherName', () => {
	it('returns the teacher display name when profile exists', () => {
		expect(buildLessonAgreementTeacherName(teacher)).toBe('Piet Docent');
	});

	it('returns a fallback label when profile is missing', () => {
		expect(buildLessonAgreementTeacherName(null)).toBe('Docent onbekend');
	});
});

describe('buildLessonAgreementTitlePartyName', () => {
	it('shows the student when the viewer is the teacher', () => {
		expect(
			buildLessonAgreementTitlePartyName({
				studentInfo: soloInfo,
				teacherName: 'Piet Docent',
				teacherUserId: 'tea-1',
				viewerUserId: 'tea-1',
			}),
		).toBe('Anna Bakker');
	});

	it('shows the teacher when the viewer is the student', () => {
		expect(
			buildLessonAgreementTitlePartyName({
				studentInfo: soloInfo,
				teacherName: 'Piet Docent',
				teacherUserId: 'tea-1',
				viewerUserId: 'stu-a',
			}),
		).toBe('Piet Docent');
	});

	it('shows first names only when the teacher views a multi-student class', () => {
		expect(
			buildLessonAgreementTitlePartyName({
				studentInfo: duoInfo,
				teacherName: 'Piet Docent',
				teacherUserId: 'tea-1',
				viewerUserId: 'tea-1',
			}),
		).toBe('Anna & Bram');
	});

	it('shows teacher and other student first names when a class student is viewing', () => {
		expect(
			buildLessonAgreementTitlePartyName({
				studentInfo: duoInfo,
				teacherName: 'Piet Docent',
				teacherUserId: 'tea-1',
				viewerUserId: 'stu-a',
			}),
		).toBe('Piet Docent & Bram');
	});

	it('falls back to student names when viewer is unknown', () => {
		expect(
			buildLessonAgreementTitlePartyName({
				studentInfo: soloInfo,
				teacherName: 'Piet Docent',
				teacherUserId: 'tea-1',
				viewerUserId: undefined,
			}),
		).toBe('Anna Bakker');
	});
});
