import { it } from 'vitest';
import { runStamps } from './grid';

it('Stamp table, shard 3', () => runStamps(3, 4));
