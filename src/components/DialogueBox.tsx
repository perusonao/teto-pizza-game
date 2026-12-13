import type { DialogueLine } from "../data/dialogue";
import { orderCustomerByKey } from "../data/orderCustomers";
import { ORDER_CUSTOMER_PORTRAITS } from "../screens/orderCustomerArt";
import tetoImg from "../assets/characters/teto.webp";
import { t } from "../i18n";

export function DialogueBox({ speaker, textJa }: DialogueLine) {
  const name = speaker === "teto" ? t("commonUi.dialogue.teto") : orderCustomerByKey(speaker).nameJa;
  const portrait = speaker === "teto" ? tetoImg : ORDER_CUSTOMER_PORTRAITS[speaker];
  return (
    <div className={`dialogue-box dialogue-box--${speaker}`}>
      <img className="dialogue-box__portrait" src={portrait} alt={name} />
      <div className="dialogue-box__bubble">
        <span className="dialogue-box__name">{name}</span>
        <p className="dialogue-box__text">{textJa}</p>
      </div>
    </div>
  );
}
