// Local tests and the packager read the same AY icon as the public site.
// The deployed module contains only the resulting string, with no filesystem API.
import { readFileSync } from 'node:fs';
export default readFileSync(new URL('../dist/favicon.png', import.meta.url)).toString('base64');
