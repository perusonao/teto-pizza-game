# Issue #880 — ダイアログの多重重なり Result Report

Status: **実装・関連自動テスト完了。Draft PR の全 CI と MUSE による Preview 検証は PR 作成後に確認する。Owner 承認前は merge しない。**

- Branch: `codex/fix-880-dialog-stacking`
- Base: `main` `2895bec8`
- Scope: App 共通のグローバルオーバーレイ開閉制御と、その回帰テスト
- Non-goal: デザイン、各ダイアログ固有の ESC／フォーカストラップ仕様、意図的な確認ダイアログの重ね表示

## 1. 再現方法

Issue #880 の報告（2026-11-24、PR #875 Preview / PC）を確認した。

1. リザルト画面を開く。
2. ピザ図鑑から「お店を見る」を選ぶ。
3. 複数のダイアログと閉じるボタンが縦に重なり、古いオーバーレイが背面に残る。
4. Lunch Rush 開始ダイアログや HOME へ遷移した後にも、以前のリザルト／オーバーレイが残る場合がある。

コード上で同じ経路を App テストとして再現した。修正前は「ピザ図鑑 → お店を見る」で `.dex-overlay` が 2 個同時に mount され、回帰テストが `expected length 1, received 2` で失敗した。

## 2. 原因

`App.tsx` がピザ図鑑、お店、材料、設定、更新情報、ランキングの開閉を、それぞれ独立した boolean state で管理していた。

- ピザ図鑑内の「お店を見る」は Shop の state だけを `true` にし、Dex の state を閉じなかった。このため両方のオーバーレイが同時に DOM に残った。
- 通常の共通オーバーレイは同じ `.dex-overlay` と `z-index: 20` を使う。後から描画されたものが同じ stacking context 内で前面になる一方、パネルの大きさが異なるため、背面側のパネルや閉じるボタンが露出した。
- 前面の backdrop は通常のポインター操作を受け止めるが、背面のダイアログ DOM とフォーカス可能要素自体は残る。ESC／フォーカス管理は各オーバーレイで統一されていないため、複数 mount された状態では「最前面だけが操作対象」という保証がなかった。
- HOME への画面遷移とオーバーレイ state の解消が別管理だったため、画面だけを HOME に変える経路では以前のオーバーレイが残り得た。

表示の `z-index` を上げ下げするだけでは、背面のダイアログ DOM、クリック、ESC、フォーカスの競合を解消できない。根本原因は複数の独立した開閉 state だった。

## 3. 修正方針と実装

App 共通のグローバルオーバーレイを `GlobalOverlay` という単一の discriminated state に集約した。

- 値は `DEX | SHOP | INVENTORY | SETTINGS | CHANGELOG | RANKING | null` のいずれか 1 つだけ。
- 別のオーバーレイを開く操作は同じ state を置き換えるため、前のものを unmount してから次のものだけを表示する。
- Dex の在庫切れ Research カードから Shop を開く既存導線は、Dex を背面に残す代わりに戻り先を明示的に記憶する。Shop を閉じると Dex を新たに mount し直すため、既存の往復操作と「同時に1つ」を両立する。
- HOME へ戻る共通処理 `showHome()` は、画面遷移前にこの state を `null` にする。
- Lunch Rush／Dinner 開始、Dex から Research／Hint へ進む経路も、画面遷移前にグローバルオーバーレイを閉じる。
- CSS、z-index、見た目は変更していない。

### 意図的な重ね表示

次の重ね表示は仕様上の用途が異なるため、変更していない。

- `SettingsOverlay` 内のリセット／隔離データ破棄の確認 `alertdialog`: Settings が所有するローカルな確認ダイアログであり、Settings の前面に意図的に表示される。
- Lunch Rush リザルトから開く `WeeklyRankingOverlay`: MissionResult の前面（既存の `z-index: 25`）に表示し、閉じると同じリザルトへ戻る既存挙動を維持する。ただし他の App 共通オーバーレイとは同時に開かない。

## 4. 回帰テスト

`src/App.dialogStacking.test.tsx` を追加した。

| ケース | 期待結果 |
|---|---|
| HOME → ピザ図鑑 → お店を見る | Dex が閉じ、Shop だけが mount される。`.dex-overlay` は常に 1 個 |
| ピザ図鑑 → お店を見る → 閉じる | Shop が閉じた後に Dex を mount し直す。背面 Dex を残さず既存の戻り導線を維持 |
| HOME → お店を閉じる → 材料を開く | 閉じた後に次のオーバーレイが正常に 1 個だけ開く |

既存テストの削除、skip、期待値の緩和は行っていない。

## 5. 検証

| 検証 | 結果 |
|---|---|
| 修正前の新規回帰テスト | **RED** — Dex → Shop で `.dex-overlay` が 2 個 |
| 関連 Vitest（新規 + Inventory + shell sizing + Settings + Ranking） | **54 passed / 0 failed** |
| 全 Vitest（ローカル） | 長時間シミュレーション群を含むため 40 分超で終了（exit 130）。終了まで assertion failure なし。正式な全件判定は PR の3分割 CI |
| `npm run lint` | **exit 0**（既存 warning のみ） |
| `npm run build` | **成功**（既存の chunk-size warning のみ） |
| Draft PR CI | PR 作成後に更新 |

## 6. 判断を広げなかった箇所

Issue #880 の原因は同時 mount なので、本修正では単一 state による排他制御に限定した。既存オーバーレイ全体への ESC キー対応、フォーカストラップ、`role="dialog"` の統一は個別コンポーネントの操作仕様やアクセシビリティ契約を変えるため、今回の仕様として勝手に追加していない。必要なら別 Issue で共通基盤として定義する。

## 7. Human Verification / 残作業

- 共有 Preview のデプロイと検証は本作業では実施しない。ユーザー指定どおり、Draft PR の Preview を MUSE が確認する。
- MUSE 確認項目: ピザ図鑑 → お店、リザルト → ランキング → 閉じる、HOME 遷移後に残留オーバーレイがないこと、背面ダイアログをクリック／ESC／Tab で操作できないこと。
- Preview のスクリーンショット／動画証跡: **MUSE 検証待ち**。
- Owner 承認待ち。merge は行わない。
