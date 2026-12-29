import { useState } from 'react';
import {
  Check,
  Database,
  Download,
  FolderUp,
  Sliders,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { getDictionaryCount } from '../data/dictionary';
import { LISTENING_EPISODES } from '../data/listeningEpisodes';
import { getPhraseDictionaryCount } from '../data/phraseDictionary';
import { audioPlayer } from '../services/audioPlayer';
import {
  VOICE_PACKS,
  type FontSizeOption,
  type UserPreferences,
  type VoicePackId,
} from '../types/models';

interface SettingsViewProps {
  preferences: UserPreferences;
  booksCount: number;
  vocabCount: number;
  listeningDoneCount?: number;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onTriggerImport: () => void;
  onDownloadSampleZip: () => void;
  onResetProgress: () => void;
  onResetListening?: () => void;
  onClearVocabulary: () => void;
}

const FONT_OPTIONS: Array<{ value: FontSizeOption; label: string }> = [
  { value: 'sm', label: '小号' },
  { value: 'md', label: '标准' },
  { value: 'lg', label: '大号' },
];

const SPEED_OPTIONS = [0.75, 0.9, 1.0, 1.15];

export function SettingsView({
  preferences,
  booksCount,
  vocabCount,
  listeningDoneCount = 0,
  onUpdatePreferences,
  onTriggerImport,
  onDownloadSampleZip,
  onResetProgress,
  onResetListening,
  onClearVocabulary,
}: SettingsViewProps) {
  const [previewingId, setPreviewingId] = useState<VoicePackId | null>(null);

  const handlePreviewVoice = async (id: VoicePackId) => {
    setPreviewingId(id);
    await audioPlayer.playVoicePreview(id, preferences.speechRate);
    setPreviewingId((cur) => (cur === id ? null : cur));
  };

  return (
    <div className="settings-grid">
      {/* Left: Voice Packs & Reading Preferences */}
      <section className="settings-panel">
        <h2>
          <Sparkles size={20} color="#2f6f4e" />
          高拟真朗读音色（真人感女声 / 童声）
        </h2>
        <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
          内置 4 套离线高拟真神经语音包（默认「艾娃姐姐」1.0x 真人感顺滑朗读，保留「安娜童声」随时切换）：
        </p>

        <div className="voice-pack-grid">
          {VOICE_PACKS.map((vp) => {
            const active = preferences.voicePack === vp.id;
            const previewing = previewingId === vp.id;
            return (
              <div
                key={vp.id}
                role="button"
                tabIndex={0}
                className={`voice-pack-card ${active ? 'active' : ''}`}
                onClick={() => onUpdatePreferences({ voicePack: vp.id })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onUpdatePreferences({ voicePack: vp.id });
                  }
                }}
              >
                <div className="voice-pack-top">
                  <div>
                    <div className="voice-pack-name">
                      {vp.name}
                      {active && <Check size={16} color="#2f6f4e" />}
                    </div>
                    <div className="voice-pack-tags">
                      <span className={`voice-tag ${vp.gender === 'child' ? 'child' : 'female'}`}>
                        {vp.tag}
                      </span>
                      <span className="voice-tag accent">{vp.accent}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`mini-action ${previewing ? 'active' : ''}`}
                    title={`试听${vp.name}`}
                    aria-label={`试听${vp.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handlePreviewVoice(vp.id);
                    }}
                  >
                    <Volume2 size={16} />
                  </button>
                </div>
                <p className="voice-pack-desc">{vp.description}</p>
              </div>
            );
          })}
        </div>

        <h2 style={{ marginTop: 22 }}>
          <Sliders size={20} color="#2f6f4e" />
          阅读习惯偏好
        </h2>

        <div className="setting-row">
          <div>
            <div className="setting-title">打开故事时默认显示中文翻译</div>
            <div className="setting-desc">建议关闭，让孩子先读英文，需要时再点单句“译”按钮</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.showTranslationDefault}
            className={`toggle-switch ${preferences.showTranslationDefault ? 'on' : ''}`}
            onClick={() =>
              onUpdatePreferences({ showTranslationDefault: !preferences.showTranslationDefault })
            }
          >
            <span className="toggle-knob" />
          </button>
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-title">阅读时随机播放轻音乐</div>
            <div className="setting-desc">开启后进入绘本自动播放舒缓纯音乐，朗读时自动压低背景音量，阅读器顶部也可随时开关或换曲</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.bgmEnabled}
            className={`toggle-switch ${preferences.bgmEnabled ? 'on' : ''}`}
            onClick={() => onUpdatePreferences({ bgmEnabled: !preferences.bgmEnabled })}
          >
            <span className="toggle-knob" />
          </button>
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-title">打开文章时自动开始全文跟读</div>
            <div className="setting-desc">开启后点开绘本即刻像歌词播放器一样自动伴读</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.autoPlayOnTurn}
            className={`toggle-switch ${preferences.autoPlayOnTurn ? 'on' : ''}`}
            onClick={() => onUpdatePreferences({ autoPlayOnTurn: !preferences.autoPlayOnTurn })}
          >
            <span className="toggle-knob" />
          </button>
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-title">英文正文字号</div>
            <div className="setting-desc">根据平板尺寸与视距选择舒适字号</div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {FONT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`control-chip ${preferences.fontSize === opt.value ? 'active' : ''}`}
                onClick={() => onUpdatePreferences({ fontSize: opt.value })}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-title">默认朗读语速</div>
            <div className="setting-desc">0.9x 最适合小学英语自然跟读</div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SPEED_OPTIONS.map((rate) => (
              <button
                key={rate}
                type="button"
                className={`control-chip ${Math.abs(preferences.speechRate - rate) < 0.01 ? 'active' : ''}`}
                onClick={() => onUpdatePreferences({ speechRate: rate })}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Right: Local-First Storage & ZIP Spec */}
      <section className="settings-panel">
        <h2>
          <Database size={20} color="#2f6f4e" />
          离线数据与 .zip 绘本包规范
        </h2>

        <p style={{ margin: '0 0 8px', fontSize: 13.5, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
          ReadSeed 采用 <strong>Local-First 本地优先架构</strong>：当前已离线存储{' '}
          <strong>{booksCount} 本绘本</strong>、<strong>{LISTENING_EPISODES.length} 集磨耳朵口语</strong>
          （已听 {listeningDoneCount} 集）、<strong>{vocabCount} 个生词</strong>、{' '}
          <strong>4 套童声/女声语音包</strong> 及内置 <strong>{getDictionaryCount()} 词条</strong>
          单字词典 + <strong>{getPhraseDictionaryCount()} 条</strong>连词/词组词典，无需网络即可完整运行。
        </p>

        <pre className="code-block">{`story_001/
├── book.json          # 书籍元数据与逐句中英文
├── cover.jpg          # 封面图 (.jpg/.png/.webp/.svg)
├── images/
│   ├── scene1.jpg     # 场景 1 配图
│   └── scene2.jpg     # 场景 2 配图
└── audio/             # 可选标准 MP3，缺失自动降级语音
    ├── p1_s1.mp3
    └── p1_s2.mp3`}</pre>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
          <button type="button" className="btn btn-secondary" onClick={onDownloadSampleZip}>
            <Download size={16} />
            下载示例 .zip 绘本包
          </button>
          <button type="button" className="btn btn-primary" onClick={onTriggerImport}>
            <FolderUp size={16} />
            导入本地 .zip 绘本
          </button>
        </div>

        <div style={{ borderTop: '1px solid var(--bg-paper-deep)', paddingTop: 14 }}>
          <div className="setting-title" style={{ marginBottom: 10 }}>
            家长维护工具
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-danger-soft" onClick={onResetProgress}>
              <Trash2 size={15} />
              重置全部阅读进度
            </button>
            {onResetListening && (
              <button type="button" className="btn btn-danger-soft" onClick={onResetListening}>
                <Trash2 size={15} />
                重置磨耳朵进度
              </button>
            )}
            <button type="button" className="btn btn-danger-soft" onClick={onClearVocabulary}>
              <Trash2 size={15} />
              清空生词本
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
