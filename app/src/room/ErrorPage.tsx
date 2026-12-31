// Shown when a page cannot be drawn: its files could not be loaded, or something in it failed. Nothing of the 3D here, that may be
// what failed.
import { useEffect } from 'react';
import { useRouteError } from 'react-router';
import { track } from '@/lib/track';

const AGAIN = 'webar.reloaded';

/** After a new version is published, a page opened before it asks for files that are gone. Loading it anew is all it needs. */
const gone = (e: unknown) => /dynamically imported module|module script|Importing a module|preload CSS/i.test(String(e));
/** Once: without a connection it would go round and round. */
function reloadOnce() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(AGAIN) ?? 0) < 60_000) return false;
    sessionStorage.setItem(AGAIN, String(Date.now()));
  } catch { return false; }
  location.reload();
  return true;
}

export default function ErrorPage() {
  const error = useRouteError();
  useEffect(() => {
    if (gone(error) && reloadOnce()) return;
    track('error', undefined, { where: 'page', message: String(error).slice(0, 200) });
  }, [error]);
  return (
    <main className="grid min-h-full place-items-center px-5">
      <div className="w-full max-w-md py-12">
        <h1 className="r-h">うまく開けませんでした</h1>
        <p className="mt-3">電波のよい所で、もう一度開いてみてください。LINE などの中で開いているときは、Safari や Chrome で開くと直ることがあります。</p>
        <button type="button" onClick={() => location.reload()} className="r-btn r-main mt-6 w-full">もう一度開く</button>
        <a href="/" className="r-btn r-plain mt-4 w-full">トップへ</a>
      </div>
    </main>
  );
}
