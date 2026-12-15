import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import {
	buildLocalSupabaseDotEnv,
	CONFIG_TOML_REMOTE_NAME,
	configPushEnvFromSecrets,
	confirmTargetToken,
	DEVELOPMENT_PROJECT_REF,
	edgeSecretsEnvFile,
	envEntriesEqual,
	formatLocalSupabaseStartCommand,
	isReservedSecretName,
	LOCAL_SUPABASE_START_ARGS,
	matchesConfirmTargetToken,
	mergeRuntimeEnv,
	missingRequiredSecretNames,
	PRODUCTION_PROJECT_REF,
	PUSH_ALL_STEPS,
	parseConfirmMode,
	parseDeployEnv,
	parseEnvFileEntries,
	parseEnvFileKeys,
	parseManagedStackListJson,
	parseSecretsListJson,
	parseYesNoAnswer,
	pickDbPassword,
	REQUIRED_SECRET_NAMES,
	reachableStackIdsForProject,
	resolveDeployTarget,
	resolveSecretsRoot,
	runtimeEnvFile,
	runtimeEnvFileForNodeEnv,
	runtimeEnvFileForViteMode,
	staleSecretNames,
	TEST_PROJECT_REF,
} from '../../../../scripts/supabase/envHelpers.ts';

function configTomlRemoteProjectId(toml: string, remoteName: string): string | null {
	const match = toml.match(new RegExp(`\\[remotes\\.${remoteName}\\]\\s*\\n\\s*project_id\\s*=\\s*"([^"]+)"`));
	return match?.[1] ?? null;
}

describe('LOCAL_SUPABASE_START_ARGS', () => {
	it('matches the workspace container start flags', () => {
		expect([...LOCAL_SUPABASE_START_ARGS]).toEqual(['start', '--runtime', 'native', '--eager']);
		expect(formatLocalSupabaseStartCommand()).toBe('supabase start --runtime native --eager');
	});
});

describe('parseDeployEnv', () => {
	it('defaults missing or empty arg to local', () => {
		expect(parseDeployEnv(undefined)).toBe('local');
		expect(parseDeployEnv('')).toBe('local');
	});

	it('accepts each known environment', () => {
		expect(parseDeployEnv('local')).toBe('local');
		expect(parseDeployEnv('development')).toBe('development');
		expect(parseDeployEnv('test')).toBe('test');
		expect(parseDeployEnv('production')).toBe('production');
	});

	it('accepts short aliases for development and production', () => {
		expect(parseDeployEnv('dev')).toBe('development');
		expect(parseDeployEnv('prod')).toBe('production');
	});

	it('returns null for invalid environments', () => {
		expect(parseDeployEnv('staging')).toBeNull();
		expect(parseDeployEnv('linked')).toBeNull();
	});
});

describe('edgeSecretsEnvFile and runtimeEnvFile', () => {
	it('infers paths relative to SECRETS_PATH from the target name', () => {
		expect(edgeSecretsEnvFile('local')).toBe('supabase/.env.local');
		expect(edgeSecretsEnvFile('development')).toBe('supabase/.env.development');
		expect(edgeSecretsEnvFile('test')).toBe('supabase/.env.test');
		expect(edgeSecretsEnvFile('production')).toBe('supabase/.env.production');
		expect(runtimeEnvFile('local')).toBe('.env.local');
		expect(runtimeEnvFile('development')).toBe('.env.development.local');
		expect(runtimeEnvFile('test')).toBe('.env.test.local');
		expect(runtimeEnvFile('production')).toBe('.env.production.local');
	});
});

describe('runtimeEnvFileForViteMode', () => {
	it('maps remote modes to their secrets overlay and skips localdev', () => {
		expect(runtimeEnvFileForViteMode('localdev')).toBeNull();
		expect(runtimeEnvFileForViteMode('development')).toBe('.env.development.local');
		expect(runtimeEnvFileForViteMode('test')).toBe('.env.test.local');
		expect(runtimeEnvFileForViteMode('production')).toBe('.env.production.local');
	});

	it('returns null for a mode without a secrets overlay', () => {
		expect(runtimeEnvFileForViteMode('staging')).toBeNull();
	});
});

describe('runtimeEnvFileForNodeEnv', () => {
	it('maps test, production, and development onto their runtime files', () => {
		expect(runtimeEnvFileForNodeEnv('test')).toBe('.env.test.local');
		expect(runtimeEnvFileForNodeEnv('production')).toBe('.env.production.local');
		expect(runtimeEnvFileForNodeEnv('development')).toBe('.env.development.local');
	});

	it('uses the local Docker file when NODE_ENV is unset', () => {
		expect(runtimeEnvFileForNodeEnv(undefined)).toBe('.env.local');
		expect(runtimeEnvFileForNodeEnv('')).toBe('.env.local');
	});
});

describe('resolveSecretsRoot', () => {
	it('prefers process SECRETS_PATH over the root .env file', () => {
		expect(resolveSecretsRoot('/repo', { SECRETS_PATH: '/abs/secrets' }, 'SECRETS_PATH=../ignored')).toBe(
			'/abs/secrets',
		);
	});

	it('resolves a relative SECRETS_PATH from the root .env against projectRoot', () => {
		expect(resolveSecretsRoot('/repo', {}, 'SECRETS_PATH=../mcp-secrets')).toBe('/mcp-secrets');
	});

	it('keeps an absolute SECRETS_PATH from the root .env', () => {
		expect(resolveSecretsRoot('/repo', {}, 'SECRETS_PATH=/home/user/git/mcp-secrets')).toBe(
			'/home/user/git/mcp-secrets',
		);
	});

	it('expands a home-relative SECRETS_PATH from the root .env', () => {
		expect(resolveSecretsRoot('/repo', {}, 'SECRETS_PATH=~/git/mcp-secrets')).toBe(
			join(homedir(), 'git/mcp-secrets'),
		);
	});

	it('expands a home-relative SECRETS_PATH from process env', () => {
		expect(resolveSecretsRoot('/repo', { SECRETS_PATH: '~/git/mcp-secrets' }, null)).toBe(
			join(homedir(), 'git/mcp-secrets'),
		);
	});

	it('returns null when SECRETS_PATH is missing', () => {
		expect(resolveSecretsRoot('/repo', {}, null)).toBeNull();
		expect(resolveSecretsRoot('/repo', {}, 'OTHER=1')).toBeNull();
	});
});

describe('resolveDeployTarget', () => {
	it('maps CLI envs to inferred paths, remote refs, and confirm modes', () => {
		expect(resolveDeployTarget('local')).toMatchObject({
			env: 'local',
			projectRef: null,
			envFile: 'supabase/.env.local',
			runtimeEnvFile: '.env.local',
		});
		expect(resolveDeployTarget('development')).toMatchObject({
			env: 'development',
			projectRef: DEVELOPMENT_PROJECT_REF,
			envFile: 'supabase/.env.development',
			runtimeEnvFile: '.env.development.local',
			confirm: 'confirmYes',
		});
		expect(resolveDeployTarget('test')).toMatchObject({
			env: 'test',
			projectRef: TEST_PROJECT_REF,
			envFile: 'supabase/.env.test',
			runtimeEnvFile: '.env.test.local',
		});
		expect(resolveDeployTarget('production')).toMatchObject({
			env: 'production',
			projectRef: PRODUCTION_PROJECT_REF,
			envFile: 'supabase/.env.production',
			runtimeEnvFile: '.env.production.local',
			confirm: 'confirmTarget',
		});
	});
});

describe('CONFIG_TOML_REMOTE_NAME', () => {
	it('keeps supabase/config.toml remote project_ids aligned with supabase.json', () => {
		const toml = readFileSync(join(import.meta.dir, '../../../../supabase/config.toml'), 'utf8');
		expect(CONFIG_TOML_REMOTE_NAME).toEqual({
			development: 'dev',
			test: 'test',
			production: 'prod',
		});
		expect(configTomlRemoteProjectId(toml, CONFIG_TOML_REMOTE_NAME.development)).toBe(DEVELOPMENT_PROJECT_REF);
		expect(configTomlRemoteProjectId(toml, CONFIG_TOML_REMOTE_NAME.test)).toBe(TEST_PROJECT_REF);
		expect(configTomlRemoteProjectId(toml, CONFIG_TOML_REMOTE_NAME.production)).toBe(PRODUCTION_PROJECT_REF);
	});
});

describe('parseConfirmMode', () => {
	it('accepts confirmYes and confirmTarget', () => {
		expect(parseConfirmMode('confirmYes')).toBe('confirmYes');
		expect(parseConfirmMode('confirmTarget')).toBe('confirmTarget');
	});

	it('rejects unknown values', () => {
		expect(parseConfirmMode(true)).toBeNull();
		expect(parseConfirmMode('yes')).toBeNull();
		expect(parseConfirmMode(undefined)).toBeNull();
	});
});

describe('confirmTargetToken', () => {
	it('uses local for Docker and the project ref for remotes', () => {
		expect(confirmTargetToken(resolveDeployTarget('local'))).toBe('local');
		expect(confirmTargetToken(resolveDeployTarget('production'))).toBe(PRODUCTION_PROJECT_REF);
	});
});

describe('matchesConfirmTargetToken', () => {
	it('accepts an exact trimmed match and rejects other input', () => {
		expect(matchesConfirmTargetToken(` ${PRODUCTION_PROJECT_REF} `, PRODUCTION_PROJECT_REF)).toBe(true);
		expect(matchesConfirmTargetToken('local', 'local')).toBe(true);
		expect(matchesConfirmTargetToken('LOCAL', 'local')).toBe(false);
		expect(matchesConfirmTargetToken(PRODUCTION_PROJECT_REF.slice(0, 5), PRODUCTION_PROJECT_REF)).toBe(false);
	});
});

describe('mergeRuntimeEnv', () => {
	it('lets runtime file entries override process env', () => {
		expect(
			mergeRuntimeEnv(
				{ SUPABASE_DB_PASSWORD: 'from-process', OTHER: 'keep' },
				{ SUPABASE_DB_PASSWORD: 'from-file' },
			),
		).toEqual({ SUPABASE_DB_PASSWORD: 'from-file', OTHER: 'keep' });
	});
});

describe('pickDbPassword', () => {
	it('reads plain SUPABASE_DB_PASSWORD', () => {
		expect(pickDbPassword({ SUPABASE_DB_PASSWORD: ' from-file ' })).toBe('from-file');
		expect(pickDbPassword({ SUPABASE_DB_PASSWORD_TEST: 'ignored' })).toBeNull();
		expect(pickDbPassword({})).toBeNull();
	});
});

describe('parseEnvFileKeys and parseEnvFileEntries', () => {
	const sample = `
# comment
RESEND_API_KEY=re_abc
RESEND_FROM_EMAIL="noreply@example.com"
EMPTY=
=novalue
STRIPE_SECRET_KEY='sk_test_x'
`;

	it('parses keys and skips blanks, comments, and invalid lines', () => {
		expect(parseEnvFileKeys(sample)).toEqual(['RESEND_API_KEY', 'RESEND_FROM_EMAIL', 'EMPTY', 'STRIPE_SECRET_KEY']);
	});

	it('parses entries and strips matching quotes', () => {
		expect(parseEnvFileEntries(sample)).toEqual({
			RESEND_API_KEY: 're_abc',
			RESEND_FROM_EMAIL: 'noreply@example.com',
			EMPTY: '',
			STRIPE_SECRET_KEY: 'sk_test_x',
		});
	});
});

describe('missingRequiredSecretNames', () => {
	it('returns empty when all required secrets are non-empty', () => {
		const entries: Record<string, string> = {};
		for (const name of REQUIRED_SECRET_NAMES) {
			entries[name] = 'value';
		}
		expect(missingRequiredSecretNames(entries)).toEqual([]);
	});

	it('lists missing and blank required secrets in required order', () => {
		expect(
			missingRequiredSecretNames({
				RESEND_API_KEY: '  ',
				STRIPE_SECRET_KEY: 'sk_test',
			}),
		).toEqual(['RESEND_API_KEY', 'RESEND_FROM_EMAIL', 'STRIPE_WEBHOOK_SECRET']);
	});
});

describe('staleSecretNames', () => {
	it('keeps desired custom secrets and drops orphans', () => {
		expect(
			staleSecretNames(
				['RESEND_API_KEY', 'LOVABLE_API_KEY', 'VITE_OLD'],
				['RESEND_API_KEY', 'STRIPE_SECRET_KEY'],
			),
		).toEqual(['LOVABLE_API_KEY', 'VITE_OLD']);
	});

	it('never marks SUPABASE_* names as stale', () => {
		expect(isReservedSecretName('SUPABASE_URL')).toBe(true);
		expect(isReservedSecretName('RESEND_API_KEY')).toBe(false);
		expect(
			staleSecretNames(['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'OLD_CUSTOM'], ['RESEND_API_KEY']),
		).toEqual(['OLD_CUSTOM']);
	});

	it('returns empty when remote matches desired', () => {
		expect(staleSecretNames(['A', 'B'], ['A', 'B'])).toEqual([]);
	});
});

describe('parseSecretsListJson', () => {
	it('parses string arrays and name objects', () => {
		expect(parseSecretsListJson('["A","B"]')).toEqual(['A', 'B']);
		expect(parseSecretsListJson('[{"name":"RESEND_API_KEY"},{"name":"STRIPE_SECRET_KEY"}]')).toEqual([
			'RESEND_API_KEY',
			'STRIPE_SECRET_KEY',
		]);
	});

	it('returns empty for blank input and throws for non-arrays', () => {
		expect(parseSecretsListJson('')).toEqual([]);
		expect(parseSecretsListJson('   ')).toEqual([]);
		expect(() => parseSecretsListJson('{"name":"x"}')).toThrow('secrets list JSON must be an array');
	});
});

describe('parseManagedStackListJson', () => {
	it('reads stack rows and skips incomplete entries', () => {
		expect(
			parseManagedStackListJson(
				JSON.stringify({
					stacks: [
						{ id: 'aaa', project_root: '/workspace', owner: 'reachable' },
						{ id: '', project_root: '/workspace', owner: 'reachable' },
						{ id: 'bbb', project_root: '/other', owner: 1 },
					],
				}),
			),
		).toEqual([{ id: 'aaa', project_root: '/workspace', owner: 'reachable' }]);
	});

	it('returns empty for blank input and throws when stacks is missing', () => {
		expect(parseManagedStackListJson('')).toEqual([]);
		expect(() => parseManagedStackListJson('{"message":""}')).toThrow(
			'stack list JSON must include a stacks array',
		);
	});
});

describe('reachableStackIdsForProject', () => {
	it('keeps reachable stacks for this project root and ignores others', () => {
		expect(
			reachableStackIdsForProject(
				[
					{ id: 'same-running', project_root: '/workspace', owner: 'reachable' },
					{ id: 'same-stopped', project_root: '/workspace', owner: 'unavailable' },
					{ id: 'other-running', project_root: '/other-app', owner: 'reachable' },
				],
				'/workspace',
			),
		).toEqual(['same-running']);
	});

	it('treats equivalent project roots as the same project', () => {
		expect(
			reachableStackIdsForProject(
				[{ id: 'normalized', project_root: '/workspace/scripts/../', owner: 'reachable' }],
				'/workspace',
			),
		).toEqual(['normalized']);
	});
});

describe('buildLocalSupabaseDotEnv', () => {
	it('trims RESEND_API_KEY into the Auth SMTP env entries', () => {
		expect(parseEnvFileEntries(buildLocalSupabaseDotEnv({ RESEND_API_KEY: ' re_local ' }))).toEqual({
			RESEND_API_KEY: 're_local',
		});
	});
});

describe('configPushEnvFromSecrets', () => {
	it('returns a trimmed RESEND_API_KEY overlay for config push', () => {
		expect(configPushEnvFromSecrets({ RESEND_API_KEY: ' re_prod ', RESEND_FROM_EMAIL: 'x@y.z' })).toEqual({
			RESEND_API_KEY: 're_prod',
		});
	});

	it('returns null when RESEND_API_KEY is missing or blank', () => {
		expect(configPushEnvFromSecrets({})).toBeNull();
		expect(configPushEnvFromSecrets({ RESEND_API_KEY: '   ' })).toBeNull();
	});
});

describe('envEntriesEqual', () => {
	it('returns true for the same keys and values regardless of key order', () => {
		expect(envEntriesEqual({ A: '1', B: '2' }, { B: '2', A: '1' })).toBe(true);
	});

	it('returns false when a value differs, a key is missing, or an extra key exists', () => {
		expect(envEntriesEqual({ A: '1' }, { A: '2' })).toBe(false);
		expect(envEntriesEqual({ A: '1', B: '2' }, { A: '1' })).toBe(false);
		expect(envEntriesEqual({ A: '1' }, { A: '1', B: '2' })).toBe(false);
	});
});

describe('PUSH_ALL_STEPS', () => {
	it('runs migrations then secrets then config then functions', () => {
		expect(PUSH_ALL_STEPS).toEqual(['migrations', 'secrets', 'config', 'functions']);
	});
});

describe('parseYesNoAnswer', () => {
	it('accepts yes variants and rejects no variants', () => {
		expect(parseYesNoAnswer('y', false)).toBe(true);
		expect(parseYesNoAnswer('YES', false)).toBe(true);
		expect(parseYesNoAnswer('n', true)).toBe(false);
		expect(parseYesNoAnswer('No', true)).toBe(false);
	});

	it('uses defaultYes for blank and unknown answers', () => {
		expect(parseYesNoAnswer('', true)).toBe(true);
		expect(parseYesNoAnswer('   ', false)).toBe(false);
		expect(parseYesNoAnswer('maybe', true)).toBe(true);
		expect(parseYesNoAnswer('maybe', false)).toBe(false);
	});
});
