import { describe, expect, it } from 'bun:test';
import {
	buildBurndownMilestoneMarkers,
	buildCapacityBurndownPoints,
	buildChartBuckets,
	buildDashboardChartPayload,
	buildDashboardDayViews,
	buildMilestoneBurndownWindows,
	capacityRemainingAtDate,
	findBurndownEndDate,
} from '../../../planning/dashboardHelpers';
import type { ArchiveFile, PlanningFile } from '../../../planning/mergeHelpers';
import { toArchiveDay } from '../../../planning/mergeHelpers';

const emptyStats = {
	hours: { open: 0, total: 0 },
	tasks: { open: 0, total: 0, missing: 0 },
};

describe('buildChartBuckets', () => {
	it('keeps visible milestones and bugs; drops hidden milestones', () => {
		expect(
			buildChartBuckets({
				milestones: [
					{
						id: '1.6.0',
						list: 'Aanmelden',
						date: '2026-11-24',
						burndown: true,
						hidden: true,
						...emptyStats,
					},
					{
						id: '1.7.0',
						list: '1.7.0 (Proeflessen etc)',
						date: '2026-12-08',
						burndown: true,
						hidden: false,
						hours: { open: 21, total: 21 },
						tasks: { open: 14, total: 14, missing: 1 },
					},
				],
				bugs: { hours: { open: 3, total: 5 }, tasks: { open: 2, total: 4, missing: 0 } },
			}),
		).toEqual([
			{ label: '1.7.0', openHours: 21, doneHours: 0 },
			{ label: 'Bugs / requests', openHours: 3, doneHours: 2 },
		]);
	});
});

describe('findBurndownEndDate', () => {
	it('prefers the configured burndown-end milestone date', () => {
		expect(
			findBurndownEndDate(
				[
					{ id: '1.7.0', date: '2026-12-08' },
					{ id: 'test', date: '2027-03-14' },
					{ id: 'release', date: '2027-03-31' },
				],
				'test',
			),
		).toBe('2027-03-14');
	});

	it('falls back to the latest dated milestone when the end id has no date', () => {
		expect(
			findBurndownEndDate(
				[
					{ id: '1.7.0', date: '2026-12-08' },
					{ id: 'test', date: '2027-03-14' },
					{ id: 'release', date: null },
				],
				'release',
			),
		).toBe('2027-03-14');
	});
});

describe('buildBurndownMilestoneMarkers', () => {
	it('keeps dated burndown milestones and drops hidden, disabled, or undated ones', () => {
		expect(
			buildBurndownMilestoneMarkers([
				{ id: 'release', list: 'Release', date: '2027-03-31', burndown: true },
				{ id: '1.7.0', list: '1.7.0 (Proeflessen etc)', date: '2026-12-08', burndown: true },
				{ id: '1.6.0', list: 'Aanmelden', date: '2026-11-24', hidden: true },
				{ id: 'test', list: 'Test', date: '2027-02-01', burndown: false },
				{ id: 'wip', list: 'WIP', date: null, burndown: true },
			]),
		).toEqual([
			{ id: '1.7.0', label: '1.7.0 (Proeflessen etc)', date: '2026-12-08' },
			{ id: 'release', label: 'Release', date: '2027-03-31' },
		]);
	});
});

describe('buildMilestoneBurndownWindows', () => {
	it('starts the day after the previous milestone deadline', () => {
		const chartMarkers = [
			{ id: '1.7.0', label: '1.7.0', date: '2026-12-08' },
			{ id: '1.8.0', label: '1.8.0', date: '2026-12-15' },
			{ id: 'release', label: 'Release', date: '2027-03-31' },
		];
		expect(buildMilestoneBurndownWindows(chartMarkers, chartMarkers, '2026-12-01')).toEqual([
			{ id: '1.7.0', startDate: '2026-12-01', endDate: '2026-12-08' },
			{ id: '1.8.0', startDate: '2026-12-09', endDate: '2026-12-15' },
			{ id: 'release', startDate: '2026-12-16', endDate: '2027-03-31' },
		]);
	});

	it('uses day after hidden dated anchors as the period start', () => {
		expect(
			buildMilestoneBurndownWindows(
				[
					{ id: '1.7.0', label: '1.7.0', date: '2026-12-08' },
					{ id: '1.8.0', label: '1.8.0', date: '2026-12-15' },
				],
				[
					{ id: '1.6.0', label: '1.6.0', date: '2026-11-24' },
					{ id: '1.7.0', label: '1.7.0', date: '2026-12-08' },
					{ id: '1.8.0', label: '1.8.0', date: '2026-12-15' },
				],
				'2026-12-01',
			),
		).toEqual([
			{ id: '1.7.0', startDate: '2026-11-25', endDate: '2026-12-08' },
			{ id: '1.8.0', startDate: '2026-12-09', endDate: '2026-12-15' },
		]);
	});

	it('keeps a one-day window when fallback starts after the deadline', () => {
		expect(
			buildMilestoneBurndownWindows(
				[{ id: '1.7.0', label: '1.7.0', date: '2026-12-08' }],
				[{ id: '1.7.0', label: '1.7.0', date: '2026-12-08' }],
				'2026-12-20',
			),
		).toEqual([{ id: '1.7.0', startDate: '2026-12-07', endDate: '2026-12-08' }]);
	});
});

describe('buildDashboardChartPayload', () => {
	const hiddenMilestone = {
		id: '1.6.0',
		list: 'Aanmelden',
		date: '2026-11-24',
		burndown: true,
		hidden: true,
		...emptyStats,
	};
	const activeMilestone = {
		id: '1.7.0',
		list: 'Proeflessen',
		date: '2026-12-08',
		burndown: true,
		hidden: false,
		hours: { open: 17, total: 17 },
		tasks: { open: 1, total: 1, missing: 0 },
	};
	const releaseMilestone = {
		id: 'release',
		list: 'Release',
		date: '2027-03-31',
		burndown: true,
		hidden: false,
		hours: { open: 20, total: 20 },
		tasks: { open: 1, total: 1, missing: 0 },
	};
	const planning: PlanningFile = {
		generatedAt: '2026-12-01T12:00:00.000Z',
		tasks: [],
		milestones: [hiddenMilestone, activeMilestone, releaseMilestone],
		backlog: null,
		bugs: emptyStats,
	};
	const settingsMilestones = [
		{ id: '1.6.0', burndown: true, hidden: true },
		{ id: '1.7.0', burndown: true, hidden: false },
		{ id: 'release', burndown: true, hidden: false },
	];
	const archive: ArchiveFile = {
		days: [toArchiveDay({ planning, hoursPerWeek: 12 })],
	};

	it('builds windows from day after previous milestone and desired lines to each deadline', () => {
		const payload = buildDashboardChartPayload({
			planning,
			archive,
			today: '2026-12-01',
			hoursPerWeek: 12,
			chartBuckets: [],
			burndownEndMilestoneId: 'release',
		});
		expect(payload.milestoneBurndownWindows).toEqual([
			{ id: '1.7.0', startDate: '2026-11-25', endDate: '2026-12-08' },
			{ id: 'release', startDate: '2026-12-09', endDate: '2027-03-31' },
		]);
		expect(payload.desiredPoints).toEqual([
			{ date: '2026-12-01', desiredRemaining: 37 },
			{ date: '2027-03-31', desiredRemaining: 0 },
		]);
		expect(payload.milestoneDesiredPoints['1.7.0']).toEqual([
			{ date: '2026-11-25', desiredRemaining: 17 },
			{ date: '2026-12-08', desiredRemaining: 0 },
		]);
		expect(payload.actualPoints).toEqual([{ date: '2026-12-01', openHours: 37 }]);
		expect(payload.weeksNeeded).toBe(3.1);
		expect(payload.calendarWeeksLeft).toBe(17.1);
		expect(payload.xAxis).toEqual({ min: '2026-11-24', max: '2027-03-31' });
		expect(payload.milestoneXAxes['1.7.0']).toEqual({ min: '2026-11-25', max: '2026-12-10' });
	});

	it('hides hidden milestones and totals only visible capacity', () => {
		const views = buildDashboardDayViews({
			archive,
			settingsMilestones,
			burndownEndMilestoneId: 'release',
		});
		expect(views).toHaveLength(1);
		expect(views[0]?.openHours).toBe(37);
		expect(views[0]?.chart.weeksNeeded).toBe(3.1);
		expect(views[0]?.chart.milestoneBurndownWindows.map((window) => window.id)).toEqual(['1.7.0', 'release']);
		expect(
			buildChartBuckets({ milestones: planning.milestones, bugs: planning.bugs }).map((bucket) => bucket.label),
		).toEqual(['1.7.0', 'release', 'Bugs / requests']);
	});

	it('builds a separate truncated view per archived day', () => {
		const older: PlanningFile = {
			...planning,
			generatedAt: '2026-11-30T12:00:00.000Z',
			milestones: [
				hiddenMilestone,
				{ ...activeMilestone, hours: { open: 20, total: 20 } },
				{ ...releaseMilestone, hours: { open: 20, total: 20 } },
			],
		};
		const multiDayArchive: ArchiveFile = {
			days: [toArchiveDay({ planning: older, hoursPerWeek: 12 }), toArchiveDay({ planning, hoursPerWeek: 12 })],
		};
		const views = buildDashboardDayViews({
			archive: multiDayArchive,
			settingsMilestones,
			burndownEndMilestoneId: 'release',
		});
		expect(views.map((view) => view.date)).toEqual(['2026-11-30', '2026-12-01']);
		expect(views[0]?.chart.actualPoints.map((point) => point.date)).toEqual(['2026-11-30']);
		expect(views[1]?.chart.actualPoints.map((point) => point.date)).toEqual(['2026-11-30', '2026-12-01']);
		expect(views[0]?.openHours).toBe(40);
		expect(views[1]?.openHours).toBe(37);
	});
});

describe('buildCapacityBurndownPoints', () => {
	it('draws one linear segment that reaches zero after release when capacity is too low', () => {
		const archive: ArchiveFile = {
			days: [
				{
					at: '2026-12-01T12:00:00.000Z',
					hoursPerWeek: 8,
					milestones: [
						{
							id: 'release',
							date: '2027-03-31',
							hours: { open: 200, total: 200 },
							tasks: { open: 1, total: 1, missing: 0 },
						},
					],
					backlog: null,
					bugs: emptyStats,
				},
			],
		};

		const points = buildCapacityBurndownPoints({
			archive,
			targetDate: '2027-03-31',
			today: '2026-12-01',
			hoursPerWeek: 8,
			milestoneDates: ['2027-03-31'],
		});

		expect(
			capacityRemainingAtDate({
				startDate: '2026-12-01',
				startRemaining: 200,
				hoursPerWeek: 8,
				date: '2027-03-31',
			}),
		).toBe(62.86);
		expect(points).toEqual([
			{ date: '2026-12-01', capacityRemaining: 200 },
			{ date: '2027-05-25', capacityRemaining: 0 },
		]);
	});

	it('starts capacity remaining at the latest actual day, not the first archive day', () => {
		const archive: ArchiveFile = {
			days: [
				{
					at: '2026-12-01T12:00:00.000Z',
					hoursPerWeek: 12,
					milestones: [
						{
							id: 'release',
							date: '2027-03-31',
							hours: { open: 100, total: 100 },
							tasks: { open: 1, total: 1, missing: 0 },
						},
					],
					backlog: null,
					bugs: emptyStats,
				},
				{
					at: '2026-12-02T12:00:00.000Z',
					hoursPerWeek: 12,
					milestones: [
						{
							id: 'release',
							date: '2027-03-31',
							hours: { open: 88, total: 100 },
							tasks: { open: 1, total: 1, missing: 0 },
						},
					],
					backlog: null,
					bugs: emptyStats,
				},
			],
		};

		expect(
			buildCapacityBurndownPoints({
				archive,
				targetDate: '2027-03-31',
				today: '2026-12-02',
				hoursPerWeek: 12,
			}),
		).toEqual([
			{ date: '2026-12-02', capacityRemaining: 88 },
			{ date: '2027-01-22', capacityRemaining: 0 },
		]);
	});
});
