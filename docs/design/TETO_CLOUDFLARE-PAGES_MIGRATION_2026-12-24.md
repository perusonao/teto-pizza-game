# ブラウザ版の pizza.sonaogames.com 移行手順（Cloudflare Pages）

状態: **準備のみ**。公開の切り替え・DNS・Cloudflare・Firebase の設定は未実施で、それぞれ Owner が行う。

現行の本番は <https://perusonao.github.io/teto-pizza-game/>（GitHub Pages、`.github/workflows/deploy.yml`）。
移行先は <https://pizza.sonaogames.com/>（ルート配信）。

## 1. ビルドモード

| コマンド | base | 出力 | `appBuild` | 用途 |
| --- | --- | --- | --- | --- |
| `npm run build` | `/teto-pizza-game/` | `dist` | `web` | GitHub Pages（現行） |
| `npm run build:web-root` | `/` | `dist` | `web` | Cloudflare Pages（移行先） |
| `npm run build:app` | `./` | `dist-app` | `app` | Capacitor アプリ版 |

`web-root` だけが、出力した `manifest.webmanifest` の `start_url` と `scope` を `/` にする
（`public/` の元ファイルは変えない）。

## 2. Cloudflare Pages のプロジェクト設定

| 項目 | 値 |
| --- | --- |
| 接続するリポジトリ | `perusonao/teto-pizza-game` |
| Production branch | `main` |
| Framework preset | なし（None） |
| Root directory | 空欄（リポジトリ直下） |
| Build command | `npm run build:web-root` |
| Build output directory | `dist` |

環境変数（**Production** 環境に設定する）:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`
- `NODE_VERSION` = `22`（推奨。GitHub Actions と同じ系列。Firebase の値ではない）

値は GitHub Pages のビルドで使っている Repository secrets と同じもの。GitHub の secrets は後から読めないので、
Firebase Console の「プロジェクトの設定 → マイアプリ → 構成」から取る。`VITE_FIREBASE_AUTH_DOMAIN` も同じ値のままにする
（独自ドメインに変えない）。

注意:

- 4 件のどれかが欠けても **ビルドは成功し**、Firebase 未設定（ランキング等が使えない）の状態で公開される。公開前に必ず画面で確認する。
- `VITE_PREVIEW_MODE` は設定しない（セーブのキーが Preview 用に変わる）。
- `wrangler.toml` は追加しない（別プロジェクトで、ダッシュボードの環境変数がビルドに渡らなくなった）。
- `.npmrc`（`legacy-peer-deps`）は不要。`npm ci --strict-peer-deps` が通る。
- リポジトリ直下の `functions/` は **Firebase** の Cloud Functions で、Pages Functions ではない。Cloudflare Pages はこの名前の
  ディレクトリを検出する。`onRequest*` の export は無いので「No routes found … skipping」の警告で先へ進む想定だが、
  **Cloudflare 上では未確認**。初回のビルドログで確認し、失敗する場合はここを対処してから切り替える。
- ブランチや PR ごとの Preview デプロイ（`*.pages.dev`）は別オリジン。環境変数を Production だけに設定すれば、
  Preview は Firebase 未設定のままになる。

## 3. Firebase 側の設定

公開を切り替える **前** に行う。`perusonao.github.io` の既存の登録は消さない（旧 URL も当面使う）。

1. Firebase Console → Authentication → Settings → 承認済みドメイン に `pizza.sonaogames.com` を追加する。
2. Google Cloud Console → API とサービス → 認証情報 → ブラウザ用 API キー → アプリケーションの制限（HTTP リファラー）に
   `https://pizza.sonaogames.com/*` を追加する。
   - 現在リファラー制限が無い場合は、新ドメインだけを追加して制限を有効にしない（旧 URL とログイン用ドメインが使えなくなる）。
   - `*.pages.dev` の URL で Firebase を使った確認をする場合は、その URL も許可が必要。

## 4. セーブデータの移行

セーブはブラウザの `localStorage` にあり、**オリジンごとに別**。新ドメインを開くと最初の状態で始まる。自動では引き継がれない。

プレイヤーの手順:

1. **旧 URL** で、設定の「データの書き出し・読み込み」→「データを書き出す」（または「テキストをコピー」）。
2. **新 URL** で、同じ場所の「データを読み込む…」→ ファイルを選ぶ（またはテキストを貼り付ける）→ 内容を確認 →「置き換える」。

ホーム画面に追加して遊んでいる場合は、そのアイコンから開いた画面で書き出す（ブラウザとは保存先が分かれることがある）。
新 URL をホーム画面に追加し直す必要もある。

書き出しに **含まれないもの**:

- Firebase の匿名ログイン（新ドメインでは別の利用者になる）。ランキングの登録名と過去の順位は旧 ID に残る。
  名前は新ドメインで付け直す。**旧 ID の未受け取りの週間ランキング報酬は新ドメインから受け取れない**ので、
  受け取ってから書き出すよう案内する。
- セーブとは別のキーに置くもの（本編購入の権利の控え、購入案内の表示記録）と、退避された過去のバックアップ。

公開前の確認: 旧 URL で書き出したファイルを新 URL で読み込み、図鑑・Pitz・評判・在庫が一致すること（iPhone Safari を含む）。

## 5. 旧 URL の扱い

- **切り替え直後に旧 URL を止めたり、自動転送したりしない。** 転送すると、旧オリジンのセーブを書き出せなくなる。
- 移行期間中は旧 URL を遊べる状態のまま残し、引っ越し先と書き出しの手順を案内する。
- `main` への push は引き続き GitHub Pages にもデプロイされる（`deploy.yml` は変更していない）。
- 案内の文言・表示場所、移行期間、旧 URL の終了方法は **未決定（Owner 判断）**。ゲーム内の案内表示は別の PR で扱う。
- 同じ `perusonao.github.io` を使う共有 Preview は、この移行の対象外。

## 6. 切り替え順序

1. Cloudflare Pages プロジェクトを作り、`*.pages.dev` でビルドと表示を確認する。
2. Firebase 側の設定（§3）を追加する。
3. 独自ドメイン `pizza.sonaogames.com` を割り当てる（DNS）。
4. 新 URL で確認する: 起動、アイコン、ホーム画面追加、ランキングの表示と送信、セーブの読み込み。
5. 旧 URL の案内を始める（§5）。

戻す場合: 案内を止めて旧 URL を使ってもらう。新 URL で進めた分は、同じ書き出し・読み込みで旧 URL へ戻せる。
