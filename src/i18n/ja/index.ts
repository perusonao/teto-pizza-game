import { advancedOrders } from "./advancedOrders";
import { dex } from "./dex";
import { dinner } from "./dinner";
import { dough2 } from "./dough2";
import { home } from "./home";
import { lunchRush } from "./lunchRush";
import { menuDev } from "./menuDev";
import { missionResult } from "./missionResult";
import { orderBoard } from "./orderBoard";
import { pantry } from "./pantry";
import { pizzaSelect } from "./pizzaSelect";
import { regularsBook } from "./regularsBook";
import { result } from "./result";
import { roundNotice } from "./roundNotice";
import { sauceMetrics } from "./sauceMetrics";
import { save } from "./save";
import { settings } from "./settings";
import { shop } from "./shop";
import { shopHint } from "./shopHint";

/** The Japanese dictionary (the only locale; #1176). Add one file per area and list it here. */
export const ja = { advancedOrders, dex, dinner, dough2, home, lunchRush, menuDev, missionResult, orderBoard, pantry, pizzaSelect, regularsBook, result, roundNotice, sauceMetrics, save, settings, shop, shopHint } as const;
