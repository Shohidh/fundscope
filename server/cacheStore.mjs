import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const defaultCachePath = process.env.VERCEL
    ? path.join(tmpdir(), 'fundscope-stock-valuations.json')
    : '.data/stock-valuations.json';
const cachePath = path.resolve(process.env.VALUATION_CACHE_FILE || defaultCachePath);
let memory;
let writeQueue = Promise.resolve();

async function load() {
    if (memory) return memory;
    try { memory = JSON.parse(await readFile(cachePath, 'utf8')); }
    catch { memory = { mappings: {}, reports: {}, observations: {} }; }
    memory.mappings ??= {};
    memory.reports ??= {};
    memory.observations ??= {};
    return memory;
}

export async function cacheGet(section, key) {
    const data = await load();
    return data[section]?.[key] ?? null;
}

export async function cacheSet(section, key, value) {
    const data = await load();
    data[section][key] = value;
    writeQueue = writeQueue.then(async () => {
        await mkdir(path.dirname(cachePath), { recursive: true });
        await writeFile(cachePath, JSON.stringify(data), 'utf8');
    });
    await writeQueue;
}
