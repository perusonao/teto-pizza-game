# Result Report — 外部公式スキル 2 件の vendoring（`.claude/skills/`）

- Base: `main` @ `cea3e84`
- 種別: 設定・ドキュメントのみ（アプリのコード／ゲームプレイ／UI の変更なし → HV 対象外）
- マージ: しない（Owner 承認待ち）

## 出典

| 取り込み先 | 出典リポジトリ | 対象フォルダ | コピー時点の commit SHA | ライセンス |
|---|---|---|---|---|
| `.claude/skills/react-best-practices/` | https://github.com/vercel-labs/agent-skills | `skills/react-best-practices/` | `5a37a6329fbad3666c3207392a6a7c0110e92efb` | MIT（SKILL.md frontmatter の `license: MIT`、上流 README の License 節） |
| `.claude/skills/webapp-testing/` | https://github.com/anthropics/skills | `skills/webapp-testing/` | `e4bb5d960d87126ff3b3a8af1a104b7db67560ba` | `LICENSE.txt`（フォルダ内に同梱、取り込み済み） |

## 目的

- **react-best-practices**: React の描画パフォーマンス作法の参照用（実装セッション向け）。
- **webapp-testing**: Playwright による e2e 検証手順の参照用。

## 取り込んだファイル

両フォルダとも**改変なし**（SKILL.md frontmatter を含む）。上流の作業ツリーと `diff -r` で完全一致を確認。

- `react-best-practices/`（76 ファイル・すべてテキスト）: `SKILL.md`, `README.md`, `AGENTS.md`（約 106 KB、最大のファイル）, `metadata.json`, `rules/*.md` 72 件（`_sections.md`, `_template.md` を含む）
- `webapp-testing/`（6 ファイル・すべてテキスト）: `SKILL.md`, `LICENSE.txt`, `scripts/with_server.py`, `examples/element_discovery.py`, `examples/console_logging.py`, `examples/static_html_automation.py`

合計 82 ファイル。

## 特記事項

- **巨大なバイナリ**: なし。両フォルダともテキストのみ。上流の `skills/` 直下にある `react-best-practices.zip`（フォルダの外にある配布用 zip）は対象外のため取り込んでいない。
- **ライセンス・出典ファイル**: webapp-testing は `LICENSE.txt` を同梱。react-best-practices のフォルダ内には LICENSE ファイルがなく、上流リポジトリのルートにも LICENSE ファイルはない（MIT の表示は SKILL.md frontmatter と上流 README のみ）。無改変方針のため、ファイルは追加していない。
- **スキル名**: react-best-practices の SKILL.md の `name` は `vercel-react-best-practices`（フォルダ名と異なる）。無改変方針のためそのまま。

## 確認結果

- `diff -r`（上流 ↔ 取り込み先）: 両フォルダとも差分なし
- `npm run lint`（oxlint）: exit 0、`.claude/` に対する指摘なし（既存の warning のみ）
- CI: PR の結果を参照（`.py` が含まれるため docs-only の分類にはならず、通常の CI が全て走る）
