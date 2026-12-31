// S-02〜S-08: name, message, photos, and last a ready-made design (its letters, objects and entrance can be changed further). The room
// starts empty: what is answered appears in it, and the design arrives with its own step.
// Then the preview on the whole screen (?preview=1, and =ar for AR, =see for the recipient's screens) and the link (S-09). It is all one page, so that the
// back button returns from the preview with everything still filled in.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { countLetters, letters } from '@shared/emoji';
import { presetById } from '@shared/presets';
import { DESIGNS, photoSpot, startItems, startMotion, withPhotos } from '@shared/designs';
import { isWords, MAX_PHOTOS, type Item } from '@shared/items';
import type { Motion } from '@shared/motion';
import { CALLS, LETTER_LIMITS, type Lettering, type LetterStyle } from '@shared/lettering';
import { LIMITS, messageInput, stripUnsupported, unsupportedChars, type MessageInput, type MessageView } from '@shared/message';
import { partSpots, type Line } from '@/three/lettering';
import { SAMPLE_PHOTO } from '@/three/presets/common';
import { wordsDrop } from '@/three/lettering';
import { Viewer3D, type Viewer3DHandle } from '@/three/Viewer3D';
import { createMessage, rememberSent } from '@/lib/api';
import { dropDraft, findDraft, saveDraft } from '@/lib/draft';
import { preparePhoto, type PreparedPhoto } from '@/lib/photo';
import { checkPhoto, preloadModeration } from '@/lib/moderation';
import { PARENT_KEY, track } from '@/lib/track';
import NotFound from './NotFound';
import { Shell } from './Shell';
import { EditButton, ErrorText, Icon } from './ui';
import { FLOOR, wallOf } from './walls';
import { Decorate, useArrange } from './Decorate';
import { DesignPicker, FINE, FineRow } from './DesignPicker';
import { LetterPicker } from './LetterPicker';
import { MotionPicker } from './MotionPicker';
import { Preview } from './Preview';

interface FormValues { title: string; recipientName: string; body: string; senderName: string; colorTheme: string }
// the way through; then what the デザイン step leads on to
const STEPS = ['名前', 'メッセージ', '写真', 'デザイン'], NAME = 0, MESSAGE = 1, PHOTO = 2, DESIGN = 3, LETTERS = 4, DECORATE = 5, MOTION = 6;
/** Everything a design sets. */
interface Look { presetId: string; title: string; colorTheme: string; style: LetterStyle; motion: Motion; items: Item[] }
const NOT_YET: Motion = { enter: 'pop', burst: 'none', air: 'none' }; // before the design
type Photo = PreparedPhoto & { moderation: string };
/** What stands in the empty fields, and half transparent in the room until something is written. */
const NAME_EXAMPLE = 'さくら', FROM_EXAMPLE = 'ゆうと';
const EXAMPLE: Record<string, string> = {
  christmas: 'メリークリスマス！\n楽しい冬休みを過ごしてね',
  birthday: 'お誕生日おめでとう！\n素敵な一年になりますように',
  newyear: '昨年はありがとう\n今年もよろしくね',
};

/** What to do in a step: short, and never in polite form. Gone while the keyboard is up: the field needs the room. */
const Ask = ({ children, more }: { children: string; more?: string }) => (
  <div className="group-data-typing/shell:hidden"><h1 className="text-xl font-extrabold leading-snug">{children}</h1>{more && <p className="mt-0.5 text-sm text-sub">{more}</p>}</div>
);

export default function Create() {
  const { presetId: opened = '' } = useParams();
  const [kept] = useState(() => findDraft(opened)); // written before in this tab, and not sent
  const [presetId, setPresetId] = useState(kept?.presetId ?? opened); // changes together with what the design sets; the address follows
  const preset = presetById(presetId);
  const navigate = useNavigate();
  const { register, handleSubmit, watch, setValue, setError, clearErrors, formState: { errors } } = useForm<FormValues>({
    defaultValues: kept ? { title: kept.title, recipientName: kept.recipientName, body: kept.body, senderName: kept.senderName, colorTheme: kept.colorTheme } : { title: preset?.title ?? '', recipientName: '', body: '', senderName: '', colorTheme: preset?.themes[0].id ?? '' },
  });
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [notice, setNotice] = useState<{ text: string; undo?: () => void; label?: string } | null>(null);
  const noticeTimer = useRef(0);
  const [submitError, setSubmitError] = useState('');
  const [params] = useSearchParams();
  const [ready, setReady] = useState<MessageInput | null>(null); // checked, on the preview
  const [made, setMade] = useState<{ token: string; of: string; kept: boolean } | null>(null);
  const [making, setMaking] = useState(false);
  const asked = params.get('preview'), screen = ready ? asked : null, over = screen === 'ar' || screen === 'see' ? screen : null;
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState(kept?.step ?? NAME);
  const [designed, setDesigned] = useState(kept?.designed ?? false); // the design step has been reached: from then on the whole design is shown
  const [motion, setMotion] = useState<Motion>(() => kept?.motion ?? startMotion(presetId));
  const [call, setCall] = useState<Lettering['call']>(kept?.call ?? 'さん');
  const [style, setStyle] = useState<LetterStyle>(() => kept?.style ?? (DESIGNS[presetId] ?? Object.values(DESIGNS)[0]).letters);
  const viewer = useRef<Viewer3DHandle>(null);
  const showNow = useRef<(l: Look) => void>(() => {});
  const arrange = useArrange(withPhotos(startItems(presetId), photos.length), kept?.items.filter((i) => i.k !== 'photo'));
  const samplePhoto = step === PHOTO && !photos.length && !(params.get('preview') && ready);
  const standing = useMemo(() => {
    const list = designed ? arrange.items : arrange.items.filter((i) => isWords(i.k) || i.k === 'photo');
    return samplePhoto ? [...list, { ...photoSpot(arrange.items, 0), id: SAMPLE_PHOTO }] : list;
  }, [designed, arrange.items, samplePhoto]);
  const lowered = useRef({ of: standing, drop: 0, items: standing });
  const [fromAbove, setFromAbove] = useState(false);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (preset) track('create_start', undefined, { preset: preset.id }); }, []);
  // how far they get: each step once
  const reached = useRef(new Set<string>());
  const reach = (what: string | undefined) => { if (what && !reached.current.has(what)) { reached.current.add(what); track('create_step', undefined, { step: what }); } };
  const shots = useRef(photos);
  shots.current = photos;
  useEffect(() => () => { for (const p of shots.current) URL.revokeObjectURL(p.url); }, []);
  const looking = !!screen;
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { panel.current?.scrollTo(0, 0); }, [step]);
  useEffect(() => { if (looking) viewer.current?.replay(); }, [looking]);
  useEffect(() => {
    if (!asked) setReady(null); // back to filling in: to be checked again
    else if (!ready) navigate('.', { replace: true }); // reloaded, or the forward button
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked]);
  const onShow = useCallback((what: 'ar' | 'see' | null) => { if (what) navigate(`?preview=${what}`); else navigate(-1); }, [navigate]);

  const tell = (text: string, undo?: () => void, label = '元に戻す') => {
    setNotice({ text, undo, label });
    clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), undo ? 8000 : 5000);
  };

  const v = watch();
  const writing = JSON.stringify({ presetId, step, designed, title: v.title, recipientName: v.recipientName, body: v.body, senderName: v.senderName, colorTheme: v.colorTheme, call, style, motion, items: arrange.plain(), photos: photos.length });
  const opening = useRef(writing);
  useEffect(() => { if (writing !== opening.current && preset) { opening.current = ''; saveDraft(JSON.parse(writing)); } }, [writing, preset]);
  useEffect(() => {
    if (kept) tell(kept.photos ? '書きかけの続きです。写真はもう一度選んでください' : '書きかけの続きです', () => { dropDraft(); location.reload(); }, 'はじめから');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!preset) return <NotFound />;

  const theme = preset.themes.find((t) => t.id === v.colorTheme) ?? preset.themes[0];

  const lettering: Lettering = { ...style, call, title: designed ? v.title.trim() : '' };
  const samples: Line[] = looking ? [] : step === NAME ? (v.recipientName.trim() ? [] : ['name']) : step === MESSAGE ? [...(v.body.trim() ? [] : ['body' as const]), ...(v.senderName.trim() ? [] : ['from' as const])] : [];
  const or = (line: Line, text: string, example: string) => (samples.includes(line) ? example : text);
  const words = { title: preset.title, recipientName: or('name', v.recipientName.trim(), NAME_EXAMPLE), body: or('body', v.body, EXAMPLE[preset.scene]), senderName: or('from', v.senderName, FROM_EXAMPLE), color: theme.color, lettering, samples };
  const spots = () => partSpots(words);

  // one tap: arrangement, letters, color and entrance together. The words stay, except a heading that came with the design.
  const start = DESIGNS[preset.id];
  const edited = arrange.changed || v.colorTheme !== preset.themes[0].id || JSON.stringify([style, motion]) !== JSON.stringify([start.letters, start.motion]);
  const show = (l: Look) => {
    setValue('title', l.title);
    setValue('colorTheme', l.colorTheme);
    setStyle(l.style);
    setMotion(l.motion);
    arrange.load(l.items);
    setPresetId(l.presetId);
    if (l.presetId !== preset.id) navigate(`/create/${l.presetId}`, { replace: true });
  };
  const pickDesign = (id: string) => {
    if (id === preset.id && !edited) { viewer.current?.replay(); return; }
    const to = presetById(id)!, d = DESIGNS[id], before: Look = { presetId: preset.id, title: v.title, colorTheme: v.colorTheme, style, motion, items: arrange.plain() };
    show({ presetId: id, title: v.title === preset.title ? to.title : v.title, colorTheme: to.themes[0].id, style: d.letters, motion: d.motion, items: withPhotos(d.items, photos.length) });
    if (edited) tell('細かく変えたところも入れかわりました', () => { showNow.current(before); setNotice(null); }); else setNotice(null);
  };
  showNow.current = show;

  // S-04: characters we cannot draw in 3D are removed with a notice, and so is what is too long. Counted here and not with
  // maxLength, for which an emoji is 2 to 15 letters. While Japanese is being converted nothing is cut: that would break it.
  const keepDrawable = (field: keyof FormValues, max: number) => {
    const check = (typed: string, converting: boolean) => {
      const value = converting ? typed : typed.normalize('NFC'); // カ and ゛ pasted as two become ガ
      const good = stripUnsupported(value), kept = converting || countLetters(good) <= max ? good : letters(good).slice(0, max).join('');
      if (kept === typed) return;
      setValue(field, kept);
      const bad = unsupportedChars(value).filter((l) => !stripUnsupported(l));
      if (bad.length) tell(`「${bad.join('')}」は立体で出せないので外しました`);
      else if (kept !== good) tell(`${max}文字までです`);
    };
    return {
      ...register(field, { onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => check(e.target.value, !!(e.nativeEvent as InputEvent).isComposing) }),
      onCompositionEnd: (e: React.CompositionEvent<HTMLInputElement | HTMLTextAreaElement>) => check(e.currentTarget.value, false),
    };
  };

  // the check takes seconds, and the design may be changed meanwhile
  const now = useRef({ arrange, presetId, photos });
  now.current = { arrange, presetId, photos };
  async function onPhotos(files: File[]) {
    if (!files.length) return;
    setPhotoError(files.length > MAX_PHOTOS - photos.length ? `写真は${MAX_PHOTOS}枚までです。先に選んだ分だけ入れました` : '');
    setPhotoBusy(true);
    const good: Photo[] = [];
    for (const file of files.slice(0, MAX_PHOTOS - photos.length)) try {
      const p = await preparePhoto(file), check = await checkPhoto(p.canvas);
      if (check.ok) good.push({ ...p, moderation: check.label });
      else { URL.revokeObjectURL(p.url); setPhotoError('使えない写真がありました。別の写真を選んでください'); track('error', undefined, { where: 'photo_refused' }); }
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : '写真を読み込めませんでした');
      track('error', undefined, { where: 'photo', message: String(e).slice(0, 200) });
    }
    if (good.length) {
      const { arrange, presetId, photos } = now.current, all = [...photos, ...good];
      setPhotos(all);
      arrange.photos(all.length, withPhotos(startItems(presetId), all.length));
    }
    setPhotoBusy(false);
    if (fileRef.current) fileRef.current.value = '';
  }
  const dropPhoto = (n: number) => {
    const all = photos.filter((_, i) => i !== n), { url } = photos[n];
    setPhotos(all);
    setPhotoError('');
    arrange.photos(all.length, withPhotos(startItems(presetId), all.length), n);
    setTimeout(() => URL.revokeObjectURL(url), 5000); // it may still be loading
  };

  const go = (to: number) => {
    setNotice(null);
    clearErrors();
    setSubmitError('');
    if (to >= DESIGN) setDesigned(true);
    reach([, 'message', 'photo', 'design'][to]);
    setStep(to);
  };

  /** Everything filled in: check it and show the preview. */
  const onSubmit = handleSubmit((values) => {
    setSubmitError('');
    clearErrors();
    let parentToken: string | undefined;
    try { parentToken = sessionStorage.getItem(PARENT_KEY) || undefined; } catch { /* ignore */ }
    const parsed = messageInput.safeParse({ recipientName: values.recipientName, body: values.body, senderName: values.senderName, colorTheme: values.colorTheme, presetId: preset.id, photoCount: photos.length, parentToken, items: arrange.plain(), motion, lettering });
    if (!parsed.success) {
      for (const i of parsed.error.issues) {
        const f = (i.path[0] === 'lettering' ? i.path[1] : i.path[0]) as keyof FormValues;
        if (f in values) setError(f, { message: i.message }); else setSubmitError(i.message);
      }
      const first = parsed.error.issues[0]?.path[0];
      setStep(first === 'recipientName' ? NAME : first === 'body' || first === 'senderName' ? MESSAGE : first === 'lettering' ? LETTERS : DESIGN);
      return;
    }
    reach('preview');
    setReady(parsed.data);
    arrange.select(null);
    navigate('?preview=1');
  });

  // the same message keeps its link; a changed one gets a new link
  const contents = ready ? JSON.stringify([{ ...ready, parentToken: undefined }, photos.map((p) => p.url)]) : '';
  const makeLink = async () => {
    if (!ready || making) return;
    setMaking(true);
    setSubmitError('');
    try {
      const res = await createMessage(ready, photos);
      const kept = rememberSent({ token: res.token, editToken: res.editToken, recipientName: ready.recipientName, senderName: ready.senderName, call, title: ready.lettering?.title, presetId: preset.id, createdAt: Date.now() });
      track('create_complete', res.token, { preset: preset.id, photos: photos.length, named: !!ready.recipientName, parent: !!ready.parentToken, items: arrange.items.length, arranged: arrange.changed, enter: motion.enter, burst: motion.burst, air: motion.air, font: style.font, look: style.look, shape: style.shape, idle: style.idle });
      try { sessionStorage.removeItem(PARENT_KEY); } catch { /* ignore */ }
      dropDraft();
      setMade({ token: res.token, of: contents, kept });
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'リンクを作れませんでした');
      track('error', undefined, { where: 'create', message: String(e).slice(0, 200) });
    } finally {
      setMaking(false);
    }
  };
  const draft: MessageView | null = ready && { token: '', presetId: preset.id, recipientName: ready.recipientName, body: ready.body, senderName: ready.senderName, colorTheme: ready.colorTheme, photos: photos.map((p, slot) => ({ slot, url: p.url, width: p.width, height: p.height })), items: ready.items ?? null, motion, lettering, expiresAt: 0 };

  // until the design comes, the words stand lower: there is nothing below them (kept while it is the same list: a new one is shown anew)
  const drop = designed ? 0 : wordsDrop(words);
  if (lowered.current.of !== standing || lowered.current.drop !== drop) lowered.current = { of: standing, drop, items: drop ? standing.map((i) => ({ ...i, y: i.y - drop })) : standing };
  const inRoom = lowered.current.items;

  const decorating = step === DECORATE && !looking;
  const pane = (i: number) => (step === i ? 'flex flex-col gap-3' : 'hidden');
  const enterNext = (e: React.KeyboardEvent) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); go(step + 1); } };

  return (
    <Shell>
      <div className={`relative w-full bg-cream md:h-auto md:flex-1 ${looking ? 'min-h-0 flex-1' : 'h-[40%] shrink-0 group-data-typing/shell:h-[31%] [@media(max-height:590px)]:h-[38%]'}`}>
        {!over && <Viewer3D ref={viewer} className="absolute inset-0" presetId={preset.id} look={designed ? preset.id : ''} wall={wallOf(preset.id)} floor={FLOOR} clear={56} side={looking ? 104 : 64} items={inRoom}
          edit={decorating ? { selected: arrange.selected, fromAbove, onSelect: arrange.select, onChange: arrange.change } : undefined}
          content={{ ...words, photoUrls: samplePhoto ? [SAMPLE_PHOTO] : photos.map((p) => p.url), motion: designed ? motion : NOT_YET }} />}
        {looking
          ? <EditButton onClick={() => navigate(-1)} className={`r-float absolute left-3 top-[calc(env(safe-area-inset-top)+10px)]`} />
          : <Link to="/" aria-label="トップへもどる" className={`r-float absolute left-3 top-[calc(env(safe-area-inset-top)+10px)] w-11`}><Icon name="back" /></Link>}
        {step === MOTION && !looking && <button type="button" onClick={() => viewer.current?.replay()} className={`r-float absolute right-3 top-[calc(env(safe-area-inset-top)+10px)] !flex items-center gap-1.5 px-4 text-sm font-bold`}><Icon name="replay" size={20} />もう一度見る</button>}
        {decorating && (
          <div className="absolute right-3 top-[calc(env(safe-area-inset-top)+10px)] flex gap-2.5 text-sm font-bold">
            <button type="button" aria-label="元に戻す" disabled={!arrange.canUndo} onClick={arrange.undo} className={`r-float w-11 disabled:text-(--r-line)`}><Icon name="undo" /></button>
            <button type="button" aria-pressed={fromAbove} onClick={() => setFromAbove(!fromAbove)} className={`r-float px-4 aria-pressed:text-primary`}>{fromAbove ? '正面から' : '上から'}</button>
          </div>
        )}
      </div>

      {looking && draft && <Preview draft={draft} viewer={viewer} token={made?.of === contents ? made.token : null} changed={!!made && made.of !== contents} kept={made?.kept !== false} busy={making} error={submitError} show={over} onShow={onShow} onLink={makeLink} />}

      <form onSubmit={onSubmit} className={`mx-auto min-h-0 w-full max-w-md flex-1 flex-col md:mx-0 md:w-[440px] md:flex-none ${looking ? 'hidden' : 'flex'}`}>
        <nav aria-label="入れるもの" className="relative z-20 shrink-0 px-4 pt-2.5 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-3 after:bg-gradient-to-b after:from-cream after:to-transparent">
          <div className="flex items-center gap-3">
            {step >= LETTERS && <button type="button" onClick={() => go(DESIGN)} className="r-up-sm r-press flex h-11 shrink-0 cursor-pointer items-center gap-1 rounded-full pl-2.5 pr-4 text-sm font-bold"><Icon name="back" size={18} />デザイン</button>}
            <div className="r-down flex min-w-0 flex-1 gap-0.5 rounded-[18px] p-1.5 text-[13px] font-bold">
              {(step >= LETTERS ? FINE.map(([s], i) => [s, LETTERS + i] as const) : STEPS.map((s, i) => [s, i] as const)).map(([s, i]) => (
                <button key={s} type="button" aria-current={step === i ? 'step' : undefined} onClick={() => go(i)}
                  style={{ flex: `${s.length + 1.2} 1 0` }} className={`min-h-10 min-w-0 cursor-pointer whitespace-nowrap rounded-xl ${step === i ? 'r-up-sm text-primary' : 'text-sub'}`}>{s}</button>
              ))}
            </div>
          </div>
        </nav>

        <div ref={panel} className={`r-scroll flex min-h-0 flex-1 flex-col gap-5 px-5 ${step === DESIGN ? 'pb-2 pt-3 ![mask-image:none]' : 'pb-7 pt-4'}`}>{/* the design step fits without scrolling, so nothing fades out there */}
        <div className={pane(NAME)}>
          <Ask>だれに送る？</Ask>
          <div className="flex items-center gap-3">
            <input aria-label="相手の名前" className="r-name min-w-0" placeholder={NAME_EXAMPLE} autoComplete="off" enterKeyHint="next" onKeyDown={enterNext} {...keepDrawable('recipientName', LIMITS.recipientName)} />
            <span className="shrink-0 text-xl font-extrabold">{call}へ</span>
          </div>
          <div role="radiogroup" aria-label="名前のあとにつけるもの" className="flex gap-2.5">
            {CALLS.map((c) => <button key={c} type="button" role="radio" aria-checked={call === c} onClick={() => setCall(c)} className={`${call === c ? 'r-down text-primary' : 'r-up-sm text-sub'} min-h-11 flex-1 cursor-pointer whitespace-nowrap rounded-xl text-sm font-bold`}>{c || 'なし'}</button>)}
          </div>
          <p className="text-sm text-sub">みんなに送るなら、名前なしでもOK。</p>
          <ErrorText>{errors.recipientName?.message}</ErrorText>
        </div>

        <div className={pane(MESSAGE)}>
          <div className="-mb-1 flex items-end justify-between gap-2"><Ask>メッセージを書こう</Ask><p className="ml-auto shrink-0 text-xs text-sub">あと{Math.max(0, LIMITS.body - countLetters(v.body || ''))}文字</p></div>
          <textarea aria-label="メッセージ" className="r-field" rows={3} placeholder={EXAMPLE[preset.scene]} {...keepDrawable('body', LIMITS.body)} />
          <ErrorText>{errors.body?.message}</ErrorText>
          <label className="block text-[15px] font-bold">あなたの名前（なくてもOK）
            <input className="r-field mt-1.5 font-normal" placeholder={FROM_EXAMPLE} autoComplete="off" enterKeyHint="next" onKeyDown={enterNext} {...keepDrawable('senderName', LIMITS.senderName)} />
          </label>
          <ErrorText>{errors.senderName?.message}</ErrorText>
        </div>

        <div className={pane(PHOTO)}>
          <Ask more={`${MAX_PHOTOS}枚まで、文字のそばに浮かぶ。`}>写真を飾ろう</Ask>
          <div className="grid grid-cols-3 gap-4">
            {Array.from({ length: MAX_PHOTOS }, (_, i) => {
              const p = photos[i];
              return p ? (
                <div key={p.url} className="r-up relative aspect-square rounded-[20px] p-2">
                  <img src={p.url} alt={`えらんだ写真 ${i + 1}`} className="h-full w-full rounded-[13px] object-cover" />
                  <button type="button" aria-label={`写真 ${i + 1} を外す`} disabled={photoBusy} onClick={() => dropPhoto(i)} className="r-float absolute -right-2 -top-2 !h-11 w-11"><Icon name="close" size={18} /></button>
                </div>
              ) : (
                <button key={i} type="button" aria-label={`写真を選ぶ（${i + 1}枚目）`} disabled={photoBusy} onClick={() => { preloadModeration(); fileRef.current?.click(); }} className={`r-down grid aspect-square cursor-pointer place-items-center rounded-[20px] ${i === photos.length ? 'text-primary' : 'text-(--r-line)'}`}><Icon name="plus" size={28} /></button>
              );
            })}
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => onPhotos([...(e.target.files ?? [])])} />
          <p role="status" className="text-sm text-sub">{photoBusy ? '写真を確認しています…' : '正方形に切り抜いて、30日で消去。'}</p>
          <ErrorText>{photoError}</ErrorText>
        </div>

        {step === DESIGN && <div className="-mb-2 flex items-center justify-between gap-3 [@media(max-height:590px)]:hidden">
          <Ask>デザインを選ぼう</Ask>
          {edited && <button type="button" onClick={() => pickDesign(preset.id)} className="r-text -my-2 shrink-0 !text-[13px] text-sub">最初に戻す</button>}
        </div>}
        {step === DESIGN && <DesignPicker preset={preset} color={theme.id} onPick={pickDesign} onColor={(id) => setValue('colorTheme', id)} />}

        {step === LETTERS && <div>
          <label className="flex items-center gap-3 text-[15px] font-bold"><span className="shrink-0">見出し</span>
            <input className="r-field min-w-0 font-normal" placeholder={preset.title} autoComplete="off" {...keepDrawable('title', LETTER_LIMITS.title)} />
          </label>
          <ErrorText>{errors.title?.message}</ErrorText>
        </div>}
        {step === LETTERS && <LetterPicker value={style} theme={theme.color} onChange={setStyle} named={!!words.recipientName} onApart={() => { arrange.apart(spots()); go(DECORATE); }} />}

        {step === DECORATE && <Decorate a={arrange} presetId={presetId} theme={theme.color} spots={spots} onLetters={() => go(LETTERS)} onPhotos={() => go(PHOTO)} />}

        {step === MOTION && <MotionPicker value={motion} onChange={setMotion} onAgain={() => viewer.current?.replay()} />}

        </div>

        {step === DESIGN && <div className="relative z-20 shrink-0 px-5 pb-2 pt-1"><FineRow onFine={(i) => go(LETTERS + i)} /></div>}
        <div className="relative z-20 flex shrink-0 gap-3 px-5 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-2">
          {(notice || submitError) && <div className="absolute inset-x-5 bottom-full mb-1 flex items-center gap-3 rounded-2xl bg-ink px-4 py-2.5 text-[15px] font-bold text-white"><p role={submitError ? 'alert' : 'status'} className="min-w-0 flex-1">{submitError || notice?.text}</p>{!submitError && notice?.undo && <button type="button" onClick={notice.undo} className="-my-1 min-h-11 shrink-0 cursor-pointer whitespace-nowrap underline underline-offset-4">{notice.label}</button>}</div>}
          {step < DESIGN ? <>
            {designed && <button type="submit" className="r-btn r-plain !min-h-13 !px-5 !text-[15px]" disabled={photoBusy}>プレビュー</button>}
            <button key="next" type="button" disabled={photoBusy} className="r-btn r-main !min-h-13 min-w-0 flex-1 !px-2" onClick={() => go(step + 1)}>{(step === NAME ? v.recipientName : step === MESSAGE ? v.body + v.senderName : photos.length ? '1' : '').trim() ? 'つぎへ' : `${STEPS[step]}なしでつぎへ`}</button>
          </> : <button key="submit" type="submit" className="r-btn r-main !min-h-13 w-full" disabled={photoBusy}>プレビューを見る</button>}
        </div>
      </form>
    </Shell>
  );
}
