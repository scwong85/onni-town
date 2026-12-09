import { it } from 'vitest';
import { runStamps } from './grid';

it('Stamp table, shard 0', () => runStamps(0, 4));
