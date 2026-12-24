// From here on, the app's own network code talks to the server of this machine.
import { LocalServer } from './local.ts';

export const server = await LocalServer.start();
globalThis.fetch = server.fetch as typeof fetch;
