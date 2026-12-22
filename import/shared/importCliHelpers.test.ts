import { describe, expect, it } from 'bun:test';
import type { ImportConverter } from './converterTypes';
import { type ImportCliDeps, runImportCli } from './importCliHelpers';

const stubCourses = { name: 'courses' } as ImportConverter;
const stubProfiles = { name: 'profiles' } as ImportConverter;

function baseDeps(overrides: Partial<ImportCliDeps> = {}): ImportCliDeps {
	return {
		converterNames: ['courses', 'profiles'],
		converters: { courses: stubCourses, profiles: stubProfiles } as ImportCliDeps['converters'],
		preferredSqlOrder: ['courses.sql', 'profiles.sql'],
		resolvePath: (path) => `/abs/${path}`,
		cleanOutDir: async () => {},
		resetImportLogs: async () => {},
		resetIdMap: async () => {},
		runImportConverter: async () => {},
		uploadImportSqlFiles: async () => ({ ok: true, files: ['courses.sql', 'profiles.sql'] }),
		applyImportSettings: async () => ({
			ok: true,
			settings: {
				minAgreementEndDate: null,
				removeOutdatedStudents: false,
				useLessonTypeAliases: false,
				lessonTypeAliases: {},
				courseCatalog: {},
			},
			settingsPath: '/abs/import/settings.json',
			cutoffRemovals: { agreements: [], students: [] },
		}),
		log: () => {},
		error: () => {},
		...overrides,
	};
}

describe('runImportCli', () => {
	it('returns 1 when the command is invalid', async () => {
		const errors: string[] = [];
		const code = await runImportCli(
			['bun', 'import/index.ts', 'teachers'],
			baseDeps({ error: (m) => errors.push(m) }),
		);
		expect(code).toBe(1);
		expect(errors).toHaveLength(1);
	});

	it('always runs the full pipeline then uploads when --upload is set', async () => {
		const ran: string[] = [];
		const logs: string[] = [];
		const code = await runImportCli(
			['bun', 'import/index.ts', 'import/source', 'import/out', '--upload'],
			baseDeps({
				resetImportLogs: async (path) => {
					ran.push(`reset-log:${path}`);
				},
				resetIdMap: async (path) => {
					ran.push(`reset-id-map:${path}`);
				},
				runImportConverter: async (converter, dirs) => {
					ran.push(`convert:${converter.name}:${dirs.sourceDir}:${dirs.outDir}`);
				},
				uploadImportSqlFiles: async (params) => {
					ran.push(`upload:${params.outDir}`);
					return { ok: true, files: ['courses.sql', 'profiles.sql'] };
				},
				log: (m) => logs.push(m),
			}),
		);
		expect(code).toBe(0);
		expect(ran).toEqual([
			'reset-log:/abs/import/out/log',
			'reset-id-map:/abs/import/out/id-map.json',
			'convert:courses:/abs/import/source:/abs/import/out',
			'convert:profiles:/abs/import/source:/abs/import/out',
			'upload:/abs/import/out',
		]);
		expect(logs.some((line) => line.includes('Reset id-map.json'))).toBe(true);
		expect(logs.some((line) => line.includes('Uploaded: courses.sql, profiles.sql'))).toBe(true);
	});

	it('cleans the out directory before the pipeline when --clean is set', async () => {
		const ran: string[] = [];
		const logs: string[] = [];
		const code = await runImportCli(
			['bun', 'import/index.ts', 'import/source', 'import/out', '--clean'],
			baseDeps({
				cleanOutDir: async (outDir) => {
					ran.push(`clean:${outDir}`);
				},
				resetImportLogs: async (path) => {
					ran.push(`reset-log:${path}`);
				},
				resetIdMap: async (path) => {
					ran.push(`reset-id-map:${path}`);
				},
				runImportConverter: async (converter) => {
					ran.push(`convert:${converter.name}`);
				},
				log: (m) => logs.push(m),
			}),
		);
		expect(code).toBe(0);
		expect(ran).toEqual([
			'clean:/abs/import/out',
			'reset-log:/abs/import/out/log',
			'reset-id-map:/abs/import/out/id-map.json',
			'convert:courses',
			'convert:profiles',
		]);
		expect(logs.some((line) => line.includes('Cleaned /abs/import/out'))).toBe(true);
	});

	it('returns 1 when upload fails', async () => {
		const errors: string[] = [];
		const code = await runImportCli(
			['bun', 'import/index.ts', 'import/source', 'import/out', '--upload'],
			baseDeps({
				uploadImportSqlFiles: async () => ({ ok: false, error: 'boom' }),
				error: (m) => errors.push(m),
			}),
		);
		expect(code).toBe(1);
		expect(errors).toEqual(['boom']);
	});

	it('returns 1 when settings fail to load', async () => {
		const errors: string[] = [];
		const code = await runImportCli(
			['bun', 'import/index.ts', 'import/source', 'import/out'],
			baseDeps({
				applyImportSettings: async () => ({ ok: false, error: 'bad settings' }),
				error: (m) => errors.push(m),
			}),
		);
		expect(code).toBe(1);
		expect(errors).toEqual(['bad settings']);
	});
});
