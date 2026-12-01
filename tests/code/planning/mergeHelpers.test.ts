import { describe, expect, it } from 'bun:test';
import {
	buildPlanningFile,
	type HistoryFile,
	historyThroughDate,
	parseDashboardArchiveFile,
	parseHistoryFile,
	parseSettingsFile,
	toDashboardArchiveDay,
	upsertDashboardArchiveDay,
	upsertHistorySnapshot,
	utcDateString,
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
		expect(() => parseSettingsFile({ hoursPerWeek: 0, trackedLists: [], milestones: [] })).toThrow(
			'settings.json hoursPerWeek must be a positive number',
		);
	});

	it('requires id and date on each milestone', () => {
		expect(() => parseSettingsFile({ hoursPerWeek: 8, trackedLists: [], milestones: [{ id: '1.0.0' }] })).toThrow(
			'Each milestone requires id and date strings',
		);
	});

	it('rejects listMilestones that point at unknown milestone ids', () => {
		expect(() =>
			parseSettingsFile({
				hoursPerWeek: 8,
				trackedLists: [],
				listMilestones: { 'Release backlog': 'missing' },
				milestones: [{ id: 'release', date: '2027-03-31' }],
			}),
		).toThrow('settings.json listMilestones["Release backlog"] references unknown milestone "missing"');
	});

	it('defaults burndown/hidden flags and rejects non-boolean values', () => {
		const settings = parseSettingsFile({
			hoursPerWeek: 8,
			trackedLists: [],
			milestones: [
				{ id: '1.7.0', date: '2026-12-08' },
				{ id: 'test', date: '2027-02-01', burndown: false },
				{ id: '1.6.0', date: '2026-11-24', hidden: true },
			],
		});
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
				trackedLists: [],
				milestones: [{ id: '1.7.0', date: '2026-12-08', burndown: 'yes' }],
			}),
		).toThrow('settings.json milestone "1.7.0" burndown must be a boolean');
		expect(() =>
			parseSettingsFile({
				hoursPerWeek: 8,
				trackedLists: [],
				milestones: [{ id: '1.7.0', date: '2026-12-08', hidden: 1 }],
			}),
		).toThrow('settings.json milestone "1.7.0" hidden must be a boolean');
	});
});

describe('buildPlanningFile', () => {
	it('uses settings label for multi-list milestones instead of joined Trello names', () => {
		const { planning } = buildPlanningFile({
			tasks: [
				{
					idShort: 10,
					name: 'Bug',
					hours: 2,
					listName: 'Bugs / requests',
					milestoneId: 'release',
					closed: false,
				},
				{
					idShort: 11,
					name: 'Backlog item',
					hours: 3,
					listName: 'Release backlog',
					milestoneId: 'release',
					closed: false,
				},
			],
			milestoneDates: [{ id: 'release', date: '2027-03-31', label: 'Release', burndown: true, hidden: false }],
			trackedLists: [],
			generatedAt: '2026-12-01T12:00:00.000Z',
			source: 'trello.json',
		});

		expect(planning.milestones).toEqual([
			{
				id: 'release',
				listName: 'Release',
				date: '2027-03-31',
				burndown: true,
				hidden: false,
				totalHours: 5,
				remainingHours: 5,
				doneHours: 0,
				taskCount: 2,
				missingHoursCount: 0,
			},
		]);
	});

	it('keeps only milestones and tracked lists, ignoring other open lists', () => {
		const { planning, warnings } = buildPlanningFile({
			tasks,
			milestoneDates: [
				{ id: '1.7.0', date: '2026-12-20', burndown: true, hidden: false },
				{ id: '9.9.9', date: '2030-01-01', burndown: true, hidden: false },
			],
			trackedLists: ['Backlog', 'Missing list'],
			generatedAt: '2026-12-01T12:00:00.000Z',
			source: 'trello.json',
		});

		expect(planning.tasks).toEqual([tasks[0], tasks[1], tasks[2]]);
		expect(planning.milestones).toEqual([
			{
				id: '1.7.0',
				listName: '1.7.0',
				date: '2026-12-20',
				burndown: true,
				hidden: false,
				totalHours: 6,
				remainingHours: 4,
				doneHours: 2,
				taskCount: 2,
				missingHoursCount: 0,
			},
			{
				id: '9.9.9',
				listName: '9.9.9',
				date: '2030-01-01',
				burndown: true,
				hidden: false,
				totalHours: 0,
				remainingHours: 0,
				doneHours: 0,
				taskCount: 0,
				missingHoursCount: 0,
			},
		]);
		expect(planning.trackedLists).toEqual([
			{
				listName: 'Backlog',
				totalHours: 0,
				remainingHours: 0,
				doneHours: 0,
				taskCount: 1,
				missingHoursCount: 1,
			},
		]);
		expect(planning.totals).toEqual({
			totalHours: 6,
			remainingHours: 4,
			doneHours: 2,
			missingHoursCount: 0,
		});
		expect(warnings).toEqual([
			'settings.json id 9.9.9 has no matching open Trello list',
			'trackedLists entry "Missing list" has no matching open Trello list',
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
			trackedLists: [],
			generatedAt: '2026-12-01T12:00:00.000Z',
			source: 'trello.json',
		});

		expect(planning.milestones).toEqual([
			{
				id: 'release',
				listName: 'Release',
				date: '2027-03-31',
				burndown: true,
				hidden: false,
				totalHours: 3,
				remainingHours: 0,
				doneHours: 3,
				taskCount: 3,
				missingHoursCount: 1,
			},
		]);
		expect(planning.totals).toEqual({
			totalHours: 3,
			remainingHours: 0,
			doneHours: 3,
			missingHoursCount: 1,
		});
	});
});

describe('parseHistoryFile', () => {
	it('returns an empty history for null or undefined input', () => {
		expect(parseHistoryFile(null)).toEqual({ snapshots: [] });
		expect(parseHistoryFile(undefined)).toEqual({ snapshots: [] });
	});

	it('rejects history files without snapshots[]', () => {
		expect(() => parseHistoryFile({})).toThrow('history.json must contain snapshots[]');
		expect(() => parseHistoryFile({ snapshots: 'nope' })).toThrow('history.json must contain snapshots[]');
	});

	it('rejects invalid snapshot rows and byMilestone entries', () => {
		expect(() =>
			parseHistoryFile({
				snapshots: [{ date: '2026-12-01', remainingHours: 1, doneHours: 0, totalHours: 1 }],
			}),
		).toThrow('Invalid history snapshot');
		expect(() =>
			parseHistoryFile({
				snapshots: [
					{
						date: '2026-12-01',
						remainingHours: 1,
						doneHours: 0,
						totalHours: 1,
						byMilestone: { '1.7.0': { remainingHours: 1 } },
					},
				],
			}),
		).toThrow('Invalid byMilestone entry for 1.7.0');
	});

	it('parses a valid snapshot list', () => {
		expect(
			parseHistoryFile({
				snapshots: [
					{
						date: '2026-12-01',
						remainingHours: 10,
						doneHours: 2,
						totalHours: 12,
						byMilestone: { '1.7.0': { remainingHours: 8, doneHours: 2 } },
					},
				],
			}),
		).toEqual({
			snapshots: [
				{
					date: '2026-12-01',
					remainingHours: 10,
					doneHours: 2,
					totalHours: 12,
					byMilestone: { '1.7.0': { remainingHours: 8, doneHours: 2 } },
				},
			],
		});
	});
});

describe('upsertHistorySnapshot', () => {
	it('replaces an existing snapshot on the same UTC date', () => {
		const existing: HistoryFile = {
			snapshots: [
				{
					date: '2026-11-30',
					remainingHours: 10,
					doneHours: 1,
					totalHours: 11,
					byMilestone: {},
				},
				{
					date: '2026-12-01',
					remainingHours: 9,
					doneHours: 2,
					totalHours: 11,
					byMilestone: { '1.7.0': { remainingHours: 9, doneHours: 2 } },
				},
			],
		};

		const { planning } = buildPlanningFile({
			tasks,
			milestoneDates: [{ id: '1.7.0', date: '2026-12-20', burndown: true, hidden: false }],
			trackedLists: ['Backlog'],
			generatedAt: '2026-12-01T15:00:00.000Z',
			source: 'trello.json',
		});

		const next = upsertHistorySnapshot(existing, planning, utcDateString(planning.generatedAt));

		expect(next.snapshots).toEqual([
			{
				date: '2026-11-30',
				remainingHours: 10,
				doneHours: 1,
				totalHours: 11,
				byMilestone: {},
			},
			{
				date: '2026-12-01',
				remainingHours: 4,
				doneHours: 2,
				totalHours: 6,
				byMilestone: { '1.7.0': { remainingHours: 4, doneHours: 2 } },
			},
		]);
	});
});

describe('dashboard archive days', () => {
	it('stores aggregates only and replaces the same UTC date', () => {
		const { planning } = buildPlanningFile({
			tasks,
			milestoneDates: [{ id: '1.7.0', date: '2026-12-20', burndown: true, hidden: false }],
			trackedLists: ['Backlog'],
			generatedAt: '2026-12-01T15:00:00.000Z',
			source: 'trello.json',
		});
		const archived = toDashboardArchiveDay({
			planning,
			hoursPerWeek: 8,
			date: '2026-11-30',
		});
		expect(Object.keys(archived).sort()).toEqual([
			'date',
			'generatedAt',
			'hoursPerWeek',
			'milestones',
			'source',
			'totals',
			'trackedLists',
		]);
		expect(archived.totals.remainingHours).toBe(4);

		const first = upsertDashboardArchiveDay({ days: [] }, archived);
		const sameDay = upsertDashboardArchiveDay(first, {
			...archived,
			hoursPerWeek: 10,
			generatedAt: '2026-11-30T18:00:00.000Z',
		});
		const nextDay = upsertDashboardArchiveDay(
			sameDay,
			toDashboardArchiveDay({ planning, hoursPerWeek: 12, date: '2026-12-01' }),
		);

		expect(sameDay.days).toHaveLength(1);
		expect(sameDay.days[0]?.hoursPerWeek).toBe(10);
		expect(sameDay.days[0]?.generatedAt).toBe('2026-11-30T18:00:00.000Z');
		expect(nextDay.days.map((day) => day.date)).toEqual(['2026-11-30', '2026-12-01']);
		expect(
			historyThroughDate(
				{
					snapshots: [
						{
							date: '2026-11-30',
							remainingHours: 10,
							doneHours: 1,
							totalHours: 11,
							byMilestone: {},
						},
						{
							date: '2026-12-01',
							remainingHours: 4,
							doneHours: 2,
							totalHours: 6,
							byMilestone: {},
						},
					],
				},
				'2026-11-30',
			).snapshots,
		).toEqual([
			{
				date: '2026-11-30',
				remainingHours: 10,
				doneHours: 1,
				totalHours: 11,
				byMilestone: {},
			},
		]);
	});

	it('parses empty archives and rejects invalid day rows', () => {
		expect(parseDashboardArchiveFile(null)).toEqual({ days: [] });
		expect(() => parseDashboardArchiveFile({})).toThrow('archives.json must contain days[]');
		expect(() =>
			parseDashboardArchiveFile({
				days: [{ date: '2026-12-01', hoursPerWeek: 8, generatedAt: 'x' }],
			}),
		).toThrow('Invalid dashboard archive day');
	});

	it('round-trips a valid archive day and rejects zero hoursPerWeek', () => {
		const { planning } = buildPlanningFile({
			tasks,
			milestoneDates: [{ id: '1.7.0', date: '2026-12-20', burndown: true, hidden: false }],
			trackedLists: ['Backlog'],
			generatedAt: '2026-12-01T15:00:00.000Z',
			source: 'trello.json',
		});
		const archived = toDashboardArchiveDay({
			planning,
			hoursPerWeek: 8,
			date: '2026-12-01',
		});
		expect(parseDashboardArchiveFile({ days: [archived] })).toEqual({ days: [archived] });
		expect(() =>
			parseDashboardArchiveFile({
				days: [{ ...archived, hoursPerWeek: 0 }],
			}),
		).toThrow('Invalid dashboard archive day');
	});

	it('rejects archive days with a malformed milestone', () => {
		const { planning } = buildPlanningFile({
			tasks,
			milestoneDates: [{ id: '1.7.0', date: '2026-12-20', burndown: true, hidden: false }],
			trackedLists: ['Backlog'],
			generatedAt: '2026-12-01T15:00:00.000Z',
			source: 'trello.json',
		});
		const archived = toDashboardArchiveDay({
			planning,
			hoursPerWeek: 8,
			date: '2026-12-01',
		});
		expect(() =>
			parseDashboardArchiveFile({
				days: [
					{
						...archived,
						milestones: [
							{
								id: 17,
								listName: '1.7.0',
								date: '2026-12-20',
								burndown: true,
								hidden: false,
								totalHours: 4,
								remainingHours: 4,
								doneHours: 0,
								taskCount: 1,
								missingHoursCount: 0,
							},
						],
					},
				],
			}),
		).toThrow('Invalid dashboard archive day');
	});
});
