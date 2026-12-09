import { it } from 'vitest';
import { runStamps } from './grid';

it('Stamp table, shard 1', () => runStamps(1, 4));
