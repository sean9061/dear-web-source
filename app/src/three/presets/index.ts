import type { BuiltPreset, PresetContent } from './common';
import { startItems } from '@shared/designs';
import { presetById } from '@shared/presets';
import { buildArranged } from '../arrangement';

export type { BuiltPreset, PresetContent };

export async function buildPreset(presetId: string, content: Omit<PresetContent, 'title'>): Promise<BuiltPreset> {
  const preset = presetById(presetId);
  if (!preset) throw new Error('unknown preset ' + presetId);
  const c = { ...content, title: preset.title };
  return buildArranged(c, c.items ?? startItems(presetId), presetId);
}
