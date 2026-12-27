import { deflateRaw, inflateRawSync } from 'node:zlib';
import { promisify } from 'node:util';
import type { DocumentPacker } from '../src/lib/upstreamJsonCache';

const deflate = promisify(deflateRaw);

/**
 * How the cache holds operators' larger metadata documents between their reads: deflated, in a worker thread, as one
 * piece of memory outside the heap that the garbage collector traces. Parsed, zones are lists of lists of numbers, an
 * object for each corner of each area. A copy of its exact size: zlib's answer is a slice of a 16 KB or larger piece of
 * Node's shared 64 KB pool, which it would keep whole, 47 MB for 1,000 documents of 5 KB packed.
 */
export const documentPacker: DocumentPacker = {
  pack: async text => new Uint8Array(await deflate(text, { level: 1 })),
  unpack: packed => inflateRawSync(packed).toString('utf8'),
  minChars: 20_000,
};
