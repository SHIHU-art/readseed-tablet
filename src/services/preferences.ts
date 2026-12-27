import type { UserPreferences, VoicePackId } from '../types/models';

const PREFS_KEY = 'readseed_prefs_v2';

export const DEFAULT_PREFERENCES: UserPreferences = {
  showTranslationDefault: false,
  fontSize: 'md',
  speechRate: 0.9,
  autoPlayOnTurn: false,
  bgmEnabled: true,
  voicePack: 'ana',
  preferredVoiceUri: '',
};

const VALID_VOICE_PACKS: VoicePackId[] = ['ana', 'maisie', 'jenny', 'sonia'];

export function loadPreferences(): UserPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      showTranslationDefault:
        typeof parsed.showTranslationDefault === 'boolean'
          ? parsed.showTranslationDefault
          : DEFAULT_PREFERENCES.showTranslationDefault,
      fontSize:
        parsed.fontSize === 'sm' || parsed.fontSize === 'md' || parsed.fontSize === 'lg'
          ? parsed.fontSize
          : DEFAULT_PREFERENCES.fontSize,
      speechRate:
        typeof parsed.speechRate === 'number' && parsed.speechRate >= 0.5 && parsed.speechRate <= 1.5
          ? parsed.speechRate
          : DEFAULT_PREFERENCES.speechRate,
      autoPlayOnTurn:
        typeof parsed.autoPlayOnTurn === 'boolean'
          ? parsed.autoPlayOnTurn
          : DEFAULT_PREFERENCES.autoPlayOnTurn,
      bgmEnabled:
        typeof parsed.bgmEnabled === 'boolean'
          ? parsed.bgmEnabled
          : DEFAULT_PREFERENCES.bgmEnabled,
      voicePack:
        parsed.voicePack && VALID_VOICE_PACKS.includes(parsed.voicePack)
          ? parsed.voicePack
          : DEFAULT_PREFERENCES.voicePack,
      preferredVoiceUri:
        typeof parsed.preferredVoiceUri === 'string'
          ? parsed.preferredVoiceUri
          : DEFAULT_PREFERENCES.preferredVoiceUri,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}
