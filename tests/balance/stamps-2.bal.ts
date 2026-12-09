import { it } from 'vitest';
import { runStamps } from './grid';

it('Stamp table, shard 2', () => runStamps(2, 4));
