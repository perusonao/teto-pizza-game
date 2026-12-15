/**
 * 本編購入 1.0 PR-4（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §7、D-7）: 購入画面・入口・自動表示の文言。
 * 見出し・導入・お礼・自動表示はてっちゃんの声、法律やストアのために要る行は です・ます。{price} はストアが返す価格の文字列、
 * {store} は App Store か Google Play。
 */
export const purchase = {
  sheet: {
    title: "お店の続き、いっしょに作ろう！",
    intro: "第1章の12品は、ずっと無料で遊べるよ。本編を買うと、第2章からのメニューとお店の続きが開くよ！",
    waiting: "判明している{n}品は、買ったらすぐメニューに入るよ！",
    later: "またあとで",
    unlocksTitle: "本編で開くもの",
    unlockMenu: "第2章からのメニュー48品",
    unlockRanks: "職人への昇格と、その先の達人・匠（昇格には今までどおり条件と拡張費の Pitz が要ります）",
    unlockRegulars: "常連さんの4人目から",
    unlockNoAds: "広告はありません（無料のあいだも、買ったあとも）",
    price: "{price}・1回きりのお支払い",
    priceLoading: "価格を読み込み中…",
    priceUnavailable: "価格を読み込めませんでした。通信を確かめて、開き直してください。",
    oneTime: "月額料金や追加の支払いはありません。",
    paymentTiming: "お支払いは{store}のアカウントで、購入を確定したときに行われます。",
    availability: "購入が済むと、すぐに本編を遊べます。",
    refund: "購入を確定したあとは、このアプリから取り消せません。返金は{store}の規定に従います。",
    family: "ファミリー共有に対応しています。同じファミリー共有グループの家族も、追加の支払いなしで本編を遊べます。",
    buy: "{price}で本編を買う",
    buyUnavailable: "いまは購入できません",
    owned: "本編は購入済みです。ご購入ありがとうございます。",
    restore: "購入を復元",
    webOnlyApp: "本編はアプリで購入できます（App Store・Google Play）",
    closeAria: "購入画面を閉じる",
    storeIos: "App Store",
    storeAndroid: "Google Play",
  },
  status: {
    purchased: "ありがとう！これでお店をもっと大きくできるね。",
    processing: "購入の手続き中…",
    cancelled: "購入をやめました。お支払いはされていません。",
    pending: "お支払いの手続きがまだ終わっていません。終わると自動で本編が開きます。",
    failed: "購入できませんでした。通信を確かめて、もう一度お試しください。",
    restoring: "購入を確かめています…",
    restored: "本編の購入を復元しました。",
    notFound: "復元できる購入が見つかりませんでした。購入したときと同じ{store}のアカウントか確かめてください。",
    notAllowed: "この端末では購入が制限されています。端末のペアレンタルコントロールや購入の設定を確かめてください。お支払いはされていません。",
    restoreFailed: "購入を確かめられませんでした。通信を確かめて、もう一度お試しください。",
    ok: "OK",
  },
  auto: {
    reputation: "⭐ 評判が職人の目安に届いたよ！職人からの続きは本編で遊べるよ",
    conditions: "🎉 職人の条件がそろったよ！昇格は本編で遊べるよ",
  },
  entry: {
    rankUpLocked: "本編を見る（職人への昇格）",
    settingsTitle: "本編",
    settingsDesc: "第1章の12品は無料で遊べます。第2章からのメニューと職人からの昇格は本編で開きます。",
    settingsOpen: "本編を見る",
    settingsOwned: "本編を遊べます。ご購入ありがとうございます。",
  },
} as const;
