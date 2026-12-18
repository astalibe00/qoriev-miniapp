// Loaded with `node --import`: swaps the Neon driver for an in-memory Postgres (PGlite) during tests.
import { register } from 'node:module';
register('./hooks.mjs', import.meta.url);
