const { spawnSync } = require("node:child_process");

const result = spawnSync(process.execPath, [require.resolve("next/dist/bin/next"), "build", "--webpack"], {
  env: { ...process.env, NEXT_PUBLIC_FLEETGUARD_DEMO: "1" },
  stdio: "inherit",
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
