import { describe, expect, it } from 'bun:test';
import {
	buildBurndownMilestoneMarkers,
	buildCapacityBurndownPoints,
	buildChartBuckets,
	buildDashboardChartPayload,
	buildDashboardDayViews,
	buildDesiredBurndownPoints,
	buildMilestoneBurndownWindows,
	buildScopedCapacityBurndownPoints,
	calendarDaysInclusive,
	calendarWeeksBetween,
	capacityRemainingAtDate,
	findBurndownEndDate,
	renderDashboardHtml,
} from '../../../planning/dashboardHelpers';
import type { HistoryFile, PlanningFile } from '../../../planning/mergeHelpers';
import { toDashboardArchiveDay } from '../../../planning/mergeHelpers';

describe('buildChartBuckets', () => {
	it('uses visible milestones only (tracked lists are not capacity)', () => {
		expect(
			buildChartBuckets({
				milestones: [
					{
						id: '1.6.0',
						listName: 'Vorige release',
						date: '2026-11-24',
						burndown: true,
						hidden: true,
						totalHours: 0,
						remainingHours: 0,
						doneHours: 0,
						taskCount: 0,
						missingHoursCount: 0,
					},
					{
						id: '1.7.0',
						listName: '1.7.0 (Proeflessen etc)',
						date: '2026-12-08',
						burndown: true,
						hidden: false,
						totalHours: 21,
						remainingHours: 21,
						doneHours: 0,
						taskCount: 14,
						missingHoursCount: 1,
					},
				],
			}),
		).toEqual([{ label: '1.7.0', remainingHours: 21, doneHours: 0 }]);
	});
});

describe('findBurndownEndDate', () => {
	it('prefers the release milestone date', () => {
		expect(
			findBurndownEndDate(
				[
					{ id: '1.7.0', date: '2026-12-08' },
					{ id: 'test', date: '2027-02-01' },
					{ id: 'release', date: '2027-03-31' },
				],
				'release',
			),
		).toBe('2027-03-31');
	});

	it('falls back to the latest dated milestone when release is missing', () => {
		expect(
			findBurndownEndDate(
				[
					{ id: '1.7.0', date: '2026-12-08' },
					{ id: 'test', date: '2027-02-01' },
					{ id: 'release', date: null },
				],
				'release',
			),
		).toBe('2027-02-01');
	});
});

describe('buildBurndownMilestoneMarkers', () => {
	it('returns dated burndown milestones sorted by date', () => {
		expect(
			buildBurndownMilestoneMarkers([
				{ id: 'release', listName: 'Release', date: '2027-03-31', burndown: true },
				{ id: '1.7.0', listName: '1.7.0 (Proeflessen etc)', date: '2026-12-08', burndown: true },
				{ id: '1.6.0', listName: 'Vorige release', date: '2026-11-24', hidden: true },
				{ id: 'test', listName: 'Test', date: '2027-02-01', burndown: false },
				{ id: 'wip', listName: 'WIP', date: null, burndown: true },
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

describe('buildScopedCapacityBurndownPoints', () => {
	it('returns a straight two-point line at hoursPerWeek to zero', () => {
		expect(
			buildScopedCapacityBurndownPoints({
				startDate: '2026-12-01',
				endDate: '2026-12-15',
				startRemaining: 16,
				hoursPerWeek: 8,
				today: '2026-12-01',
			}),
		).toEqual([
			{ date: '2026-12-01', capacityRemaining: 16 },
			{ date: '2026-12-15', capacityRemaining: 0 },
		]);
	});
});

describe('buildDesiredBurndownPoints', () => {
	it('ends at zero on the milestone end date', () => {
		expect(
			buildDesiredBurndownPoints({
				startDate: '2026-12-01',
				endDate: '2026-12-08',
				startRemaining: 17,
			}),
		).toEqual([
			{ date: '2026-12-01', desiredRemaining: 17 },
			{ date: '2026-12-08', desiredRemaining: 0 },
		]);
	});
});

describe('calendarWeeksBetween', () => {
	it('returns calendar weeks until the end date', () => {
		expect(calendarWeeksBetween('2026-12-01', '2027-03-31')).toBe(17.1);
		expect(calendarWeeksBetween('2026-12-01', '2026-12-08')).toBe(1);
	});
});

describe('calendarDaysInclusive', () => {
	it('counts inclusive physical days in a milestone window', () => {
		expect(calendarDaysInclusive('2027-02-02', '2027-03-14')).toBe(41);
		expect(calendarDaysInclusive('2027-03-15', '2027-03-31')).toBe(17);
	});
});

describe('buildDashboardChartPayload', () => {
	const hiddenMilestone = {
		id: '1.6.0',
		listName: 'Vorige release',
		date: '2026-11-24',
		burndown: true,
		hidden: true,
		totalHours: 0,
		remainingHours: 0,
		doneHours: 0,
		taskCount: 0,
		missingHoursCount: 0,
	};
	const activeMilestone = {
		id: '1.7.0',
		listName: 'Proeflessen',
		date: '2026-12-08',
		burndown: true,
		hidden: false,
		totalHours: 17,
		remainingHours: 17,
		doneHours: 0,
		taskCount: 1,
		missingHoursCount: 0,
	};
	const releaseMilestone = {
		id: 'release',
		listName: 'Release',
		date: '2027-03-31',
		burndown: true,
		hidden: false,
		totalHours: 20,
		remainingHours: 20,
		doneHours: 0,
		taskCount: 1,
		missingHoursCount: 0,
	};
	const planning: PlanningFile = {
		generatedAt: '2026-12-01T12:00:00.000Z',
		source: 'trello.json',
		tasks: [],
		milestones: [hiddenMilestone, activeMilestone, releaseMilestone],
		trackedLists: [],
		totals: { totalHours: 37, remainingHours: 37, doneHours: 0, missingHoursCount: 0 },
	};
	const history: HistoryFile = {
		snapshots: [
			{
				date: '2026-12-01',
				remainingHours: 37,
				doneHours: 0,
				totalHours: 37,
				byMilestone: {
					'1.7.0': { remainingHours: 17, doneHours: 0 },
					release: { remainingHours: 20, doneHours: 0 },
				},
			},
		],
	};

	it('builds windows from day after previous milestone and desired lines to each deadline', () => {
		const payload = buildDashboardChartPayload({
			planning,
			history,
			today: '2026-12-01',
			hoursPerWeek: 12,
			chartBuckets: [],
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
		expect(payload.weeksNeeded).toBe(3.1);
		expect(payload.calendarWeeksLeft).toBe(17.1);
	});

	it('renders clickable day picker and hides hidden milestones', () => {
		const html = renderDashboardHtml({
			archive: {
				days: [toDashboardArchiveDay({ planning, hoursPerWeek: 12, date: '2026-12-01' })],
			},
			history,
			selectedDate: '2026-12-01',
		});
		expect(html.includes('id="openDayPicker"')).toBe(true);
		expect(html.includes('Gegenereerd:')).toBe(true);
		expect(html.includes('dinsdag 1 december 2026 om 13:00')).toBe(true);
		expect(html.includes('8 december 2026')).toBe(true);
		expect(html.includes('>2026-12-08<')).toBe(false);
		expect(html.includes('1.7.0 (14 dagen)')).toBe(true);
		expect(html.includes('"id":"1.7.0","startDate":"2026-11-25"')).toBe(true);
		expect(html.includes('<td>1.6.0</td>')).toBe(false);
		expect(html.includes('dayPickerDialog')).toBe(true);
		expect(html.includes('<tr class="totals">')).toBe(true);
		expect(
			html.includes(
				'<td colspan="3">Totaal</td>\n  <td>37</td>\n  <td>0</td>\n  <td>37</td>\n  <td>2</td>\n  <td>0</td>',
			),
		).toBe(true);
	});

	it('builds a separate truncated view per archived day', () => {
		const older: PlanningFile = {
			...planning,
			generatedAt: '2026-11-30T12:00:00.000Z',
			totals: { totalHours: 40, remainingHours: 40, doneHours: 0, missingHoursCount: 0 },
			milestones: [
				hiddenMilestone,
				{ ...activeMilestone, remainingHours: 20, totalHours: 20 },
				{ ...releaseMilestone, remainingHours: 20, totalHours: 20 },
			],
		};
		const multiDayHistory: HistoryFile = {
			snapshots: [
				{
					date: '2026-11-30',
					remainingHours: 40,
					doneHours: 0,
					totalHours: 40,
					byMilestone: {
						'1.7.0': { remainingHours: 20, doneHours: 0 },
						release: { remainingHours: 20, doneHours: 0 },
					},
				},
				...history.snapshots,
			],
		};
		const views = buildDashboardDayViews({
			archive: {
				days: [
					toDashboardArchiveDay({ planning: older, hoursPerWeek: 12, date: '2026-11-30' }),
					toDashboardArchiveDay({ planning, hoursPerWeek: 12, date: '2026-12-01' }),
				],
			},
			history: multiDayHistory,
		});
		expect(views.map((view) => view.date)).toEqual(['2026-11-30', '2026-12-01']);
		expect(views[0]?.chart.history.snapshots.map((snapshot) => snapshot.date)).toEqual(['2026-11-30']);
		expect(views[1]?.chart.history.snapshots.map((snapshot) => snapshot.date)).toEqual([
			'2026-11-30',
			'2026-12-01',
		]);
		expect(views[0]?.remainingHours).toBe(40);
		expect(views[1]?.remainingHours).toBe(37);
	});
});

describe('buildCapacityBurndownPoints', () => {
	it('draws one linear segment that reaches zero after release when capacity is too low', () => {
		const history: HistoryFile = {
			snapshots: [
				{
					date: '2026-12-01',
					remainingHours: 200,
					doneHours: 0,
					totalHours: 200,
					byMilestone: {},
				},
			],
		};

		const points = buildCapacityBurndownPoints({
			history,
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
});
