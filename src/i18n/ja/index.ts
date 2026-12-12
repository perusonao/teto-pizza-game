import { dex } from "./dex";
import { dinner } from "./dinner";
import { home } from "./home";
import { lunchRush } from "./lunchRush";
import { missionResult } from "./missionResult";
import { orderBoard } from "./orderBoard";
import { pizzaSelect } from "./pizzaSelect";
import { regularsBook } from "./regularsBook";
import { result } from "./result";
import { roundNotice } from "./roundNotice";
import { save } from "./save";
import { settings } from "./settings";
import { shopHint } from "./shopHint";

/** The Japanese dictionary (the only locale; #1176). Add one file per area and list it here. */
export const ja = { dex, dinner, home, lunchRush, missionResult, orderBoard, pizzaSelect, regularsBook, result, roundNotice, save, settings, shopHint } as const;
