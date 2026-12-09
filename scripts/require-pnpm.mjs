// Uruchamiany jako `preinstall`: blokuje instalację przez npm i yarn (bez pobierania czegokolwiek).
const agent = process.env.npm_config_user_agent ?? "";

if (!agent.startsWith("pnpm/")) {
  console.error("\nTen projekt używa wyłącznie pnpm. Użyj: pnpm install\n");
  process.exit(1);
}
