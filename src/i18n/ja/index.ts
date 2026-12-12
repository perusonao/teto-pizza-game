import { home } from "./home";
import { lunchRush } from "./lunchRush";
import { orderBoard } from "./orderBoard";
import { pizzaSelect } from "./pizzaSelect";
import { regularsBook } from "./regularsBook";
import { result } from "./result";
import { roundNotice } from "./roundNotice";
import { save } from "./save";

/** The Japanese dictionary (the only locale; #1176). Add one file per area and list it here. */
export const ja = { home, lunchRush, orderBoard, pizzaSelect, regularsBook, result, roundNotice, save } as const;
