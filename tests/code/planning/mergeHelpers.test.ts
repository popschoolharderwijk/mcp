import { describe, expect, it } from 'bun:test';
import {
	archiveDayDate,
	archiveDaysThroughDate,
	buildPlanningFile,
	parseArchiveFile,
	parseSettingsFile,
	planningFromArchiveDay,
	toArchiveDay,
	upsertArchiveDay,
} from '../../../planning/mergeHelpers';
import type { PlanningTask } from '../../../planning/parseHelpers';

const tasks: PlanningTask[] = [
	{
		idShort: 1,
		name: 'A',
		hours: 4,
		listName: '1.7.0 (Proeflessen etc)',
		milestoneId: '1.7.0',
		closed: false,
	},
	{
		idShort: 2,
		name: 'B',
		hours: 2,
		listName: '1.7.0 (Proeflessen etc)',
		milestoneId: '1.7.0',
		closed: true,
	},
	{
		idShort: 3,
		name: 'C',
		hours: null,
		listName: 'Backlog',
		milestoneId: null,
		closed: false,
	},
	{
		idShort: 4,
		name: 'Ignored',
		hours: 8,
		listName: 'Vragen:',
		milestoneId: null,
		closed: false,
	},
];

describe('parseSettingsFile', () => {
	it('requires a positive hoursPerWeek', () => {
		expect(() => parseSettingsFile({ hoursPerWeek: 0, milestones: [] })).toThrow(
			'settings.json hoursPerWeek must be a positive number',
		);
	});

	it('requires id and date on each milestone', () => {
		expect(() => parseSettingsFile({ hoursPerWeek: 8, milestones: [{ id: '1.0.0' }] })).toThrow(
			'Each milestone requires id and date strings',
		);
	});

	it('rejects listMilestones that point at unknown milestone ids', () => {
		expect(() =>
			parseSettingsFile({
				hoursPerWeek: 8,
				burndownEnd: 'release',
				bugs: 'Bugs / requests',
				listMilestones: { 'Release backlog': 'missing' },
				milestones: [{ id: 'release', date: '2027-03-31' }],
			}),
		).toThrow('settings.json listMilestones["Release backlog"] references unknown milestone "missing"');
	});

	it('rejects burndownEnd that is missing or unknown', () => {
		expect(() =>
			parseSettingsFile({
				hoursPerWeek: 8,
				bugs: 'Bugs / requests',
				milestones: [{ id: 'test', date: '2027-03-14' }],
			}),
		).toThrow('settings.json burndownEnd must be a milestone id string');
		expect(() =>
			parseSettingsFile({
				hoursPerWeek: 8,
				burndownEnd: 'release',
				bugs: 'Bugs / requests',
				milestones: [{ id: 'test', date: '2027-03-14' }],
			}),
		).toThrow('settings.json burndownEnd references unknown milestone "release"');
	});

	it('defaults burndown/hidden flags and rejects non-boolean values', () => {
		const settings = parseSettingsFile({
			hoursPerWeek: 8,
			burndownEnd: 'test',
			bugs: 'Bugs / requests',
			milestones: [
				{ id: '1.7.0', date: '2026-12-08' },
				{ id: 'test', date: '2027-02-01', burndown: false },
				{ id: '1.6.0', date: '2026-11-24', hidden: true },
			],
		});
		expect(settings.backlogList).toBeNull();
		expect(settings.bugsList).toBe('Bugs / requests');
		expect(settings.burndownEnd).toBe('test');
		expect(
			settings.milestones.map((milestone) => ({
				id: milestone.id,
				burndown: milestone.burndown,
				hidden: milestone.hidden,
			})),
		).toEqual([
			{ id: '1.7.0', burndown: true, hidden: false },
			{ id: 'test', burndown: false, hidden: false },
			{ id: '1.6.0', burndown: true, hidden: true },
		]);
		expect(() =>
			parseSettingsFile({
				hoursPerWeek: 8,
				burndownEnd: '1.7.0',
				bugs: 'Bugs / requests',
				milestones: [{ id: '1.7.0', date: '2026-12-08', burndown: 'yes' }],
			}),
		).toThrow('settings.json milestone "1.7.0" burndown must be a boolean');
		expect(() =>
			parseSettingsFile({
				hoursPerWeek: 8,
				burndownEnd: '1.7.0',
				bugs: 'Bugs / requests',
				milestones: [{ id: '1.7.0', date: '2026-12-08', hidden: 1 }],
			}),
		).toThrow('settings.json milestone "1.7.0" hidden must be a boolean');
	});

	it('requires bugs and rejects empty list names', () => {
		expect(() =>
			parseSettingsFile({
				hoursPerWeek: 8,
				burndownEnd: '1.7.0',
				milestones: [{ id: '1.7.0', date: '2026-12-08' }],
			}),
		).toThrow('settings.json bugs must be a non-empty Trello list name string');
		expect(() =>
			parseSettingsFile({
				hoursPerWeek: 8,
				burndownEnd: '1.7.0',
				bugs: '',
				milestones: [{ id: '1.7.0', date: '2026-12-08' }],
			}),
		).toThrow('settings.json bugs must be a non-empty Trello list name string');
		expect(() =>
			parseSettingsFile({
				hoursPerWeek: 8,
				burndownEnd: '1.7.0',
				bugs: 'Bugs / requests',
				backlog: '',
				milestones: [{ id: '1.7.0', date: '2026-12-08' }],
			}),
		).toThrow('settings.json backlog must be a non-empty Trello list name string');
	});
});

describe('buildPlanningFile', () => {
	it('uses settings label for listMilestones instead of Trello list names', () => {
		const { planning } = buildPlanningFile({
			tasks: [
				{
					idShort: 11,
					name: 'Backlog item',
					hours: 3,
					listName: 'Release backlog',
					milestoneId: 'release',
					closed: false,
				},
				{
					idShort: 12,
					name: 'Extra release work',
					hours: 2,
					listName: 'Release polish',
					milestoneId: 'release',
					closed: false,
				},
			],
			milestoneDates: [{ id: 'release', date: '2027-03-31', label: 'Release', burndown: true, hidden: false }],
			backlogList: null,
			bugsList: 'Bugs / requests',
			generatedAt: '2026-12-01T12:00:00.000Z',
		});

		expect(planning.milestones).toEqual([
			{
				id: 'release',
				list: 'Release',
				date: '2027-03-31',
				burndown: true,
				hidden: false,
				hours: { open: 5, total: 5 },
				tasks: { open: 2, total: 2, missing: 0 },
			},
		]);
		expect(planning.backlog).toBeNull();
		expect(planning.bugs).toEqual({
			hours: { open: 0, total: 0 },
			tasks: { open: 0, total: 0, missing: 0 },
		});
	});

	it('keeps only milestones, backlog, and bugs; ignoring other open lists', () => {
		const { planning, warnings } = buildPlanningFile({
			tasks: [
				...tasks,
				{
					idShort: 5,
					name: 'Bug',
					hours: 1,
					listName: 'Bugs / requests',
					milestoneId: null,
					closed: false,
				},
			],
			milestoneDates: [
				{ id: '1.7.0', date: '2026-12-20', burndown: true, hidden: false },
				{ id: '9.9.9', date: '2030-01-01', burndown: true, hidden: false },
			],
			backlogList: 'Backlog',
			bugsList: 'Bugs / requests',
			generatedAt: '2026-12-01T12:00:00.000Z',
		});

		expect(planning.tasks).toEqual([
			tasks[0],
			tasks[1],
			tasks[2],
			{
				idShort: 5,
				name: 'Bug',
				hours: 1,
				listName: 'Bugs / requests',
				milestoneId: null,
				closed: false,
			},
		]);
		expect(planning.milestones).toEqual([
			{
				id: '1.7.0',
				list: '1.7.0',
				date: '2026-12-20',
				burndown: true,
				hidden: false,
				hours: { open: 4, total: 6 },
				tasks: { open: 1, total: 2, missing: 0 },
			},
			{
				id: '9.9.9',
				list: '9.9.9',
				date: '2030-01-01',
				burndown: true,
				hidden: false,
				hours: { open: 0, total: 0 },
				tasks: { open: 0, total: 0, missing: 0 },
			},
		]);
		expect(planning.backlog).toEqual({
			hours: { open: 0, total: 0 },
			tasks: { open: 1, total: 1, missing: 1 },
		});
		expect(planning.bugs).toEqual({
			hours: { open: 1, total: 1 },
			tasks: { open: 1, total: 1, missing: 0 },
		});
		expect(warnings).toEqual(['settings.json id 9.9.9 has no matching open Trello list']);
	});

	it('warns when configured backlog/bugs lists are missing', () => {
		const { planning, warnings } = buildPlanningFile({
			tasks: tasks.slice(0, 1),
			milestoneDates: [{ id: '1.7.0', date: '2026-12-20', burndown: true, hidden: false }],
			backlogList: 'Missing backlog',
			bugsList: 'Missing bugs',
			generatedAt: '2026-12-01T12:00:00.000Z',
		});
		expect(planning.backlog).toBeNull();
		expect(planning.bugs).toEqual({
			hours: { open: 0, total: 0 },
			tasks: { open: 0, total: 0, missing: 0 },
		});
		expect(warnings).toEqual([
			'settings.json backlog "Missing backlog" has no matching open Trello list',
			'settings.json bugs "Missing bugs" has no matching open Trello list',
		]);
	});

	it('does not treat closed cards without hours as missing estimates', () => {
		const { planning } = buildPlanningFile({
			tasks: [
				{
					idShort: 20,
					name: 'Done no label',
					hours: null,
					listName: 'Release backlog',
					milestoneId: 'release',
					closed: true,
				},
				{
					idShort: 21,
					name: 'Open no label',
					hours: null,
					listName: 'Release backlog',
					milestoneId: 'release',
					closed: false,
				},
				{
					idShort: 22,
					name: 'Done with label',
					hours: 3,
					listName: 'Release backlog',
					milestoneId: 'release',
					closed: true,
				},
			],
			milestoneDates: [{ id: 'release', date: '2027-03-31', label: 'Release', burndown: true, hidden: false }],
			backlogList: null,
			bugsList: 'Bugs / requests',
			generatedAt: '2026-12-01T12:00:00.000Z',
		});

		expect(planning.milestones).toEqual([
			{
				id: 'release',
				list: 'Release',
				date: '2027-03-31',
				burndown: true,
				hidden: false,
				hours: { open: 0, total: 3 },
				tasks: { open: 1, total: 3, missing: 1 },
			},
		]);
	});
});

describe('archive days', () => {
	it('omits settings flags, upserts same UTC day, and truncates by date', () => {
		const { planning } = buildPlanningFile({
			tasks,
			milestoneDates: [{ id: '1.7.0', date: '2026-12-20', burndown: true, hidden: false }],
			backlogList: 'Backlog',
			bugsList: 'Bugs / requests',
			generatedAt: '2026-11-30T15:00:00.000Z',
		});
		const archived = toArchiveDay({
			planning,
			hoursPerWeek: 8,
		});
		expect(archived.backlog).toEqual({
			hours: { open: 0, total: 0 },
			tasks: { open: 1, total: 1, missing: 1 },
		});
		expect(archived.bugs).toEqual({
			hours: { open: 0, total: 0 },
			tasks: { open: 0, total: 0, missing: 0 },
		});
		expect(archived.milestones[0]).toEqual({
			id: '1.7.0',
			date: '2026-12-20',
			hours: { open: 4, total: 6 },
			tasks: { open: 1, total: 2, missing: 0 },
		});
		expect('list' in (archived.milestones[0] ?? {})).toBe(false);
		expect('burndown' in (archived.milestones[0] ?? {})).toBe(false);
		expect(
			planningFromArchiveDay(archived, [{ id: '1.7.0', label: 'Proeflessen', burndown: true, hidden: false }])
				.milestones[0]?.list,
		).toBe('Proeflessen');

		const first = upsertArchiveDay({ days: [] }, archived);
		const sameDay = upsertArchiveDay(first, {
			...archived,
			hoursPerWeek: 10,
			at: '2026-11-30T18:00:00.000Z',
		});
		const nextDay = upsertArchiveDay(
			sameDay,
			toArchiveDay({
				planning: { ...planning, generatedAt: '2026-12-01T15:00:00.000Z' },
				hoursPerWeek: 12,
			}),
		);

		expect(sameDay.days).toHaveLength(1);
		expect(sameDay.days[0]?.hoursPerWeek).toBe(10);
		expect(sameDay.days[0]?.at).toBe('2026-11-30T18:00:00.000Z');
		expect(nextDay.days.map((day) => archiveDayDate(day))).toEqual(['2026-11-30', '2026-12-01']);
		expect(archiveDaysThroughDate(nextDay, '2026-11-30').days.map((day) => archiveDayDate(day))).toEqual([
			'2026-11-30',
		]);
	});

	it('rejects invalid archive payloads', () => {
		expect(parseArchiveFile(null)).toEqual({ days: [] });
		expect(() => parseArchiveFile({})).toThrow('archive.json must contain days[]');
		expect(() =>
			parseArchiveFile({
				days: [{ at: '2026-12-01T12:00:00.000Z', hoursPerWeek: 8 }],
			}),
		).toThrow('Invalid archive day');

		const { planning } = buildPlanningFile({
			tasks,
			milestoneDates: [{ id: '1.7.0', date: '2026-12-20', burndown: true, hidden: false }],
			backlogList: 'Backlog',
			bugsList: 'Bugs / requests',
			generatedAt: '2026-12-01T15:00:00.000Z',
		});
		const archived = toArchiveDay({
			planning,
			hoursPerWeek: 8,
		});
		expect(() =>
			parseArchiveFile({
				days: [{ ...archived, hoursPerWeek: 0 }],
			}),
		).toThrow('Invalid archive day');
		expect(() =>
			parseArchiveFile({
				days: [
					{
						...archived,
						milestones: [
							{
								id: 17,
								date: '2026-12-20',
								hours: { open: 4, total: 4 },
								tasks: { open: 1, total: 1, missing: 0 },
							},
						],
					},
				],
			}),
		).toThrow('Invalid archive day');
	});
});
