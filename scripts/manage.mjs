import { manage } from "./lib.mjs";

const args = process.argv.slice(2);

manage(args).catch((error) => {
  process.stderr.write(`\nCommand failed: ${error.message}\n`);
  process.exit(1);
});
