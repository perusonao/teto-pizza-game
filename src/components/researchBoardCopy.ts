import { t } from "../i18n";
/** Research Board (Phase 2 / S4) copy: fixed strings, the same for every target. */
export const BOARD_COPY = {
  title: t("research.board.title"),
  note: t("research.board.note"),
  known: t("research.board.known"),
  excluded: t("research.board.excluded"),
  unsure: t("research.board.unsure"),
  total: (n: number) => t("research.board.total", { n }),
} as const;
