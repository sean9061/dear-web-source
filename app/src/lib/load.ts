// Getting files on a phone that goes in and out of reach: nothing waits for ever, and one lost request is asked for again.

/** AbortSignal.timeout is missing on older iPhones. */
export function within(ms: number): AbortSignal { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; }
/** Rejects when `p` takes longer. */
export const orFail = <T>(p: Promise<T>, ms: number, what: string) => new Promise<T>((yes, no) => { const t = setTimeout(() => no(new Error(`timeout: ${what}`)), ms); p.then(yes, no).finally(() => clearTimeout(t)); });

/** A JSON file of ours, asked for up to three times. A page that is sent instead of a missing file is an error too. */
export async function getFile<T>(url: string): Promise<T> {
  for (let n = 0; ; n++) {
    try {
      const r = await fetch(url, { signal: within(12_000) });
      if (!r.ok) throw new Error(`${url} ${r.status}`);
      return await r.json() as T;
    } catch (e) {
      if (n >= 2) throw e;
      await new Promise((go) => setTimeout(go, 500 * 3 ** n));
    }
  }
}
