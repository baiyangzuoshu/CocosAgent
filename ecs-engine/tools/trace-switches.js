import { switches } from '../tests/fixtures/switches.js';
import { probeWeb } from './probe-web.js';

const { rounds, dropped, final, disposed } = await probeWeb('.m4', 'switches', switches, 100);
console.log({ rounds, dropped, final, disposed });
