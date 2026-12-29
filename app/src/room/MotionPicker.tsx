// The 動き step: how the message makes its entrance. A choice plays at once in the view above.
import { AIRS, BURSTS, ENTERS, type Motion } from '@shared/motion';
import { Choices, type IconName } from './ui';

export function MotionPicker({ value, onChange, onAgain }: { value: Motion; onChange: (m: Motion) => void; onAgain: () => void }) {
  const group = <K extends keyof Motion>(key: K, title: string, list: readonly { id: Motion[K]; label: string }[], cols: string) => (
    <section>
      <h2 className="mb-3 font-extrabold">{title}</h2>
      <Choices label={title} list={list} value={value[key]} onPick={(id) => (value[key] === id ? onAgain() : onChange({ ...value, [key]: id }))} cols={cols} icon={(id) => id as IconName} />
    </section>
  );
  return (
    <div className="flex flex-col gap-6">
      {group('enter', '出てくる動き', ENTERS, 'grid-cols-3 gap-3')}
      {group('burst', '出た瞬間', BURSTS, 'grid-cols-5 gap-2.5')}
      {group('air', 'まわりに降るもの', AIRS, 'grid-cols-3 gap-3')}
    </div>
  );
}
