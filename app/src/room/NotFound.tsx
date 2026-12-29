import { Link } from 'react-router';
import Stage from './Stage';
import { WALLS } from './walls';

export default function NotFound() {
  return (
    <main className="min-h-full">
      <Stage wall={WALLS.plain} lines={['あれ？']} className="h-[50svh]" />
      <div className="relative mx-auto -mt-5 max-w-md px-5 pb-12">
        <h1 className="r-h">ページが見つかりません</h1>
        <Link to="/" className="r-btn r-main mt-6 w-full">トップへ</Link>
      </div>
    </main>
  );
}
