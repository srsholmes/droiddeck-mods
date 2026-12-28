import { extract, type Wanted } from "./extract.ts";
import type { ByteReader } from "./pkg.ts";

export interface StartJob {
  manifest: Uint8Array;
  wanted: Wanted[];
}
export type FromWorker = { ready: true } | { more: true } | { name: string; picture: Blob } | { done: true } | { error: string };
export type ToWorker = StartJob | { chunk: Uint8Array | null };

interface Scope {
  postMessage(message: FromWorker): void;
  onmessage: ((e: { data: ToWorker }) => void) | null;
}

/** The worker's side: the page reads the file and hands it over in pieces, because only the page is sure to reach /game/. */
export function runWorker(scope: Scope): void {
  let arrived: ((chunk: Uint8Array | null) => void) | undefined;
  const reader: ByteReader = {
    async read() {
      const chunk = await new Promise<Uint8Array | null>((resolve) => {
        arrived = resolve;
        scope.postMessage({ more: true });
      });
      return chunk ? { done: false, value: chunk } : { done: true };
    },
  };
  scope.onmessage = ({ data }) => {
    if ("chunk" in data) return arrived?.(data.chunk);
    extract(data.manifest, reader, data.wanted, (name, picture) => scope.postMessage({ name, picture })).then(
      () => scope.postMessage({ done: true }),
      (e) => scope.postMessage({ error: String(e) }),
    );
  };
  scope.postMessage({ ready: true });
}

/** Runs one package through a worker, or on this thread when a worker will not start. */
export async function decode(job: StartJob, stream: ReadableStream<Uint8Array>, onPicture: (name: string, picture: Blob) => void): Promise<void> {
  const reader = stream.getReader();
  try {
    let worker: Worker | undefined;
    try {
      worker = await startWorker();
    } catch (e) {
      console.warn(`[art] no worker, decoding on the page: ${e}`);
    }
    if (!worker) return await extract(job.manifest, reader, job.wanted, onPicture);
    await throughWorker(worker, job, reader, onPicture);
  } finally {
    reader.cancel().catch(() => {});
  }
}

let script: Promise<string> | undefined;

/** The page's own script again, from a blob: main.tsx sees that there is no document and becomes the worker. */
async function startWorker(): Promise<Worker> {
  script ??= (async () => {
    const src = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src;
    if (!src) throw new Error("no page script");
    const r = await fetch(src);
    if (!r.ok) throw new Error(`page script: ${r.status}`);
    return URL.createObjectURL(new Blob([await r.text()], { type: "text/javascript" }));
  })();
  return whenReady(new Worker(await script, { type: "module" }), 10_000);
}

/** A worker that cannot load says so only later, or never. So wait for its first word, while the page can still do the work itself. */
export function whenReady(worker: Worker, ms: number): Promise<Worker> {
  return new Promise<Worker>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("the art worker did not start")), ms);
    worker.onmessage = () => (clearTimeout(timer), resolve(worker));
    worker.onerror = (e) => (clearTimeout(timer), reject(new Error(e.message || "the art worker did not start")));
  }).catch((e) => {
    worker.terminate();
    throw e;
  });
}

function throughWorker(worker: Worker, job: StartJob, reader: ByteReader, onPicture: (name: string, picture: Blob) => void): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const send = (message: ToWorker, move: Transferable[] = []) => worker.postMessage(message, move);
    worker.onerror = (e) => reject(new Error(e.message || "the art worker stopped"));
    worker.onmessage = async ({ data }: MessageEvent<FromWorker>) => {
      if ("ready" in data) return;
      if ("name" in data) return onPicture(data.name, data.picture);
      if ("done" in data) return resolve();
      if ("error" in data) return reject(new Error(data.error));
      try {
        const { done, value } = await reader.read();
        // A piece may be a view on a larger buffer; only a whole one can be moved.
        if (done || !value) send({ chunk: null });
        else if (value.byteLength === value.buffer.byteLength) send({ chunk: value }, [value.buffer]);
        else send({ chunk: value });
      } catch (e) {
        reject(e);
      }
    };
    send(job);
  }).finally(() => worker.terminate());
}
