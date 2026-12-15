import { describe, expect, it } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO_ROOT = join(import.meta.dir, '../../../..');
const FUNCTIONS_DIR = join(REPO_ROOT, 'supabase/functions');
const CONFIG_TOML_PATH = join(REPO_ROOT, 'supabase/config.toml');

type SupabaseConfigToml = {
	functions?: Record<string, { verify_jwt?: boolean }>;
};

describe('supabase/config.toml edge functions verify_jwt', () => {
	it('sets verify_jwt = false for every edge function with an index.ts entrypoint', () => {
		const functionNames = readdirSync(FUNCTIONS_DIR, { withFileTypes: true })
			.filter((entry) => entry.isDirectory() && existsSync(join(FUNCTIONS_DIR, entry.name, 'index.ts')))
			.map((entry) => entry.name)
			.sort();

		const parsed = Bun.TOML.parse(readFileSync(CONFIG_TOML_PATH, 'utf8')) as SupabaseConfigToml;
		const expected = Object.fromEntries(functionNames.map((name) => [name, { verify_jwt: false }]));

		expect(parsed.functions).toEqual(expected);
	});
});
