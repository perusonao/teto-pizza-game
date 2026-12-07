# ランチラッシュ週間ランキング上位報酬（Pitz）1.0 — 詳細設計書（実装前）

- 状態: **設計ドラフト（docs-only・未実装）**。Issue #1080。未決定点は §2 の判断表（R-1〜）に選択肢と推奨を載せ、推測では確定しない。Owner が PR コメントで決定する。
- 前提の設計書: Firebase Ranking `docs/design/TETO_FIREBASE-RANKING_SETUP.md`、M2 セーブ形式 `docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md`（§1.1〜1.3・§4 の流儀）、
  常連システム 1.0 `docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md`（称号ラダーとの関係）。
- 関連: #87（Firebase Ranking）・#129（Player Profile）・#1070 / #1071（ランチラッシュ統合スタート画面）・#1002（ランクアップ条件）。
- 調査時点の `main`: `cef35adf`。

## 目次

0. Owner 決定済みの前提と不変条件
1. 探索結果（実コードの確認）
2. Owner 判断表（R-1〜R-14、推奨つき）
3. 設計（推奨案）
4. 境界・失敗系の一覧
5. テスト計画
6. 実装の PR 分割案
7. 対象外・不変・未確認事項

---

## 0. Owner 決定済みの前提と不変条件

### 0.1 決定済み（Issue #1080、2026-12-07 承認）

| # | 内容 |
|---|---|
| D-1 | 対象は既存の週間ランキング（Firebase。スコアは Callable Cloud Function が提供ログから再計算・検証） |
| D-2 | 報酬は **Pitz のみ**: 1位 500／2位 300／3位 200／4〜10位 100 |
| D-3 | 週の切り替わり後、最初にゲームを開いた時に「先週の結果＋報酬」モーダルを表示し、**自動付与** |
| D-4 | ランチラッシュのスタート画面（#1071 で統合済み）に、自分の現在の順位と「いまの順位だといくら貰えるか」を出す |
| D-5 | **評判は報酬に入れない**（称号ラダー・#1002 に直結）。食材報酬は 2027 年 1 月の在庫システムと合わせて v2 候補 |

### 0.2 不変条件（本設計が守るもの）

| # | 不変条件 | 守り方 |
|---|---|---|
| I-1 | `leaderboards/*`・`runs/*`・`users/*` に client 書き込みを作らない（`firestore.rules` の `allow write: if false` を保つ） | 報酬の判定・記録はすべて Callable（Admin SDK）。client は読むだけ |
| I-2 | セーブは M2 の流儀: キー `teto-pizza-save-v1`・`schemaVersion: 2` 据え置き・既存項目は形も意味も不変・新規は top-level の**任意項目**・fail-soft・既定値は書かない | §3.4 |
| I-3 | ランキングの失敗でゲームを止めない（既存の「never fail the caller」契約） | 取得失敗・未設定・オフラインは黙ってスキップし、次の機会に再試行（§3.5） |
| I-4 | Pitz は 1 回の検証つき書き込みで付与する（R8 の `commitProgress` の型） | §3.5 |
| I-5 | 評判・称号・#1002 の入力に触れない | 報酬は `pitzBalance` のみ |

---

## 1. 探索結果（実コードの確認）

### 1.1 週の定義（R-1 の根拠）

- `src/shared/lunchRushPeriodIds.ts`: 週は **ISO-8601 週（月曜始まり・木曜を含む週が属する年）を JST（UTC+9、DST なし）で数える**。`isoWeekId(epochMs)` → `"YYYY-Www"`、
  period id は `weekly_${isoWeekId(now)}`。週の切り替わりは **JST 月曜 00:00**。
- サーバー（`functions/src/submitLunchRushScore.ts`）は **サーバー時計 `deps.now()` だけ**で period id を決める（client 時刻は使わない）。提出は「現在の週」にしか書かれず、**過去の週の entries はサーバー側に書き込む経路が無い**。
  → 週が切り替わった後、前の週の entries は事実上変化しない（ただし §4 の境界の数秒を除く）。
- 年またぎは `isoWeekId` が正しく解決する（例: `2026-W53` → `2027-W01`）。period id は `YYYY-Www` のゼロ埋めなので、**文字列の辞書順 = 時系列順**（新旧比較に使える）。
- `firestore.indexes.json`: `entries` に `score DESC, achievedAt ASC` の複合インデックス 1 本。

### 1.2 順位の付き方（R-2・R-4 の根拠）

- entries は `leaderboards/{periodId}/entries/{uid}`（`score`・`achievedAt`・`sourceRunId`・`displayName`）。**uid ごとに 1 件・自己ベストのみ**（`upsertLeaderboardEntryIfHigher` は**厳密に高い**ときだけ更新。同点・低得点は no-op なので、同点なら先に達成した人の `achievedAt` が残る）。
- client の `getWeeklyLeaderboard`（`src/firebase/getWeeklyLeaderboard.ts`）: 上位 10 件は `orderBy(score desc), orderBy(achievedAt asc), limit(10)` で**順位が正確**（配列の添字 + 1）。
  10 位圏外の自分は `count(score > own) + 1` の**近似順位**（同点の tie-break を再現しない。コード内コメントに明記）。
- `firestore.rules`: `leaderboards/weekly_*` の entries は**誰でも読める**（過去の週も）。`users/{uid}` は本人のみ読める。サブコレクションは明示ルールが無く、**deny-by-default**（`match /{document=**}`）。
- entries を削除・期限切れにする処理は**存在しない**（過去の週は残る）。

### 1.3 スコアの検証の強さ（§7.3 のリスクの根拠）

- サーバーは client の `score` を読まず、`serves[]` から `calculateLunchRushMissionScore` で再計算する（スコア = 提供数 × 100 + 品質合計）。上限は `MAX_SERVES_PER_RUN`・`MAX_SERVES_ARRAY_LENGTH`・`LUNCH_RUSH_RULESET_VERSION`。
- ただし `serves[]` の中身（各提供の品質値）は **client が作った記録を構造検査するだけ**で、「実際にそのピザを作ったか」はサーバーに検証できない。現状は賞品が無いので問題にならなかったが、
  **報酬が付くと偽造の動機が生まれる**（§7.3）。サーバーは `serves.length === 0`（スコア 0）の提出も受け付ける実装で、スコア 0 の entry が作られうる（R-5 の下限の根拠）。
- ユーザー識別は匿名 Firebase Auth の uid。`PersistentSaveV2` には uid を入れない（設定書 §7）。「ゲームデータのリセット」は Firebase の匿名ユーザーを消さない（設定書 §7（Anonymous Auth behavior））。
  → リセットしても uid は同じ、ブラウザのデータ消去・別端末では uid が変わる（既存ランキングと同じ性質）。

### 1.4 Pitz の付与と経済規模

- ミッション 1 回の報酬は **50〜140 Pitz**（`calculateMissionReward`、`MISSION_REWARD_BASE_PITZ`＋品質＋提供数）。初回発見ボーナスは 50（`PITZ_FIRST_DISCOVERY_BONUS`）。
  → 1 位の 500 は平均的なランで約 4〜10 回分、4〜10 位の 100 は 1 回分。週に全体で払うのは最大 `500+300+200+100×7 = 1,700` Pitz（プレイヤー全体で）。
- Pitz の付与の型の前例: `runBake`・`commitDinnerProgress`（Dinner 報酬はクリア記録と同じ書き込み）・`runHomeMenuSettlement`（HOME で保存済みの進行を読み、
  `saved.pitzBalance === state.pitzBalance` のときだけ、検証つきコミットで Pitz を足して通知を出す）。**本機能の付与は `runHomeMenuSettlement` と同型にそろえる**（§3.5）。

### 1.5 画面・導線

- ランチラッシュのスタート画面（`src/screens/LunchRushScreen.tsx`）は #1071 で統合済み。`useWeeklyLeaderboard()` で**すでに週間ランキングを読んでおり**（追加の Firestore 読み取り不要）、
  「今週のベスト」カードに自分のスコアと `weeklyBest.rank`（上位 10 は正確、圏外は近似）を出している。
- HOME の通知は `App.tsx` に複数ある（`homeMenuNotice`・`saveHealth.notice`・`roundNotices`（Held / Settled / SaveFailure））。**同時に出す通知の優先順位**を決める必要がある（R-7）。
- 表示名は `FALLBACK_DISPLAY_NAME = "ななしピザ職人"`（`src/shared/displayNameValidation.ts`）。名前未設定でもランキングに載り、スコア提出は止まらない。

---

## 2. Owner 判断表

> 推奨に沿う場合は「R-1〜R-14 すべて推奨どおり」とコメントしてもらえれば確定します。変更したい項目だけ番号で指定してください。

| # | 論点 | 選択肢 | **推奨** | 理由・補足 |
|---|---|---|---|---|
| R-1 | 週の区切り | (A) 既存の ISO 週・JST 月曜 00:00 に合わせる (B) 報酬だけ別の区切り | **A** | 提出・ランキング表示・報酬が同じ `isoWeekId` を共有する（§1.1）。ずれると「見えている順位」と「払われる順位」が食い違う。**確定した週 = 現在の週より前の週**（period id の辞書順で比較）。ただし境界直後の数秒の書き込みを避けるため**確定の猶予 10 分**を置く（R-1 付記、§4） |
| R-2 | 順位の確定方法 | (A) client が先週の top 10 を読んで自分の順位を算出 (B) **Callable `claimWeeklyRankReward` がサーバーで確定**し、結果を記録して返す (C) 週次の定期ジョブ（Scheduler）が全員分を先に確定 | **B** | 比較は下表。報酬の額を決める判定を client に置くと、順位の算出も付与額も client の自己申告になる（セーブを編集すれば同じことだが、**サーバーに記録が残るかどうか**が違う）。B は「スコアはサーバー検証済み」という既存の信頼の線に報酬も乗せられ、同点の順位付けを 1 か所（サーバー）に閉じ込められる。C は全員分の確定を定期的に回すが、受領しない人の分は不要で、運用（Scheduler・失敗時の再実行）が増える |
| R-3 | 受領の冪等性 | (A) サーバーの受領記録（`users/{uid}/weeklyRewards/{periodId}`）＋ client のセーブ内の受領済みマーカー（**二重の守り**） (B) サーバーのみ (C) セーブのみ (D) 2 段階（claim → client 保存 → ack） | **A** | サーバー記録は**不変**（一度確定した順位・額は後から変わらない）で、同じ週を何度呼んでも**同じ結果を返す**（「すでに受領済み」ではなく結果をそのまま返す）。client の付与が保存に失敗しても、次回同じ結果がもう一度返るので**取りこぼさない**。二重付与はセーブ内のマーカー（週 id ごと）で防ぐ。D は取りこぼし・二重付与の両方を厳密に潰せるが往復が増え、効果はリセット時の再受領程度（R-12）。 |
| R-4 | 同点の順位付け | (A) 既存どおり `score DESC → achievedAt ASC（先に達成した人が上）`、完全に同じなら `uid ASC`（決定性のため）で**連番** (B) 同点は同順位（1 位が 2 人など） | **A** | 既存の表示と同じ並び（`getWeeklyLeaderboard` の top 10 と一致）。B にすると同点の 1 位が複数人になり**報酬の段（500/300/200）が曖昧**になる。`uid ASC` は Firestore の `__name__` 昇順で、既存の複合インデックスに暗黙に含まれる（実装時にエミュレータで確認。**client の top 10 クエリにも同じ `orderBy(documentId())` を足す**と、表示と付与が完全に一致する） |
| R-5 | 参加者が少ない週 | (A) 順位どおりに払う。最低人数なし。ただし**スコアが 100 以上（1 枚以上提供）の entry だけ**を対象にする (B) 最低人数（例 3 人）を満たさない週は払わない (C) 制限なし（スコア 0 も対象） | **A** | 立ち上げ期（人が少ない）に報酬が出ないのは新機能として不親切。1 人だけの週でも 1 位 500 Pitz は経済上小さい（§1.4）。**スコア 0 の entry（提供 0）は対象外**にして「何もしないで 1 位」を防ぐ（§1.3）。10 人未満なら存在する順位ぶんだけ払う |
| R-6 | 報酬額の置き場 | (A) 共有定数 `src/shared/lunchRushWeeklyRewards.ts`（サーバー・client 両方が import。既存の `shared/` 方式） (B) サーバーだけが持つ | **A** | スタート画面の「いまの順位だといくら」表示（D-4）に client も額が要る。サーバーと client で別々に持つとずれるので 1 か所に置く。**付与額はサーバーが返した値だけを信じる**（client の表は表示専用）。額を後で変えるときは定数 1 か所＋バージョン（R-11 の `table` 番号） |
| R-7 | モーダルの表示タイミングと導線 | (A) **HOME 表示時**（起動後・HOME に最初に着いたとき）に、他の通知が無いときだけ出す (B) ランチラッシュ画面を開いたとき (C) 起動直後に全画面で割り込み | **A** | D-3「最初にゲームを開いた時」に合う。ランチラッシュを遊ばない人にも届く。**優先順位**: セーブ保護の通知・R8 の保留通知・保存失敗 ＞ メニュー入りの通知（`homeMenuNotice`）＞ **本モーダル**。1 度に出すモーダルは 1 つで、閉じたら次を出す（重ねない）。ランチラッシュの実行中・調理中・FINISH 中は出さない（HOME に戻ったとき） |
| R-8 | 受け取りの期限と複数週 | (A) 確定済みの直近 **4 週**までさかのぼって未受領分を 1 つのモーダルにまとめる (B) 先週の 1 週だけ（それより前は失効） (C) 無期限 | **A** | 2 週間ゲームを開かなかっただけで報酬を失うのは体験が悪い。無期限は過去の週の entries を読み続けることになり、サーバーの読み取りも増える。4 週まで（`WEEKLY_REWARD_CLAIM_WINDOW = 4`）で、モーダルは新しい週から最大 4 行、合計 Pitz を大きく出す |
| R-9 | モーダルの対象 | (A) **報酬を受け取る人（10 位以内）だけ** (B) 参加者全員（圏外でも「先週は○位でした」） | **A** | 受け取るものが無いのに HOME で毎週止めるのは邪魔。圏外の人には、スタート画面の「今週のベスト」と、必要なら次の変更で「先週の順位」を小さく出せる（本設計の範囲外） |
| R-10 | オフライン・Firebase 未設定・サーバー側が古い | (A) 黙ってスキップし、次の HOME 表示（ただし 1 セッションに失敗は 1 回まで）で再試行 (B) 再試行ボタンつきのエラー表示 | **A** | ランキングは本編ではない（I-3）。報酬は取りこぼさない設計（R-3 A）なので、いつ受け取っても同じ。Callable が無い（古いサーバー）／権限エラーも同じ扱い |
| R-11 | セーブに足す項目 | (A) 新しい top-level 任意項目 `weeklyRewards`（下記 §3.4）。`v`・`claimed`（週 id → `{rank, pitz}`）・`checkedThrough`（確認済みの最新の確定週） (B) `shopProgress` に足す (C) セーブに持たず、サーバー記録だけを信じる | **A** | I-2（既存項目不変）に合う。C は client の付与が保存に失敗したとき・リセットしたときに二重付与の判定ができない。`claimed` は**単調な台帳**（週 id の和集合。外したマーカーが古いスナップショットで戻らない）で、直近 12 週に刈り込む（窓 4 より十分長い） |
| R-12 | 「ゲームデータのリセット」後の再受領 | (A) 許容する（リセットでマーカーが消え、窓内の週ならサーバーが同じ結果を返すので再受領できる） (B) サーバーに ack を持たせ、受領済みの週は二度と返さない | **A** | リセットで Pitz も消えるため、窓（4 週）内に本当に獲得した分が戻るだけ。B は往復・失敗時の取りこぼし対策が増える（R-3 の D）。受け入れがたければ B に切り替え可能（サーバー記録に `ackedAt` を足すだけで、セーブ形式は変えない） |
| R-13 | 表示名未設定のプレイヤー | (A) **報酬は名前に依存させない**。モーダルに名前は出さず（「あなた」）、ランキングでは従来どおり「ななしピザ職人」 (B) 受け取りに名前の設定を要求する | **A** | 名前の設定を報酬の前提にすると、ランキング参加者を絞る・設定画面へ誘導する負担を課す。名前設定の促しはモーダルに入れない（1 画面の原則）。必要なら別 Issue で HOME の一行を検討 |
| R-14 | スタート画面での現在順位と報酬の表示 | (A) 「今週のベスト」の下に **1 行**足す（下記 §3.6）。追加の読み取りなし (B) 専用カードを増やす | **A** | 既存の取得結果から出せる（§1.5）。#1071 の 1 画面に収める設計を崩さない（360×640・390×664 の縦で確認）。順位はあくまで**現時点**で、週末に確定することを小さく添える |

### R-2 の方式比較

| 観点 | (A) client が算出 | **(B) Callable で確定（推奨）** | (C) 定期ジョブで全員確定 |
|---|---|---|---|
| 不正耐性 | 低い（順位も額も client の自己申告） | 中〜高（スコアはサーバー検証済み、順位・額・受領記録はサーバー） | 高（同左） |
| 同点の扱い | client の top 10 クエリとは一致するが、圏外の近似順位は使えない | サーバーで 1 か所に固定 | 同左 |
| 取りこぼしの救済 | セーブ側の記録だけに頼る | サーバー記録が残り、同じ結果を再返却できる | 同左 |
| 実装量 | 小（サーバー変更なし） | 中（Callable 1 本＋共有定数＋ルールテスト） | 大（Scheduler・全員分の確定・再実行・監視） |
| 運用 | なし | デプロイ順序（§6）のみ | Scheduler の失敗監視が増える |
| 週の過去分の読み取り | client が毎回 11 件読む | サーバーが受領時に 1 回（結果は記録） | 週 1 回 |

**推奨は B。** A は「サーバー検証済みスコア」の価値を報酬の段で捨てることになる。C は初期の規模に対して過剰。

---

## 3. 設計（推奨案）

### 3.1 共有定数（`src/shared/lunchRushWeeklyRewards.ts`、新規）

```ts
export const WEEKLY_REWARD_TABLE_VERSION = 1;
export const WEEKLY_REWARD_MIN_SCORE = 100;       // R-5: 1 枚以上提供（スコア = 提供数 × 100 + 品質合計）
export const WEEKLY_REWARD_MAX_RANK = 10;
export const WEEKLY_REWARD_CLAIM_WINDOW = 4;      // R-8: 確定済みの直近 4 週
export const WEEKLY_FINALIZE_GRACE_MS = 10 * 60 * 1000; // R-1 付記
export function weeklyRewardPitzForRank(rank: number): number; // 1:500 2:300 3:200 4..10:100 それ以外 0
export function finalizedWeeklyPeriodIds(nowMs: number): string[]; // 確定済みの直近 4 週（新しい順）。isoWeekId を使う
```

- `finalizedWeeklyPeriodIds` は `nowMs - GRACE` が属する週より**前**の週だけを返す（境界の 10 分間は前の週を確定扱いにしない）。年またぎ・53 週の単体テストを置く。
- サーバーと client の両方がこのファイルを import する（既存の `shared/lunchRushPeriodIds.ts` と同じ方式）。

### 3.2 サーバー: Callable `claimWeeklyRankReward`（`functions/src/claimWeeklyRankReward.ts`、新規）

- `onCall({ region: "asia-northeast1" })`（`submitLunchRushScore` と同じリージョン。client の `getFunctions()` も同じリージョン）。要認証（匿名可）。**入力なし**（週の指定を client に任せない。サーバー時計で候補週を決める）。
- 処理（`finalizedWeeklyPeriodIds(deps.now())` の各週について）:
  1. `users/{uid}/weeklyRewards/{periodId}` があれば**その内容をそのまま返す**（不変・冪等）。
  2. 無ければ、その週の entries を `orderBy(score desc), orderBy(achievedAt asc), orderBy(__name__ asc), limit(10)` で読み、自分の uid の添字 + 1 を順位とする。
     自分が圏外、または `score < WEEKLY_REWARD_MIN_SCORE` なら**報酬なし**（記録しない。確認済みの印は client の `checkedThrough` が持つ）。
  3. 圏内なら、トランザクションで `users/{uid}/weeklyRewards/{periodId}` を**無ければ作成**（`{ rank, pitz, score, tableVersion, createdAt }`）。競合したら既存を返す。
- 戻り値: `{ finalizedThrough: "weekly_YYYY-Www", rewards: [{ periodId, rank, pitz, score }] }`（`rewards` は報酬のある週のみ、新しい順）。
- 読み取りは 1 呼び出しで最大 `4 × (10 + 1)` 件。client は §3.5 のとおり**新しい確定週が増えたときだけ**呼ぶので、1 プレイヤーあたり週 1 回程度。
- `firestore.rules` の変更は**不要**（サブコレクション `users/{uid}/weeklyRewards` は deny-by-default のまま。client は読まない）。ルールテストに「client は読み書きできない」を 1 本足す。
- ログ: `rank`・`pitz`・`periodId` のみ（uid は出さない）。

### 3.3 client: 呼び出しラッパー（`src/firebase/claimWeeklyRankReward.ts`、新規）

- `submitLunchRushScore.ts` と同じ型の薄いラッパー。`{ status: "unavailable" | "error" | "success", ... }` を返し、**例外を投げない**（I-3）。

### 3.4 セーブ形式: `weeklyRewards`（M2 の流儀）

```json
"weeklyRewards": {
  "v": 1,
  "checkedThrough": "weekly_2026-W49",
  "claimed": { "weekly_2026-W48": { "rank": 2, "pitz": 300 } }
}
```

| 項目 | 内容 |
|---|---|
| 置き場所 | `teto-pizza-save-v1` の top-level 任意項目。`schemaVersion: 2` 据え置き。`KNOWN_SAVE_KEYS` に追加。古いビルドは未知キーとして保持（消えない） |
| 読み込み（fail-soft） | `v !== 1` なら項目全体を「無い」扱い。`claimed` の 1 件が壊れていればその 1 件だけ捨てる（週 id が `weekly_YYYY-Www` 形式でない、`rank` が 1〜10 の整数でない、`pitz` が `weeklyRewardPitzForRank(rank)` と**一致しない**）。`checkedThrough` が形式不正なら「無い」 |
| 既定値 | `claimed` が空かつ `checkedThrough` 無し → **キーを書かない** |
| マージ（保存時） | `claimed`: 週 id の和集合（既存マーカーは消えない。同じ週 id で値が違えば**保存済みを残す**）。`checkedThrough`: 辞書順の max。いずれも古いスナップショットが下げない |
| 刈り込み | `claimed` は新しい 12 週まで（`WEEKLY_REWARD_CLAIM_WINDOW` の 3 倍）。刈り込み後にそれより古いマーカーが戻らないよう、刈り込みは**保存時にだけ**行い、窓（4 週）より外の週はサーバーも返さないので再受領は起きない |
| スナップショット | `progressionSnapshotOf`（`roundCommit.ts`）に `weeklyRewards` を足す。保存エフェクトと検証つきコミットが同じスナップショットを書く |
| 移行 | 既存セーブは項目なし = 何も受領していない。**初回は `checkedThrough` が無い** → 窓内の確定週をすべて確認する（新機能の公開前の週に entries があっても、窓内なら受け取れる。これは意図どおりか R-8 のついでに確認したい点 → §7.2 の確認事項 1） |
| エクスポート／インポート | M2 §7 の対象に `weeklyRewards` を含める（マーカーが消える方向のインポートは R-12 と同じ扱い） |

### 3.5 client: 受領フロー（HOME 表示時）

純関数 `settleWeeklyRewards(saved, serverResult)` と、`runHomeMenuSettlement` と同型の `runWeeklyRewardClaim(state, serverResult, storage)` を `roundCommit.ts` に置く。

1. **呼ぶ条件**（すべて満たすとき）: HOME が表示され、Firebase が使え、`finalizedWeeklyPeriodIds(now)` の先頭が `weeklyRewards.checkedThrough` より新しい（= 新しい確定週がある）、このセッションで未試行または前回成功していない、ほかの通知が出ていない（R-7）。
2. `claimWeeklyRankReward()` を呼ぶ。`unavailable`・`error` は何もせず終了（再試行は次の HOME 表示、1 セッションの失敗は 1 回まで。R-10）。
3. `rewards` のうち、`claimed` に**まだ無い週**だけを新規分とする（二重付与の防止はここ）。
4. **durable な保存を読み直し**、`saved.pitzBalance === state.pitzBalance`（`runHomeMenuSettlement` と同じ条件）でなければ**何もしない**（次回の HOME に回す）。
5. 1 回の検証つき書き込みで `pitzBalance += 新規分の合計`、`weeklyRewards.claimed` に新規分、`checkedThrough = finalizedThrough` を**同じ `setItem`** で書く。成功したときだけ reducer に `CREDIT_WEEKLY_REWARD` を dispatch して表示を更新し、モーダルの内容（新規分の一覧と合計）を state に載せる。
6. 新規分が空（圏外・報酬なし）でも `checkedThrough` だけは書く（次回から呼ばない）。モーダルは出さない（R-9）。書き込みに失敗したら**何も進めない**（Pitz も `checkedThrough` も。次回やり直し）。

保存の失敗・タブ競合: 既存の `stale-save` 保護が書き込みを拒否する。その場合は 4. と同じく何も付与されず、次回の HOME で再試行する（サーバーは同じ結果を返す）。

### 3.6 画面

**A. 「先週の結果＋報酬」モーダル（HOME）**

- 既存の通知モーダル（`SettledRoundNotice` など）と同じ作り。`data-modal-kind="info"`、**1 画面・スクロールなし**。
- 構成: 見出し「先週のランチラッシュ結果」→ 新しい週から最大 4 行（`3/9〜3/15`: `🥈 2位  +300 Pitz`）→ 大きく「合計 +〇〇 Pitz」→ 「受け取る」ボタン 1 つ（押すとモーダルを閉じるだけ。Pitz はすでに付与済み。押さなくても失われない）。
- 1 週だけのときは行を 1 つにして、順位に応じた絵文字（🥇🥈🥉・4〜10 位は 🏅）。名前は出さない（R-13）。
- 「付与は自動で、すでにお財布に入っている」ことを一文で添える。

**B. スタート画面の現在順位と報酬（`LunchRushScreen`）**

「今週のベスト」カードの下に 1 行（既存の `useWeeklyLeaderboard` の結果だけで出す）:

| 状態 | 表示（案） |
|---|---|
| 今週の entry なし（スコア 100 未満を含む） | 「10 位以内で 100〜500 Pitz」 |
| 10 位以内 | 「いま 3 位 → 200 Pitz（週末に確定）」 |
| 圏外 | 「いま 14 位。10 位まであと ○○ 点（100 Pitz）」（`top[9].score − 自分のスコア` から計算。圏外の順位は近似なので**順位の数字は出さず「圏外」とだけ**出す案も可。R-14 の細部） |
| 取得中・取得失敗 | 行を出さない（既存の「—」と同じ扱い） |

- 360×640・390×664 の縦で 1 画面に収まることを `layout-chromium` で確認する（#1071 の契約を崩さない）。表示の確定は実装 PR のスクリーンショットで Owner が確認する。

---

## 4. 境界・失敗系の一覧

| # | 状況 | 結果 |
|---|---|---|
| E-1 | 週の切り替わり（JST 月曜 00:00）の直前に提出が飛行中 | サーバーは提出の開始時に period id を決めるので、トランザクションが数秒遅れても**前の週の entry に書かれうる**。そのため確定は境界の **10 分後**（`WEEKLY_FINALIZE_GRACE_MS`）。確定後に前の週の entry が変わる経路は無い |
| E-2 | 年またぎ・53 週 | `isoWeekId` が解決。`finalizedWeeklyPeriodIds` のテストで 2026-W53 / 2027-W01 を固定 |
| E-3 | ゲームを 5 週間以上開かない | 窓（4 週）より前の週は失効（R-8）。モーダルには出ない |
| E-4 | 同じ週を二重に受領しようとする（連打・別タブ・リロード） | セーブのマーカーとサーバー記録で、付与は 1 回。付与済みの週はサーバーが同じ結果を返しても `claimed` にあるので足さない |
| E-5 | サーバー記録は作られたが、client の保存に失敗 | `checkedThrough` も `claimed` も進まない → 次回、同じ結果が返り、付与される（取りこぼさない） |
| E-6 | 付与後にクラッシュ（`setItem` は成功・dispatch 前） | 次回読み込みでセーブ側に `claimed` があるので、再付与されない。**モーダルが出ないまま Pitz だけ増える**ケースがありうる（付与自体は正しい）。モーダル表示は state のみで、`claimed` 全体からは再構築しない（許容。§7.2 確認事項 2） |
| E-7 | 名前未設定・改名 | 報酬は uid にひもづく。名前は関与しない（R-13） |
| E-8 | uid が変わった（ブラウザのデータ消去・別端末） | 新しい uid では先週の entry が無い = 報酬なし。既存ランキングと同じ性質 |
| E-9 | 先週の entry が `score < 100` のみ | 報酬なし（R-5）。`checkedThrough` は進める |
| E-10 | ロールバックしたビルド | `weeklyRewards` を未知キーとして保持し、書き込み時に戻す。付与はされない |

---

## 5. テスト計画

- **共有定数**（vitest）: `weeklyRewardPitzForRank` の全順位（0・1・2・3・4・10・11）、`finalizedWeeklyPeriodIds` の境界（月曜 00:09 / 00:10、年またぎ、53 週）。
- **サーバー**（`functions/src/claimWeeklyRankReward.test.ts`、既存の `deps` 注入方式）: 圏内の各順位の額／圏外／スコア 0／記録済みの再返却（不変）／トランザクション競合／同点（score 同一で `achievedAt`・`uid` で決まる）／認証なし／窓外の週／空の週。
- **ルール**（`firestore.rules.test.ts`）: `users/{uid}/weeklyRewards/*` は本人でも読み書き不可。既存の `leaderboards` ルールは不変。
- **セーブ**（`persistence.*.test.ts`、M2 と同じ型）: 読み込みの fail-soft（`v` 違い・壊れた 1 件・不一致の額）、マージ（和集合・max・保存済みを残す）、刈り込み、未知キー保持、既定値は書かない、`unknown-schema` の拒否が変わらない。
- **受領フロー**（`roundCommit.*.test.ts`）: 付与 1 回・二重呼び出しで増えない・`saved.pitzBalance !== state.pitzBalance` で何もしない・書き込み失敗で何も進まない・新規分が空でも `checkedThrough` が進む。
- **画面**: モーダルのスナップショットと 1 画面に収まること（360×640・390×664・390×844）。スタート画面の 1 行の 4 状態。通知の優先順位（保存通知があるときは出ない）。
- **E2E**: Firebase を使わない既存の E2E 方針に合わせ、`window` のテストフックで `claimWeeklyRankReward` の結果を差し替える（本番ビルドには入れない。`tools/testHooksPlugin.ts` の既存方式）。WebKit・Chromium の両方。
- **Human Verification**: UI を変えるので `TETO_HUMAN-VERIFICATION-POLICY.md` に従い、ビフォー・アフターのスクリーンショットと HV 動画（390×844）を表示 PR で用意する。

---

## 6. 実装の PR 分割案

| PR | 内容 | 依存 | 備考 |
|---|---|---|---|
| **P1 サーバー** | 共有定数 `lunchRushWeeklyRewards.ts`・Callable `claimWeeklyRankReward`・ルールテスト・`firestore.indexes.json`（必要なら）・client ラッパー `src/firebase/claimWeeklyRankReward.ts`・テスト | なし | **本番デプロイは先**（`TETO_FIREBASE-GITHUB-ACTIONS-PRODUCTION-DEPLOY_1.0.md` の手順）。client が先に出ても、Callable が無いときは R-10 でスキップされる |
| **P2 セーブ** | `weeklyRewards`（読み込み・マージ・スナップショット・`KNOWN_SAVE_KEYS`）・`CREDIT_WEEKLY_REWARD`・`runWeeklyRewardClaim`・テスト | P1 の共有定数 | UI なし |
| **P3 HOME モーダル** | HOME 表示時の呼び出し・優先順位・「先週の結果＋報酬」モーダル・E2E・HV | P1・P2 | UI 変更 |
| **P4 スタート画面の表示** | `LunchRushScreen` の現在順位＋報酬の 1 行・client の top 10 クエリへ `documentId()` の追加（R-4）・レイアウト確認・HV | P1 の共有定数のみ（P2・P3 と独立） | UI 変更。P1 の直後に並行可 |

- 各 PR は Draft。1 PR あたり 10 ファイル前後に収める（ファイル数は PR 本文に書く）。
- 本番での確認: P1 デプロイ後、実機で 1 週間分の確定を待たずに確認できるよう、**テスト用に週を差し替えるのはサーバーのテストだけ**にする（本番に週の指定やデバッグ用の入力を作らない）。

---

## 7. 対象外・不変・未確認事項

### 7.1 対象外

- 食材報酬（2027 年 1 月の在庫システムと合わせて v2 候補）／評判・称号への加算（D-5）／月間・通算ランキングの報酬／先週の順位の全員向け表示（R-9）／名前設定の促し（R-13）。
- 既存のスコア計算・提出フロー・ランキング表示（R-4 の `documentId()` 追加を除く）。

### 7.2 確認したい点（判断表の外）

1. **公開前の週の扱い**: 初回リリース時、`checkedThrough` が無い既存プレイヤーは窓内（直近 4 週）の確定週をすべて確認する。公開前の週の上位者が遡って報酬を受け取るのは意図どおりか。
   意図しないなら、サーバーに**報酬の開始週**（例: 公開週の次の週以降）を定数で持たせる（`WEEKLY_REWARD_FIRST_PERIOD_ID`）。**推奨は開始週を持たせる**（公開前の週に報酬の予告が無かったため）。
2. **付与後クラッシュでモーダルが出ない**（E-6）: 許容でよいか。許容しない場合は「モーダル未確認」のフラグを `weeklyRewards` に足す（形式の変更は任意項目の追加のみ）。
3. **対象外の偽造リスク**: 報酬が付くと `serves[]` の偽造に動機が生まれる（§1.3）。サーバーは構造検査と上限しか持たない。本設計は**報酬の判定を既存の検証の線に乗せるだけ**で、検証自体は強めない。
   報酬開始後に、異常な上位スコア（例: 品質が全提供でほぼ満点・提供ペースが上限付近）を監視・保留する仕組みを別 Issue で立てるか。

### 7.3 実装時に確認するもの（設計では推測していない点）

- `orderBy("__name__")` を足した top 10 クエリが既存の複合インデックス 1 本で通るか（エミュレータで確認。通らなければ `firestore.indexes.json` に 1 本足す）。
- 匿名 Auth の uid が、Callable の `request.auth.uid` と entries のドキュメント id で一致していること（`submitLunchRushScore` が同じ値で書いているので一致するはずだが、P1 のテストで固定する）。
- スタート画面の 1 行が 360×640 で他の要素を押し出さないこと。
