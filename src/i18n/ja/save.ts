/** Player-facing Japanese copy for the save area (#1176 stage 1). Moved verbatim from saveNoticeCopy / saveDiagnosticsCopy: no wording change. */
export const save = {
  notice: {
    futureVersion: {
      title: "新しいバージョンの保存データがあります",
      body: "この端末のデータは、より新しいバージョンのゲームで保存されたものです。データはそのまま残していますが、このバージョンでは保存されません。いま遊んでいる内容は、再読み込みすると失われる可能性があります。最新版で開いてください。",
    },
    corrupt: {
      title: "保存データを読み込めませんでした",
      bodyBackedUp:
        "壊れたデータは端末内に退避してあります。これはバックアップで、復元ではありません。以前の進行は復元されておらず、新しいデータで始めています。",
      bodyNotBackedUp:
        "新しいデータで始めています。以前の進行は復元されていません。次に保存するとき、壊れたデータは消さずに、バックアップとして端末内へ退避します（復元ではありません）。",
    },
    backupFailed: {
      title: "壊れた保存データを退避できませんでした",
      bodyTooLarge: "データが大きすぎて退避できないため、上書きを止めています。この状態ではプレイ内容は保存されません。",
      bodyOther: "退避コピーを安全に作れなかったため、上書きを止めています。この状態ではプレイ内容は保存されません。",
    },
    storageUnavailable: {
      title: "保存先にアクセスできません",
      body: "ブラウザの保存領域を読み取れないため、プレイ内容は保存されません。プライベートブラウズや保存の設定を確認してください。",
    },
    loadFailed: {
      title: "保存データを読み込めませんでした（一時的な失敗）",
      body: "起動時に保存データを読み込めなかったため、いま表示している内容はあなたの保存データではありません。保存データには手を加えていません。上書きを防ぐため、この画面での内容は保存されません。ページを再読み込みすると、保存データを読み込み直せます。",
    },
    staleSave: {
      title: "保存先が想定と異なります",
      body: "保存先の内容が、この画面が最後に読み書きした内容と一致しません（別のタブなどで更新された場合のほか、保存の確認が一時的に失敗した場合にも起こります）。保存データを上書きしないよう、この画面での内容は保存されません。ページを再読み込みすると、保存先の内容を読み込み直せます（この画面での未保存の進行は失われます）。",
    },
    saveTooLarge: {
      title: "保存データが大きくなりすぎました",
      body: "この版では読み込めない記録を消さないよう、保存を止めています。保存データには手を加えていません。この状態ではプレイ内容は保存されません。",
    },
    backupKept: {
      title: "以前の保存データを退避してあります",
      bodyUnknownSchema: "新しいバージョンで保存されたデータを、リセットの前に端末内へ退避しました。",
      bodyReplacedByImport:
        "読み込んだデータに置き換えました。置き換える前の保存データは、消さずに端末内へ退避してあります。",
      bodyOther:
        "読み込めなかった保存データを、消さずに端末内へ退避しました。これはバックアップで、復元ではありません。以前の進行は復元されていません。",
    },
  },
  diag: {
    step: {
      bake: "焼成",
      postBake: "仕上げ",
      leave: "ホームへ戻る",
      dinnerClear: "特別注文",
      homeMenu: "ホームの精算",
      acknowledge: "完了の確認",
      shopExpansion: "店の拡張",
      weeklyReward: "ランキング報酬",
      autoSave: "自動保存",
      storageEvent: "別タブの変更検知",
    },
    reason: {
      staleSave: "保存先が想定と異なる",
      loadFailed: "起動時に読み込めなかった",
      storageError: "保存先を読めない",
      unknownSchema: "新しい版のデータ",
      quarantineFailed: "退避に失敗",
      quarantineTooLarge: "退避するには大きすぎる",
      saveTooLarge: "保存データが大きすぎる",
      quota: "保存領域がいっぱい",
      unavailable: "書き込めない",
      dropped: "書いた内容が残らなかった",
      mismatch: "保存内容が食い違った",
      oversize: "記録が大きすぎる",
      occupied: "前回の記録が残っている",
      recordsRefused: "記録を保存できない",
    },
    attempt: {
      ok: "成功",
      failed: "失敗（{reason}）",
      reasonUnknown: "不明",
      phase: "画面:{phase}",
      roundId: "調理ID:{roundId}",
      noWrite: "書込なし",
      length: "{n}文字",
    },
    m2Item: {
      regulars: "常連",
      shopGrowth: "店の成長",
      shopSetup: "メニュー・仕入れの選択",
      advancedOrders: "上級注文",
    },
    shopGrowthSubKey: {
      starterLedger: "スターター在庫台帳",
      starterRefill: "スターター自動補充",
      grants: "支給台帳",
    },
    report: {
      line: "{item}：{result}",
      read: "読み込み済み",
      readDropped: "読み込み済み（壊れた {n} 件を除外）",
      newerVersion: "新しい版のデータ（読まずに保持）",
      unreadable: "読めない形式（無いものとして扱う）",
      droppedValue: "壊れた値を除外",
      promotionNew: "昇格の仕組み：新（拡張で昇格）",
    },
  },
} as const;
