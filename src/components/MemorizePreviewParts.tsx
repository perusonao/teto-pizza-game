/**
 * 上級注文 1.0 PR-3（記憶注文・設計書 §9.2）: 見本ポップオーバーを「覚える」画面にするときの部品。
 * 閉じるボタンの代わりに「覚えたら始める」を出し、見出しの上に小さく注意書きを置く（高さの増えは 1 行ぶんだけ）。
 */
export interface MemorizeConfig {
  /** 見出しの上の 1 行（「記憶注文：この見本は調理中は見られないよ」）。 */
  noteJa: string;
  /** てっちゃんの一言（§9.5「記憶注文の開始」。PR-5 で配線。小さく 1 行）。無ければ出さない。 */
  tetoJa?: string;
  startLabelJa: string;
  onStart: () => void;
}

export function MemorizeNote({ config }: { config: MemorizeConfig }) {
  return (
    <>
      <p className="reference-preview__memorize-note" data-testid="memorize-note">
        {config.noteJa}
      </p>
      {config.tetoJa && (
        <p className="reference-preview__memorize-teto" data-testid="memorize-teto">
          {config.tetoJa}
        </p>
      )}
    </>
  );
}

export function MemorizeStartButton({ config }: { config: MemorizeConfig }) {
  return (
    <button
      type="button"
      className="cta-button cta-button--primary reference-preview__memorize-start"
      data-testid="memorize-start"
      onClick={config.onStart}
    >
      {config.startLabelJa}
    </button>
  );
}
