// On-device photo check (M-01) with nsfwjs. Loaded only when a sender picks a photo (~3.5 MB with the model).
// It flags sexual images; it does not detect violence. Reports (R-13) and admin stop (M-03) cover the rest.
type Model = { classify(img: HTMLCanvasElement): Promise<{ className: string; probability: number }[]> };
let modelPromise: Promise<Model> | null = null;

function loadModel(): Promise<Model> {
  modelPromise ??= (async () => {
    const [{ load }, { MobileNetV2Model }] = await Promise.all([import('nsfwjs/core'), import('nsfwjs/models/mobilenet_v2')]);
    return (await load('MobileNetV2', { modelDefinitions: [MobileNetV2Model] })) as unknown as Model;
  })();
  return modelPromise;
}

/** Start downloading the model early (e.g. when the photo picker opens). */
export function preloadModeration() { loadModel().catch(() => { modelPromise = null; }); }

/** Throws when the model cannot be fetched: a photo that nobody looked at is not sent. */
export async function checkPhoto(canvas: HTMLCanvasElement): Promise<{ ok: boolean; label: string }> {
  const model = await Promise.race([loadModel(), new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), 40_000))]).catch(() => {
    modelPromise = null;
    throw new Error('写真を確認できませんでした。電波のよい所で、もう一度選んでください');
  });
  try {
    const small = document.createElement('canvas');
    small.width = small.height = 224;
    small.getContext('2d')!.drawImage(canvas, 0, 0, 224, 224);
    const preds = await model.classify(small);
    const p = (n: string) => preds.find((x) => x.className === n)?.probability ?? 0;
    const explicit = p('Porn') + p('Hentai');
    const ok = explicit < 0.5 && p('Sexy') < 0.85;
    return { ok, label: `nsfwjs:${ok ? 'ok' : 'ng'}:${explicit.toFixed(2)}:${p('Sexy').toFixed(2)}` };
  } catch {
    // the check itself failed (old phone): let it through, labelled, so it can be reviewed
    return { ok: true, label: 'nsfwjs:error' };
  }
}
