import { describe, expect, it } from 'bun:test';
import {
	findPreviousMilestoneId,
	parseHoursFromLabels,
	parseMilestoneId,
	parseNeedsVerificationMilestoneId,
	parseTrelloBoard,
} from '../../../planning/parseHelpers';

describe('parseHoursFromLabels', () => {
	it('returns hours from the first matching hour label', () => {
		expect(parseHoursFromLabels([{ name: 'urgent' }, { name: '4u' }, { name: '1u' }])).toBe(4);
	});

	it('returns null when no hour label exists', () => {
		expect(parseHoursFromLabels([{ name: 'green' }])).toBeNull();
	});
});

describe('parseMilestoneId', () => {
	it('extracts release id from the start of a list name', () => {
		expect(parseMilestoneId('1.7.0 (Proeflessen etc)')).toBe('1.7.0');
	});

	it('matches configured non-semver milestone ids at the start of a list name', () => {
		expect(parseMilestoneId('release (GA)', ['test', 'release'])).toBe('release');
	});

	it('returns null when the list name does not start with a release id', () => {
		expect(parseMilestoneId('Needs Verification (1.7.0)')).toBeNull();
		expect(parseMilestoneId('Backlog')).toBeNull();
		expect(parseMilestoneId('Release backlog', ['release'])).toBeNull();
	});
});

describe('parseNeedsVerificationMilestoneId', () => {
	it('reads the milestone id from Needs Verification parentheses', () => {
		expect(parseNeedsVerificationMilestoneId('Needs Verification (1.7.0)')).toBe('1.7.0');
		expect(parseNeedsVerificationMilestoneId('Needs Verification (release)', ['test', 'release'])).toBe('release');
	});

	it('returns null when parentheses are missing or not a milestone id', () => {
		expect(parseNeedsVerificationMilestoneId('Needs Verification')).toBeNull();
		expect(parseNeedsVerificationMilestoneId('Needs Verification (Backlog)', ['release'])).toBeNull();
		expect(parseNeedsVerificationMilestoneId('1.7.0 (Proeflessen)')).toBeNull();
	});
});

describe('findPreviousMilestoneId', () => {
	it('returns the previous settings milestone by date', () => {
		expect(
			findPreviousMilestoneId(
				[
					{ id: '1.6.3', date: '2026-11-30' },
					{ id: '1.7.0', date: '2026-12-08' },
					{ id: '1.8.0', date: '2026-12-15' },
				],
				'1.7.0',
			),
		).toBe('1.6.3');
	});

	it('returns null for the earliest milestone', () => {
		expect(findPreviousMilestoneId([{ id: '1.7.0', date: '2026-12-08' }], '1.7.0')).toBeNull();
	});
});

describe('parseTrelloBoard', () => {
	it('keeps milestones and backlog; skips open cards on closed lists and untracked lists', () => {
		const board = {
			lists: [
				{ id: 'open-ms', name: '1.8.0 (Stripe issues)', closed: false },
				{ id: 'closed-ms', name: '1.7.0 (Proeflessen)', closed: true },
				{ id: 'backlog', name: 'Backlog', closed: false },
				{ id: 'questions', name: 'Vragen:', closed: false },
			],
			cards: [
				{
					id: 'c1',
					idShort: 1,
					name: 'Fix invoice',
					idList: 'open-ms',
					closed: false,
					labels: [{ name: '2u' }],
					email: 'secret@boards.trello.com',
				},
				{
					id: 'c2',
					idShort: 2,
					name: 'Still open on closed list',
					idList: 'closed-ms',
					closed: false,
					labels: [{ name: '8u' }],
				},
				{
					id: 'c2b',
					idShort: 5,
					name: 'Archived on closed list',
					idList: 'closed-ms',
					closed: true,
					labels: [{ name: '3u' }],
				},
				{
					id: 'c3',
					idShort: 3,
					name: 'Research',
					idList: 'backlog',
					closed: true,
					labels: [],
				},
				{
					id: 'c4',
					idShort: 4,
					name: 'Question',
					idList: 'questions',
					closed: false,
					labels: [{ name: '1u' }],
				},
			],
		};

		const result = parseTrelloBoard(board, {
			trackedLists: ['Backlog'],
			milestones: [
				{ id: '1.7.0', date: '2026-12-08' },
				{ id: '1.8.0', date: '2026-12-15' },
			],
		});

		expect(result.tasks).toEqual([
			{
				idShort: 1,
				name: 'Fix invoice',
				hours: 2,
				listName: '1.8.0 (Stripe issues)',
				milestoneId: '1.8.0',
				closed: false,
			},
			{
				idShort: 5,
				name: 'Archived on closed list',
				hours: 3,
				listName: '1.7.0 (Proeflessen)',
				milestoneId: '1.7.0',
				closed: true,
			},
			{
				idShort: 3,
				name: 'Research',
				hours: null,
				listName: 'Backlog',
				milestoneId: null,
				closed: true,
			},
		]);
		expect(result.skippedUntrackedLists).toEqual(['Vragen:']);
		expect(result.warnings).toEqual([
			'Skipped 1 open card(s) on closed lists',
			'Skipped 1 card(s) on untracked lists: Vragen:',
		]);
	});

	it('errors when an open X.Y.Z list is missing from settings milestones', () => {
		expect(() =>
			parseTrelloBoard(
				{
					lists: [
						{ id: 'ms18', name: '1.8.0 (Stripe issues)', closed: false },
						{ id: 'ms40', name: '4.0.0 (live site)', closed: false },
					],
					cards: [],
				},
				{ trackedLists: [], milestones: [{ id: '1.8.0', date: '2026-12-15' }] },
			),
		).toThrow('Open Trello milestone list(s) missing from settings.json milestones: 4.0.0 (4.0.0 (live site))');
	});

	it('counts open Needs Verification as done for that milestone; archived NV goes to the prior milestone', () => {
		const board = {
			lists: [
				{ id: 'ms17', name: '1.7.0 (Proeflessen etc)', closed: false },
				{ id: 'ms18', name: '1.8.0 (Stripe issues)', closed: false },
				{ id: 'nv', name: 'Needs Verification (1.7.0)', closed: false },
				{ id: 'rb', name: 'Release backlog', closed: false },
			],
			cards: [
				{
					id: 'moved',
					idShort: 10,
					name: 'Moved across milestones then verified',
					idList: 'nv',
					closed: false,
					labels: [{ name: '4u' }],
				},
				{
					id: 'nv-archived',
					idShort: 13,
					name: 'Archived while still on Needs Verification',
					idList: 'nv',
					closed: true,
					labels: [{ name: '1u' }],
				},
				{
					id: 'archived',
					idShort: 11,
					name: 'Archived on milestone after switch',
					idList: 'ms18',
					closed: true,
					labels: [{ name: '2u' }],
				},
				{
					id: 'release-task',
					idShort: 12,
					name: 'Must ship',
					idList: 'rb',
					closed: false,
					labels: [{ name: '8u' }],
				},
			],
		};

		const result = parseTrelloBoard(board, {
			trackedLists: [],
			milestones: [
				{ id: '1.6.3', date: '2026-11-30' },
				{ id: '1.7.0', date: '2026-12-08' },
				{ id: '1.8.0', date: '2026-12-15' },
				{ id: 'release', date: '2027-03-31' },
			],
			listMilestones: { 'Release backlog': 'release' },
		});

		expect(result.tasks).toEqual([
			{
				idShort: 10,
				name: 'Moved across milestones then verified',
				hours: 4,
				listName: 'Needs Verification (1.7.0)',
				milestoneId: '1.7.0',
				closed: true,
			},
			{
				idShort: 13,
				name: 'Archived while still on Needs Verification',
				hours: 1,
				listName: 'Needs Verification (1.7.0)',
				milestoneId: '1.6.3',
				closed: true,
			},
			{
				idShort: 11,
				name: 'Archived on milestone after switch',
				hours: 2,
				listName: '1.8.0 (Stripe issues)',
				milestoneId: '1.8.0',
				closed: true,
			},
			{
				idShort: 12,
				name: 'Must ship',
				hours: 8,
				listName: 'Release backlog',
				milestoneId: 'release',
				closed: false,
			},
		]);
		expect(result.skippedUntrackedLists).toEqual([]);
		expect(result.warnings).toEqual([]);
	});

	it('skips archived Needs Verification cards when no prior settings milestone exists', () => {
		const result = parseTrelloBoard(
			{
				lists: [{ id: 'nv', name: 'Needs Verification (1.7.0)', closed: false }],
				cards: [
					{
						id: 'old',
						idShort: 1,
						name: 'Ancient',
						idList: 'nv',
						closed: true,
						labels: [{ name: '2u' }],
					},
				],
			},
			{ milestones: [{ id: '1.7.0', date: '2026-12-08' }] },
		);
		expect(result.tasks).toEqual([]);
		expect(result.warnings).toEqual([
			'Skipped 1 archived Needs Verification card(s) (no prior milestone in settings)',
		]);
	});

	it('rejects exports without cards and lists', () => {
		expect(() => parseTrelloBoard({}, { trackedLists: [] })).toThrow(
			'Trello export must include cards[] and lists[]',
		);
	});

	it('tracks backlog and bugs lists without a milestone id', () => {
		const result = parseTrelloBoard(
			{
				lists: [
					{ id: 'backlog', name: 'Backlog', closed: false },
					{ id: 'bugs', name: 'Bugs / requests', closed: false },
					{ id: 'rb', name: 'Release backlog', closed: false },
				],
				cards: [
					{
						id: 'b1',
						idShort: 1,
						name: 'Later',
						idList: 'backlog',
						closed: false,
						labels: [{ name: '2u' }],
					},
					{
						id: 'bug1',
						idShort: 2,
						name: 'Crash',
						idList: 'bugs',
						closed: false,
						labels: [{ name: '1u' }],
					},
					{
						id: 'r1',
						idShort: 3,
						name: 'Ship',
						idList: 'rb',
						closed: false,
						labels: [{ name: '4u' }],
					},
				],
			},
			{
				trackedLists: ['Backlog', 'Bugs / requests'],
				milestones: [{ id: 'release', date: '2027-03-31' }],
				listMilestones: { 'Release backlog': 'release' },
			},
		);
		expect(result.tasks).toEqual([
			{
				idShort: 1,
				name: 'Later',
				hours: 2,
				listName: 'Backlog',
				milestoneId: null,
				closed: false,
			},
			{
				idShort: 2,
				name: 'Crash',
				hours: 1,
				listName: 'Bugs / requests',
				milestoneId: null,
				closed: false,
			},
			{
				idShort: 3,
				name: 'Ship',
				hours: 4,
				listName: 'Release backlog',
				milestoneId: 'release',
				closed: false,
			},
		]);
	});

	it('skips malformed cards and warns about unknown list ids', () => {
		const result = parseTrelloBoard(
			{
				lists: [{ id: 'backlog', name: 'Backlog', closed: false }],
				cards: [
					{ id: 'bad', idShort: 1, name: 'Broken', idList: 'backlog', closed: false, labels: 'nope' },
					{
						id: 'ok',
						idShort: 2,
						name: 'Valid',
						idList: 'missing-list',
						closed: false,
						labels: [{ name: 'not-hours' }, { name: '3u' }],
					},
					{
						id: 'ok2',
						idShort: 3,
						name: 'Tracked',
						idList: 'backlog',
						closed: false,
						labels: [{ id: 1 }, { name: '2u' }],
					},
				],
			},
			{ trackedLists: ['Backlog'], milestones: [] },
		);
		expect(result.tasks).toEqual([
			{
				idShort: 3,
				name: 'Tracked',
				hours: 2,
				listName: 'Backlog',
				milestoneId: null,
				closed: false,
			},
		]);
		expect(result.warnings).toEqual(['Card #2 references unknown list missing-list']);
	});
});
