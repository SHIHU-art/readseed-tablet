import type { UserPreferences, VoicePackId } from '../types/models';

const PREFS_KEY = 'readseed_prefs_v3';
const LEGACY_PREFS_KEY = 'readseed_prefs_v2';

export const DEFAULT_PREFERENCES: UserPreferences = {
  showTranslationDefault: false,
  fontSize: 'md',
  speechRate: 1.0,
  autoPlayOnTurn: false,
  bgmEnabled: true,
  voicePack: 'jenny',
  preferredVoiceUri: '',
};

const VALID_VOICE_PACKS: VoicePackId[] = ['jenny', 'sonia', 'maisie', 'ana'];

export function loadPreferences(): UserPreferences {
  try {
    const rawV3 = window.localStorage.getItem(PREFS_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as Partial<UserPreferences>;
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
    }

    // One-time seamless migration from v2: preserve reading habits while upgrading to lifelike default Ava + native 1.0x rate
    const rawV2 = window.localStorage.getItem(LEGACY_PREFS_KEY);
    if (rawV2) {
      const legacy = JSON.parse(rawV2) as Partial<UserPreferences>;
      const migrated: UserPreferences = {
        showTranslationDefault:
          typeof legacy.showTranslationDefault === 'boolean'
            ? legacy.showTranslationDefault
            : DEFAULT_PREFERENCES.showTranslationDefault,
        fontSize:
          legacy.fontSize === 'sm' || legacy.fontSize === 'md' || legacy.fontSize === 'lg'
            ? legacy.fontSize
            : DEFAULT_PREFERENCES.fontSize,
        speechRate: DEFAULT_PREFERENCES.speechRate,
        autoPlayOnTurn:
          typeof legacy.autoPlayOnTurn === 'boolean'
            ? legacy.autoPlayOnTurn
            : DEFAULT_PREFERENCES.autoPlayOnTurn,
        bgmEnabled:
          typeof legacy.bgmEnabled === 'boolean'
            ? legacy.bgmEnabled
            : DEFAULT_PREFERENCES.bgmEnabled,
        voicePack: DEFAULT_PREFERENCES.voicePack,
        preferredVoiceUri:
          typeof legacy.preferredVoiceUri === 'string'
            ? legacy.preferredVoiceUri
            : DEFAULT_PREFERENCES.preferredVoiceUri,
      };
      savePreferences(migrated);
      return migrated;
    }

    return { ...DEFAULT_PREFERENCES };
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
