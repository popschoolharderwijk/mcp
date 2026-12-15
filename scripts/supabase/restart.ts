/**
 * bun run supabase:restart
 *
 * Local stack recycle: stop reachable stacks for this project root, then
 * `supabase start --runtime native --eager` (same flags as `.devcontainer/compose.yml`).
 * Reloads `supabase/functions/.env`. Port forwards from the container entrypoint stay up.
 */

import { fail, localStackStartHint, restartLocalSupabaseStack } from './runHelpers.ts';

async function main(): Promise<void> {
	if (process.argv[2] !== undefined) {
		fail('Usage: bun run supabase:restart');
	}

	console.log(`Recycling local Supabase stack (stop reachable project stacks → \`${localStackStartHint()}\`)…`);
	await restartLocalSupabaseStack();
	console.log('Done.');
}

await main();
