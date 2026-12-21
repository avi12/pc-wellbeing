// The program of an installed version: Node with this file built in (a single executable application). Named no
// script, it runs main.js beside it, as the Start menu, Add or remove programs and an update start it; named one of
// the app's own scripts (the window's process, the Run key's main.js), it runs that one, as node would
import { createRequire } from "node:module";
import path from "node:path";

// A single executable sees itself twice: as the program and as the script
const FIRST_ARGUMENT = 2;
const NOT_FOUND = -1;

const folder = path.dirname(process.execPath);
const args = process.argv.slice(FIRST_ARGUMENT);
const named = args.findIndex(arg => arg.endsWith(".js") && path.dirname(path.resolve(arg)) === folder);
const script = named === NOT_FOUND ? path.join(folder, "main.js") : path.resolve(args[named]);
process.argv = [process.execPath, script, ...args.slice(named + 1)];
// The bundles have no top-level await, so require loads them as the ES modules they are
createRequire(script)(script);
