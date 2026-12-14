# Issue #1220 — ホーム画面から常連帳へ遷移できる（Result）

- HOME の「特別注文」カードの下に幅いっぱいの「常連帳」カードを追加（`data-testid="home-open-regulars-book"`）。
  `state.regulars` があるときだけ表示（注文ボードの入口と同じ条件）。タップで既存の `RegularsBookScreen` を開き、「戻る」で HOME に戻る。
- 常連帳の状態は App のセッション内 state（`homeBookOpen`）。HOME 以外の画面に移ると閉じる。保存・スキーマ・ナビ履歴は変更なし。
- 注文ボード左上の入口は変更なし。
- テスト: `HomeScreen.regularsBook.test.tsx`（表示・タップ・未配線時は非表示）。screens / i18n / regularsBookUi 674 件 PASS、`tsc -b` クリーン。
- Screenshots: `docs/reports/screenshots/issue-1220-home-regulars-book/`（before-home / after-home / after-book / after-back-home、390×844）。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| issue-1220-home-regulars-book.mp4（セッション内で直接提出、repo には含めない） | 390×844 | 8.8 秒 | 168 KB（H.264） | PASS |

確認できること: HOME に常連帳カードが出る → タップで常連帳が開く → 戻るで HOME に戻る。

Video Verification: PASS
