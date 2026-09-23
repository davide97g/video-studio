// Fork: "Crea short/reel" — collect the brief, then hand it to the in-app
// agent with the yt-shorts skill selected (see useEditorController onStart).
import { useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../components/icons';
import type { ProjectDoc } from '../editor/types';
import { useT } from '../i18n/locale';
import { getActiveAgentModelChoice, getAgentModelSnapshot, isAgentModelReady, subscribeAgentModels } from '../agent/model-selection';
import {
  defaultShortsSource, normalizeShortsBrief, shortsSourceOptions,
  SHORTS_BRIEF_DEFAULTS, SHORTS_CTAS, SHORTS_DURATIONS, SHORTS_EFFECTS, SHORTS_FORMATS,
  SHORTS_LABELS, SHORTS_MAX_COUNT, SHORTS_SUBTITLES, SHORTS_TONES,
  type ShortsBrief, type ShortsEffect,
} from './brief';
import './shorts-wizard.css';

interface ShortsWizardDialogProps {
  doc: ProjectDoc;
  onClose: () => void;
  onStart: (brief: ShortsBrief) => void;
  onOpenSettings: () => void;
}

const COUNTS = Array.from({ length: SHORTS_MAX_COUNT }, (_, i) => i + 1);

function Choice<T extends string | number>({ value, current, label, onPick }: {
  value: T; current: T; label: string; onPick: (value: T) => void;
}) {
  return (
    <button type="button" className={`cc-shorts-chip${value === current ? ' active' : ''}`}
      aria-pressed={value === current} onClick={() => onPick(value)}>
      {label}
    </button>
  );
}

export function ShortsWizardDialog({ doc, onClose, onStart, onOpenSettings }: ShortsWizardDialogProps) {
  const t = useT();
  const models = useSyncExternalStore(subscribeAgentModels, getAgentModelSnapshot, getAgentModelSnapshot);
  const ready = isAgentModelReady(models);
  const backend = ready ? getActiveAgentModelChoice()?.backend : undefined;
  const sources = useMemo(() => shortsSourceOptions(doc), [doc]);
  const [sourceKey, setSourceKey] = useState(() => {
    const first = defaultShortsSource(doc);
    return first ? `${first.kind}:${first.id}` : '';
  });
  const [brief, setBrief] = useState(SHORTS_BRIEF_DEFAULTS);
  const patch = (next: Partial<typeof brief>) => setBrief((prev) => ({ ...prev, ...next }));
  const toggleEffect = (effect: ShortsEffect) => patch({
    effects: brief.effects.includes(effect) ? brief.effects.filter((e) => e !== effect) : [...brief.effects, effect],
  });
  const source = sources.find((s) => `${s.kind}:${s.id}` === sourceKey) ?? null;
  const canStart = ready && !!source;

  const start = () => {
    if (!canStart) return;
    onStart(normalizeShortsBrief({ ...brief, source }));
  };

  return createPortal(
    <div className="cc-shorts-overlay" role="dialog" aria-modal="true" aria-labelledby="cc-shorts-title" onClick={onClose}>
      <section className="cc-shorts-dialog" onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}>
        <header className="cc-shorts-header">
          <div>
            <h2 id="cc-shorts-title">{t('从长视频剪短视频 / Reel')}</h2>
            <p>{t('AI 读转写、抽帧看画面，挑出能独立成立的片段，每条生成一个 9:16 新时间线，等你审批。')}</p>
          </div>
          <button type="button" autoFocus className="cc-shorts-icon-button" onClick={onClose} aria-label={t('关闭')}>
            <Icon name="x" size={17} />
          </button>
        </header>

        <div className="cc-shorts-body">
          <fieldset>
            <legend>{t('来源')}</legend>
            {sources.length ? (
              <select className="cc-shorts-select" value={sourceKey} onChange={(event) => setSourceKey(event.target.value)}>
                {sources.map((s) => (
                  <option key={`${s.kind}:${s.id}`} value={`${s.kind}:${s.id}`}>
                    {s.kind === 'timeline' ? t('时间线：{name}', { name: s.name }) : t('素材：{name}', { name: s.name })}
                  </option>
                ))}
              </select>
            ) : <p className="cc-shorts-warning">{t('工程里还没有视频。先导入一条长视频。')}</p>}
            <small>{t('有粗剪时间线时默认用它（已去掉停顿和口头禅）；原始素材会先在本机转写。')}</small>
          </fieldset>

          <fieldset>
            <legend>{t('格式')}</legend>
            <div className="cc-shorts-row">
              {SHORTS_FORMATS.map((f) => <Choice key={f} value={f} current={brief.format} label={t(SHORTS_LABELS[f])} onPick={(format) => patch({ format })} />)}
            </div>
          </fieldset>

          <div className="cc-shorts-pair">
            <fieldset>
              <legend>{t('数量')}</legend>
              <div className="cc-shorts-row">
                {COUNTS.map((n) => <Choice key={n} value={n} current={brief.count} label={String(n)} onPick={(count) => patch({ count })} />)}
              </div>
            </fieldset>
            <fieldset>
              <legend>{t('每条时长（秒）')}</legend>
              <div className="cc-shorts-row">
                {SHORTS_DURATIONS.map((d) => <Choice key={d} value={d} current={brief.duration} label={d.replace('-', '–')} onPick={(duration) => patch({ duration })} />)}
              </div>
            </fieldset>
          </div>

          <fieldset>
            <legend>{t('风格')}</legend>
            <div className="cc-shorts-row">
              {SHORTS_TONES.map((tone) => <Choice key={tone} value={tone} current={brief.tone} label={t(SHORTS_LABELS[tone])} onPick={(next) => patch({ tone: next })} />)}
            </div>
          </fieldset>

          <fieldset>
            <legend>{t('字幕')}</legend>
            <div className="cc-shorts-row">
              {SHORTS_SUBTITLES.map((s) => <Choice key={s} value={s} current={brief.subtitles} label={t(SHORTS_LABELS[s])} onPick={(subtitles) => patch({ subtitles })} />)}
            </div>
            <label className="cc-shorts-check">
              <input type="checkbox" checked={brief.wordHighlight} disabled={brief.subtitles === 'off'}
                onChange={(event) => patch({ wordHighlight: event.target.checked })} />
              {t('高亮正在说的词')}
            </label>
          </fieldset>

          <fieldset>
            <legend>{t('效果')}</legend>
            <div className="cc-shorts-row">
              {SHORTS_EFFECTS.map((effect) => (
                <label key={effect} className={`cc-shorts-chip${brief.effects.includes(effect) ? ' active' : ''}`}>
                  <input type="checkbox" checked={brief.effects.includes(effect)} onChange={() => toggleEffect(effect)} />
                  {t(SHORTS_LABELS[effect])}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="cc-shorts-pair">
            <fieldset>
              <legend>{t('结尾引导')}</legend>
              <div className="cc-shorts-row">
                {SHORTS_CTAS.map((cta) => <Choice key={cta} value={cta} current={brief.cta} label={t(SHORTS_LABELS[cta])} onPick={(next) => patch({ cta: next })} />)}
              </div>
            </fieldset>
            <fieldset>
              <legend>{t('主题（可选）')}</legend>
              <input className="cc-shorts-input" type="text" maxLength={300} value={brief.topic}
                placeholder={t('例如：定价、AI 编程、幕后故事')}
                onChange={(event) => patch({ topic: event.target.value })} />
            </fieldset>
          </div>
        </div>

        <footer className="cc-shorts-footer">
          <span className={ready && backend === 'claude-code' ? '' : 'cc-shorts-warning'}>
            {!ready
              ? t('还没有可用的 AI 模型。')
              : backend !== 'claude-code'
                ? t('这个流程按 Claude Code 后端设计；当前后端也可用，但效果可能不同。')
                : t('草稿会等你在编辑器里审批。')}
            {!ready && (
              <button type="button" className="cc-shorts-link" onClick={onOpenSettings}>{t('打开设置')}</button>
            )}
          </span>
          <div>
            <button type="button" className="cc-shorts-button secondary" onClick={onClose}>{t('取消')}</button>
            <button type="button" className="cc-shorts-button primary" disabled={!canStart} onClick={start}>{t('开始剪辑')}</button>
          </div>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
