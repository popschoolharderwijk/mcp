#!/usr/bin/env bash
# Seed bind-mounted agent HOME. Image-layer skel under /workspace is hidden by the
# repo mount, so interactive bash config must be written here at container start.
set -euo pipefail

: "${HOME:?HOME must be set}"

mkdir -p \
	"$HOME" \
	"${TMPDIR:-/workspace/.tmp}" \
	"${XDG_CONFIG_HOME:-$HOME/.config}" \
	"${XDG_CACHE_HOME:-$HOME/.cache}" \
	"$HOME/.opencode-cursor" \
	"${XDG_CONFIG_HOME:-$HOME/.config}/opencode"

# Dev Containers drops CommonJS helpers in TMPDIR. Node walks up to
# /workspace/package.json ("type": "module") and would load those helpers as ESM.
printf '%s\n' '{"type":"commonjs"}' >"${TMPDIR:-/workspace/.tmp}/package.json"

# Thin entrypoint only — edit docker/agent.bashrc for prompt, aliases, and colors.
cat >"$HOME/.bashrc" <<'EOF'
# Managed entrypoint for the container agent user. Real config: docker/agent.bashrc.
[ -f /workspace/docker/agent.bashrc ] && . /workspace/docker/agent.bashrc
EOF

if [ ! -f "$HOME/.profile" ]; then
	cat >"$HOME/.profile" <<'EOF'
# if running bash
if [ -n "${BASH_VERSION:-}" ]; then
	if [ -f "$HOME/.bashrc" ]; then
		. "$HOME/.bashrc"
	fi
fi
EOF
fi

# Seed OpenCode config (MarByteBeep/opencode-config shape) when missing.
# Existing files win so local edits survive container restarts, except required
# TUI plugins from docker/opencode-config/cli.json which are always merged in.
OPENCODE_SEED="/workspace/docker/opencode-config"
OPENCODE_CFG="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
if [ -d "$OPENCODE_SEED" ]; then
	if [ ! -f "$OPENCODE_CFG/opencode.json" ]; then
		cp "$OPENCODE_SEED/opencode.json" "$OPENCODE_CFG/opencode.json"
	fi
	if [ -f "$OPENCODE_SEED/cli.json" ]; then
		if [ ! -f "$OPENCODE_CFG/cli.json" ]; then
			cp "$OPENCODE_SEED/cli.json" "$OPENCODE_CFG/cli.json"
		else
			# Merge seed TUI plugins into an existing cli.json without wiping local options.
			SEED_CLI="$OPENCODE_SEED/cli.json" LIVE_CLI="$OPENCODE_CFG/cli.json" bun --eval '
const seedPath = process.env.SEED_CLI;
const livePath = process.env.LIVE_CLI;
const seed = await Bun.file(seedPath).json();
const live = await Bun.file(livePath).json();
const seedPlugins = Array.isArray(seed.plugins) ? seed.plugins : [];
const livePlugins = Array.isArray(live.plugins) ? live.plugins : [];
const seedNames = new Set(
	seedPlugins.map((entry) =>
		typeof entry === "string" ? entry : entry?.package,
	).filter(Boolean),
);
const merged = [...livePlugins];
for (const name of seedNames) {
	const already = merged.some((entry) =>
		(typeof entry === "string" ? entry : entry?.package) === name,
	);
	if (!already) merged.push(name);
}
const next = {
	...live,
	$schema: live.$schema ?? seed.$schema ?? "https://opencode.ai/v2/cli.json",
	plugins: merged,
};
await Bun.write(livePath, `${JSON.stringify(next, null, "\t")}\n`);
'
		fi
	fi
	if [ -d "$OPENCODE_SEED/agents" ]; then
		mkdir -p "$OPENCODE_CFG/agents"
		for f in "$OPENCODE_SEED/agents"/*; do
			[ -f "$f" ] || continue
			base=$(basename "$f")
			if [ ! -f "$OPENCODE_CFG/agents/$base" ]; then
				cp "$f" "$OPENCODE_CFG/agents/$base"
			fi
		done
	fi
	if [ -d "$OPENCODE_SEED/commands" ]; then
		mkdir -p "$OPENCODE_CFG/commands"
		for f in "$OPENCODE_SEED/commands"/*; do
			[ -f "$f" ] || continue
			base=$(basename "$f")
			if [ ! -f "$OPENCODE_CFG/commands/$base" ]; then
				cp "$f" "$OPENCODE_CFG/commands/$base"
			fi
		done
	fi
fi
