// Runs as `preinstall`: blocks installing with npm and yarn (without downloading anything).
const agent = process.env.npm_config_user_agent ?? "";

if (!agent.startsWith("pnpm/")) {
  console.error("\nThis project uses pnpm only. Run: pnpm install\n");
  process.exit(1);
}
