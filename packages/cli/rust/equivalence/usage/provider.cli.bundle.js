// The provider CLI as the image runs it (`node /usr/src/app/provider.cli.bundle.js`), for
// generate-usage.ts: argv.ts's processArgs on this process's command line.
import { getPair } from "@prosopo/keyring";
import { processArgs } from "../../../src/argv.ts";
import getConfig from "../../../src/prosopo.config.ts";

const pair = getPair("//Alice");
await processArgs(process.argv, pair, pair, getConfig());
