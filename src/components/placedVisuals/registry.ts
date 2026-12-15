import { createElement, type ComponentType, type ReactElement } from "react";
import { AnchovyFillets } from "./AnchovyFillets";
import { AppleSlices } from "./AppleSlices";
import { BakedBeans } from "./BakedBeans";
import { BellPepperStrips } from "./BellPepperStrips";
import { BlackOliveRings } from "./BlackOliveRings";
import { BoiledEggSlices } from "./BoiledEggSlices";
import { usesBoiledEggSlices } from "./eggPlacedData";
import { BaconStrips } from "./BaconStrips";
import { BaconLardons } from "./BaconLardons";
import { usesBaconLardons } from "./baconLardonsData";
import { BasilLeafPair } from "./BasilLeafPair";
import { BeefChunks } from "./BeefChunks";
import { BurrataTorn } from "./BurrataTorn";
import { CaperBuds } from "./CaperBuds";
import { ChickenChunks } from "./ChickenChunks";
import { CherryTomatoHalves } from "./CherryTomatoHalves";
import { CilantroSprigs } from "./CilantroSprigs";
import { ClamPlaced } from "./ClamPlaced";
import { MusselPlaced } from "./MusselPlaced";
import { ArtichokeQuarters } from "./ArtichokeQuarters";
import { CornKernels } from "./CornKernels";
import { CreamCheeseDollops } from "./CreamCheeseDollops";
import { CucumberSlices } from "./CucumberSlices";
import { EggplantRounds } from "./EggplantRounds";
import { EggSunnySideUp } from "./EggSunnySideUp";
import { FontinaMelts } from "./FontinaMelts";
import { FreshTomatoSlices } from "./FreshTomatoSlices";
import { GarlicSlices } from "./GarlicSlices";
import { MincedGarlic } from "./MincedGarlic";
import { usesMincedGarlic } from "./mincedGarlicData";
import { GorgonzolaChunks } from "./GorgonzolaChunks";
import { GoatCheeseCrumbles } from "./GoatCheeseCrumbles";
import { SwissCheeseSlices } from "./SwissCheeseSlices";
import { GreenOnionRings } from "./GreenOnionRings";
import { GreenPepperRings } from "./GreenPepperRings";
import { HamSlices } from "./HamSlices";
import { LemonSlices } from "./LemonSlices";
import { MushroomSlices } from "./MushroomSlices";
import { OnionSlices } from "./OnionSlices";
import { OreganoScatter } from "./OreganoScatter";
import { PaprikaPowderScatter } from "./PaprikaPowderScatter";
import { WalnutPieces } from "./WalnutPieces";
import { LambSlices } from "./LambSlices";
import { SweetPotatoChunks } from "./SweetPotatoChunks";
import { ParsleyScatter } from "./ParsleyScatter";
import { ParmigianoSprinkle } from "./ParmigianoSprinkle";
import { PekingDuckSlices } from "./PekingDuckSlices";
import { PepperoniSlices } from "./PepperoniSlices";
import { ArugulaLeaves, AvocadoSlices } from "./californiaGreens";
import { PorkSlices } from "./PorkSlices";
import { PorciniSlices } from "./PorciniSlices";
import { ProsciuttoFolds } from "./ProsciuttoFolds";
import { RosemaryScatter } from "./RosemaryScatter";
import { SausagePlaced } from "./SausagePlaced";
import { ShisoPlaced } from "./ShisoLeaf";
import { ShrimpPlaced } from "./ShrimpPlaced";
import { ShuckedClams } from "./ShuckedClams";
import { usesShuckedClams } from "./shuckedClamData";
import { SpinachPlaced } from "./SpinachLeaves";
import { SquidRings } from "./SquidRings";
import { SpicySalamiSlices } from "./SpicySalamiSlices";
import { TunaFlakes } from "./TunaFlakes";
import { ZucchiniCoins } from "./ZucchiniCoins";
import { SPRINKLE_BOX_PX } from "./sprinkleLayout";

/**
 * Topping Visuals 2.0 (Issue #824): the on-pizza drawings, looked up by ingredient id. This is a separate registry on purpose (Owner D1): it
 * leaves `Ingredient`, `ingredients.ts` and the selection glyphs (`IngredientGlyph`) untouched, so the tray chip, drag preview, inventory, Dex
 * thumbnail keep their current look. PizzaStage and the cooking reference views use `surface="placed"`.
 *
 * A registry entry is independent of the catalogue visual keys used by cooking-method eligibility.
 * PR-P0-Egg (audit §3) adds egg: one sunny-side-up egg instead of the shell-on 🥚 emoji.
 * Funghi (PR #1000) adds mushroom: sliced champignons instead of the red polka-dot 🍄 emoji.
 * Breakfast-pizza (Cycle 4) adds bacon: cut tanzaku bacon strips instead of the thin 🥓 emoji; Meat Lovers (Cycle 17) adds dough-relative scaling (27%) and bakeHeat crisp caramelization / rendered-fat sheen.
 * Pepperoni (Cycle 7) adds pepperoni: overlapping cupped pepperoni slices instead of the 🔴 emoji.
 * Marinara (Cycle 8) adds garlic (thin toasted slices instead of 🧄) and oregano (scattered dried flakes instead of the compact mound).
 * Hawaiian (Cycle 12) adds ham: overlapping thin rosy-pink ham slices with caramelized bake edges instead of the 🍖 emoji.
 * Bambino (Cycle 11) adds corn: scattered golden sweetcorn kernels with roasted tip spots instead of the 🌽 emoji.
 * Napoletana (Cycle 13) adds anchovy: slender cured anchovy fillets with silver skin and oil sheen instead of the 🐟 emoji.
 * Tonno e Cipolla (Cycle 14) adds tuna: organic clusters of flaked oil-packed tuna chunks with toasted fiber tips instead of the 🐠 emoji.
 * Genovese (Cycle 15) adds cherry-tomato: stemless halved cherry tomatoes with twin seed locules and roasted skin wrinkles instead of the 🍅 emoji.
 * Brazilian Calabresa (Cycle 20) refreshes sausage: dedicated diagonal-cut smoked sausage medallions (27% dough ratio, 180° rotation dispersion, 4-stage bakeHeat caramelization & rendered-fat sheen, removing the selection icon's detached floor-shadow oval).
 * Grandma Pizza (Cycle 21) refreshes garlic: 4 slim papery-translucent shaved garlic slices (open germ-vein lines, selective amber toasted tips replacing heavy bean-like outlines) with 180° deterministic rotation dispersion (`--garlic-rotation` / `garlicPlacementRotation`) synced between PizzaStage and reference views.
 * Pizza Bianca (Cycle 22) adds rosemary: flat-lying leafy sprig tips + 11 scattered pine-like needles (34% dough ratio, 180° deterministic rotation dispersion, 4-stage bakeHeat olive-oil sheen & crisped tips while preserving green herb identity, replacing the upright V-shaped selection icon + floating floor shadow on the pizza surface).
 * Quattro Formaggi (Cycle 23) adds gorgonzola (3 crumbled blue-veined chunks melting into a diffused slate-teal marbled cream pool, 22% raw -> ~25.5% baked) and fontina (2 supple golden-butter cut slices with pin-eyes melting into a scalloped butter-gold pool with toasted caramel blisters, 24% raw -> ~27.8% baked), both with 180° rotation dispersion and 4-stage bakeHeat progression.
 * Apple Cinnamon Dessert (Cycle 53) adds apple: two thin crescent slices lying over each other (`AppleSlices`: red skin band on the outer arc, pale cream flesh, fine fibres and a core notch, no seed; 30% dough ratio), with 180° rotation dispersion (`--apple-rotation`), the reference views sized like the pizza, and 4-stage bakeHeat (raw cream -> translucent gold -> caramel with browned spots -> blackened skin; the slices shrink a little), instead of the small red wedge (`apple-dessert`) that read as a shield. Keeps `data-ingredient-visual="apple-dessert"`; `ingredients.ts` and the selection icon are untouched. Cinnamon is not changed (PR-T6).
 * Pesto Caprese (Cycle 24) adds fresh-tomato: two generous overlapping thick-cut vine/heirloom tomato slices (a broad organic 4-chamber round slice overlapping a plump 3-chamber half-moon slice, 29% dough ratio, 180° deterministic rotation dispersion, 4-stage bakeHeat juicy glaze, skin wrinkles, and delicate caramelized rim accents), replacing the small fixed-pixel yellow-chambered selection icon on the pizza surface.
 * Spinach Artichoke (Cycle 25) adds cream-cheese (three soft ivory dollops with swirled peaks instead of the foil-wrapped block, 24% dough ratio), spinach (a clump of six wilted deep-green leaves instead of the bright stemmed bunch, 27%) and artichoke (two quartered hearts on their cut side instead of the upright bud, 25%), all with 180° rotation dispersion and 4-stage bakeHeat progression.
 * Full English Pizza (Cycle 26) adds baked-beans: one glossy spoonful of twelve pale-orange beans in tomato sauce (30% dough ratio, 180° rotation dispersion, 4-stage bakeHeat reduction & toasted skins) instead of the dark kidney-bean 🫘 emoji.
 * Pesto Gamberi (Cycle 28) adds shrimp: two peeled tail-on shrimp curled into a loose C (coral back, pearly belly, segment seams, red fan tail; 30% dough ratio, 180° rotation dispersion, 4-stage bakeHeat from translucent grey-pink to opaque coral) instead of the small `shrimp-curl` selection icon at the default glyph size; keeps `data-ingredient-visual="shrimp-curl"` for stage lookups.
 * New Haven apizza (Cycle 32) adds recipe-specific preparations, chosen by `recipeId` like the Portuguesa's boiled egg: freshly shucked clam meat out of the shell (`ShuckedClams`: three plump meats with a wavy lip, pink-orange foot and cream adductor knobs plus two chopped bits; the clam's 28% box, keeps `data-ingredient-visual="clam-valve"`) and minced garlic (`MincedGarlic`: a pinch of 22 small bits, about 3-6 mm; the garlic's 23% box), both with 4-stage bakeHeat. Every other recipe keeps the half-shell clams and the garlic slices.
 * Vongole (Cycle 30) adds clam (two opened asari in the half shell: patterned brown rim, glossy white inside stained violet at the edge, ivory mantle with a frilled edge and a tan-orange foot; 28% dough ratio, 180° rotation dispersion, 4-stage bakeHeat from translucent grey-beige to opaque ivory/orange, shrinking in the shell) instead of the closed `clam-valve` selection icon at the default glyph size, keeping `data-ingredient-visual="clam-valve"`; and parsley (a loose pinch of chopped flat-leaf parsley: toothed torn leaf pieces with pale midribs, chopped bits, specks and short stems; 34% like the other herb scatters, 180° rotation dispersion, 4-stage bakeHeat that deepens the green, adds sheen and crisps a few edges while staying green) instead of the ☘️ emoji.
 * Chilean Napolitana (Cycle 31) refreshes oregano: a pinch of crumbled dried oregano at near-real flake size (crumbs and curled leaf pieces 4-6 mm, flecks, specks and stalk bits on a 30 cm pizza; denser in the middle, feathered at the edge; 34% box unchanged) with 180° rotation dispersion (`--oregano-rotation`) and 4-stage bakeHeat (raw -> warmed with an oil glint -> toasted with browned crumb edges -> charred), replacing Cycle 8's fixed 28-flake drawing that had no bake or per-piece rotation; keeps `data-ingredient-visual="oregano-scatter"`.
 * Pesto Vegetariana (Cycle 33) adds zucchini (a loose shingle of three thin coins: dark-green skin ring, pale cream-green flesh, a faint seed ring; about 4 cm each, 30% dough ratio, 180° rotation dispersion, 4-stage bakeHeat from glassy flesh to a browned rim and golden spots) instead of the whole-cucumber 🥒 emoji at the default glyph size; and bell-pepper (a loose pile of four curved red strips, glossy skin outside and a pale cut-flesh edge inside, each about 4.5 x 1.4 cm; 30% dough ratio, 180° rotation dispersion, 4-stage bakeHeat blistering and charring the tips) instead of the small stemmed quarter of the selection icon, keeping `data-ingredient-visual="bell-pepper-quarter"`. Eggplant (PR-P0) and mozzarella are verified, not changed.
 * Ratatouille (Cycle 34) refreshes eggplant: two overlapping round slices of a globe eggplant at real proportions (`EggplantRounds`: a thin glossy deep-purple skin of about 1-2 mm with a faint green-white layer under it, pale cream spongy flesh with faint lines and a loose zone of small tan seeds; the front slice about 6 cm, 20% of the dough as before, the back one about 5.4 cm; the pair 30%), with 180° rotation dispersion (`--eggplant-rotation`), the reference views sized like the pizza (30%, they had drawn it at the default glyph size), and 4-stage bakeHeat (raw matte -> glossy golden flesh -> browned rim and caramel spots with a dulled, wrinkled skin -> charred edges; the slices shrink a little), replacing the PR-P0 icon drawing (`EggplantGlyph`: a skin ring a fifth of the radius with a heavy outline, the same stamp everywhere, only the generic roast filter in the oven). Keeps `data-ingredient-visual="eggplant-slices"`; `EggplantGlyph` and its palette are left as they were, and eggplant still has no `pieceVisual`.
 * Prosciutto Funghi (Cycle 35) adds prosciutto-crudo: one paper-thin slice of dry-cured ham draped in three soft folds along an S-shaped spine (`ProsciuttoFolds`: a deep rose lean, lighter and translucent at the thin edges, a creamy fat ribbon along the outside of each fold, faint marbling, muscle seams, soft pleats and shadowed creases; about 8.5 x 5 cm on a 30 cm pizza, 32% dough ratio), with 180° rotation dispersion (`--prosciutto-rotation`), the reference views sized like the pizza, and 4-stage bakeHeat (raw -> glossy translucent fat -> brick-red lean with crisped, browned, curled edges and golden fat -> charred tips; the slice shrinks a little), instead of the pink-swirl fish-cake emoji (🍥) it showed on the pizza. `ingredients.ts` is untouched (no `pieceVisual`), so the tray chip, Shop and Dex keep the emoji. Mushroom (PR #1000) and mozzarella are verified, not changed.
 * Veggie Supreme (Cycle 36) adds green-pepper: three thin crosswise ring slices of a Japanese green pepper lying loosely over each other (`GreenPepperRings`: a lobed outline with three or four soft bulges, a wall about 3.5 mm thick with a thin glossy dark-green skin outside and a paler green cut face, a hollow middle where the sauce and cheese show through, small whitish pith ridges where the lobes meet; each ring about 4.2-4.6 cm across on a 30 cm pizza, 30% dough ratio), with 180° rotation dispersion (`--green-pepper-rotation`), the reference views sized like the pizza, and 4-stage bakeHeat (raw -> glossy -> duller olive green with browned blister spots -> dark scorch marks; the rings shrink a little), instead of the thick-walled selection rings (`GreenPepperStrips`) at the default glyph size. Keeps `data-ingredient-visual="green-pepper-strips"`; `ingredients.ts` and the selection icon are untouched. Black olive (Cycle 16), fresh tomato (Cycle 24), mushroom (PR #1000), onion (Cycle 9) and mozzarella are verified, not changed.
 * Flammkuchen (Cycle 37) adds a recipe-specific preparation, chosen by `recipeId` like the New Haven clams: the tarte flambée's smoked bacon lardons (`BaconLardons`: seven short batons per piece, about 2-2.6 cm long and 6-7.5 mm thick on a 30 cm pizza, each showing a rosy lean band and a creamy fat band along its length over a darker cut side; the bacon's 27% box and 180° rotation, keeps `data-ingredient-visual="bacon-strips"`) with 4-stage bakeHeat (raw pink and white -> glossy -> mahogany lean, translucent golden fat, browned crisp edges and a little rendered fat on the sauce -> dark). Every other recipe keeps the bacon strips.
 * Sichuan Eggplant (Cycle 38) adds green-onion: a loose pinch of thinly sliced green onion (`GreenOnionRings`: eighteen small hollow slices about 6-9 mm across on a 30 cm pizza, a wall about 1 mm thick with a darker skin line outside and a pale membrane inside around an open middle; mostly round or a little oval rings, some paler slices from the lower stalk showing a second leaf inside, some opened into a C, a few pressed flat; 32% dough ratio), with 180° rotation dispersion (`--green-onion-rotation`), the reference views sized like the pizza, and 4-stage bakeHeat (raw -> glossy -> wilted deeper green with a few browned edges -> scorched edges; the slices shrink a little), instead of the selection icon's three big thick-walled rings (`GreenOnionSlices`). Keeps `data-ingredient-visual="green-onion-slices"`; `ingredients.ts` and the selection icon are untouched. Eggplant (Cycle 34), garlic (Cycle 21) and mozzarella are verified, not changed.
 * Cuban Pizza (Cycle 40) adds pork: a handful of three slices of roast pork lying loosely over each other (`PorkSlices`: each a rounded oblong about 4 x 2.7 cm and about 5 mm thick on a 30 cm pizza, a pale pinkish-tan face with faint lengthwise grain, a creamy-white fat layer and a thin brown roasted crust along the outside of the roast, a darker band where the thickness shows; 30% dough ratio), with 180° rotation dispersion (`--pork-rotation`), the reference views sized like the pizza, and 4-stage bakeHeat (raw -> glossy translucent fat -> golden-brown meat with browned cut edges and caramel spots -> blackened edges; the slices shrink a little), instead of the whole-pig emoji (🐖) it showed on the pizza. `ingredients.ts` is untouched (no `pieceVisual`), so the tray chip, Shop and Dex keep the emoji. The recipe's other pork recipe (Porchetta) gets the same drawing (it is per ingredient). Ham (Cycle 12), pickles (the `pickle-slices` icon) and swiss cheese are verified, not changed.
 * Shirasu Pizza (Cycle 42) adds lemon: two thin slices lying loosely over each other (`LemonSlices`: a whole wheel about 4.8 cm across with a thin yellow rind, a white pith ring and nine juicy segments divided by pale membranes around a small core, and a half wheel about 4.2 cm across with five segments and a flat cut edge overlapping it; 30% dough ratio), with 180° rotation dispersion (`--lemon-rotation`), the reference views sized like the pizza, and 4-stage bakeHeat (raw -> glossy -> deeper gold with a browned rind and caramel spots on the segments -> blackened rim; the slices shrink a little), instead of the whole-lemon emoji (🍋) it showed on the pizza. `ingredients.ts` is untouched (no `pieceVisual`), so the tray chip, Shop and Dex keep the emoji. The other lemon recipes (Pesto Salmone, Pizza Cavolo e Carote and the post-bake late recipes) get the same drawing (it is per ingredient). Whitebait (`whitebait-school`), shiso (`shiso-leaf`) and mozzarella are verified, not changed.
 * Puttanesca (Cycle 29) adds capers: a natural hand-scattered pinch of seven pickled caper buds (`CaperBuds`: three organic silhouettes `teardrop` / `plump` / `splitTip` in muted olive-khaki green with overlapping folded sepal creases, pale cream rutin/brine speckles, soft dome highlights and close contact shadows; 24% dough ratio, individual buds ~10.5-12.5 mm on a 30 cm pizza), with 180° deterministic rotation dispersion (`--capers-rotation` / `capersPlacementRotation`), the reference views sized like the pizza, and 4-stage bakeHeat (`raw` -> `warming` -> `roasted` -> `charred`: oil sheen, deeper brownish-olive roast, crisped tip accents, slight heat shrinkage), instead of the small fixed-pixel selection icon (`CaperCluster`) scaled down by `sizeClass: xs`. Keeps `data-ingredient-visual="caper-cluster"`; `ingredients.ts` and the selection icon are untouched. Anchovy (Cycle 13), black olive (Cycle 16) and garlic (Cycle 8 / 21) are verified, not changed.
 * Curry Pizza (Cycle 39) adds chicken: a loose handful of three boneless, bite-sized cut pieces of cooked chicken (`ChickenChunks`: blocky chunks with softened corners and a slightly uneven outline, a paler cut top with faint muscle-grain lines, a darker side where each piece stands off the pizza and a small wet highlight; each about 2.4-3.2 cm across on a 30 cm pizza, 30% dough ratio), with 180° rotation dispersion (`--chicken-rotation`), the reference views sized like the pizza, and 4-stage bakeHeat (raw pink-beige -> cream-white -> golden-brown with browned edges and roast patches (the JUST bake) -> dark charred crust; the chunks shrink a little), instead of the bone-in drumstick emoji (🍗) it showed on the pizza. `ingredients.ts` is untouched (no `pieceVisual`), so the tray chip, Shop and Dex keep the emoji. Onion (Cycle 9) and mozzarella are verified, not changed.
 * Frutti di Mare (Cycle 46) adds squid: two overlapping plump crosswise calamari rings (`SquidRings`: creamy-white flesh with a thick tubular wall, open hollow centers showing the tomato sauce or cheese through, delicate reddish-purple thin-skin accents along the outer rim; about 4.2 cm and 3.9 cm across on a 30 cm pizza, 28% dough ratio), with 180° rotation dispersion (`--squid-rotation`), the reference views sized like the pizza, and 4-stage bakeHeat (raw pearly translucent -> warming opaque milky white -> roasted warm ivory with light fox-brown toasted rims and roasted spots -> charred tan with dark browned edges; the rings tighten and shrink slightly), instead of the pink octopus emoji (🐙) it showed on the pizza. `ingredients.ts` is untouched (no `pieceVisual`), so the tray chip, Shop and Dex keep the emoji. Clam (Cycle 30), shrimp (Cycle 28) and tomato sauce are verified, not changed; mussel is left untouched for Cycle 45 (#1195).
 * Peking Duck Pizza (Cycle 47) adds cucumber (two overlapping thin crisp slices: deep emerald skin with pale flecks, watery pale-mint flesh, translucent three-lobed seed gel core with placental dividers and six tiny pale ivory seeds; 28% dough ratio, 180° rotation dispersion, 4-stage bakeHeat keeping fresh cool-green tones under the oven filter) instead of the kiwi emoji (🥝), and peking-duck (a fanned shingle of three carved roasted duck slices: glossy lacquered mahogany-amber crispy skin with highlight, creamy-golden rendered fat ribbon, warm rosy-tan roasted duck meat with muscle grain; 30% dough ratio, 180° rotation dispersion, 4-stage bakeHeat) instead of the live-duck emoji (🦆). `ingredients.ts` is untouched (no `pieceVisual`), so the tray chip, Shop and Dex keep their selection art. Green onion (Cycle 38), sweet-bean-sauce and mozzarella are verified, not changed.
 * Thai Chicken Pizza (Cycle 48) adds cilantro: a loose hand-scattered pinch of seven flat-lying fresh torn cilantro leaflets (three-lobed scalloped fan leaves with radiating palmate veins) around a short tender pale-green sprig tip (`CilantroSprigs`: hugging contact shadows without a floor oval, 30% dough ratio, 180° rotation dispersion, 4-stage bakeHeat gently wilting while preserving fresh herb green) instead of the tiny upright `cilantro-leaf` selection icon at `xs` size. Keeps `data-ingredient-visual="cilantro-leaf"`; `ingredients.ts` and the selection icon are untouched. Chicken (Cycle 39), peanut-sauce and mozzarella are verified, not changed.
 * Diavola Pizza (Cycle 49) adds spicy-salami: a shingled pair of two thin, slightly oval Italian *salame piccante* slices (`SpicySalamiSlices`: deeper spiced crimson-ruby meat, coarse irregular pearly-cream lard cubes, crushed Calabrian red chili flakes with pale-gold chili seeds, dark cracked peppercorns, ruffled natural casing rim with hugging contact shadows, 30% dough ratio, 180° rotation dispersion, 4-stage bakeHeat edge curling, crisp dark crests and glistening chili oil) instead of the cherry emoji (🍒). `ingredients.ts` is untouched (no `pieceVisual`), so the tray chip, Shop and Dex keep their selection art. Tomato sauce and mozzarella are verified, not changed.
 * Goulash Pizza (Cycle 50; #50 porcini-pizza has every ingredient already covered by Cycles 21/30/44) adds beef (three bite-sized knife-cut beef chunks `BeefChunks`: faceted block silhouettes, natural thickness band, fat-cap rim, short muscle-fiber grain, delicate marbling, browned crust rims, hugging contact shadows without a floor oval, 30% dough ratio, 180° rotation dispersion, 4-stage bakeHeat from raw crimson-red through roasted mahogany to charred edges, keeping `data-ingredient-visual="beef-slices"`) and paprika-powder (subtle dispersed dusting wisps and a feathered pinch of 84 fine Hungarian paprika spice grains `PaprikaPowderScatter`: no triangular mound or floor oval, 34% dough ratio matching the herb scatters, 180° rotation dispersion, 4-stage bakeHeat, keeping `data-ingredient-visual="paprika-powder-pile"`). `ingredients.ts` and the selection icons (`beef-slices`, `paprika-powder-pile`) are untouched. Onion (Cycle 9) and sour-cream sauce are verified, not changed.
 * California Style Pizza (Cycle 55) adds goat-cheese: a loose hand-crumbled pile of six chalk-white chevre lumps and seven fine crumbs (`GoatCheeseCrumbles`: matte, granular, tiny pores, soft thickness shade, no outline ring and no melt pool; about 7 cm on a 30 cm pizza, 24% dough ratio), with 180° rotation dispersion (`--goat-cheese-rotation`), the reference views sized like the pizza, and 4-stage bakeHeat (raw chalk white -> warming ivory -> roasted cream with golden spots on the thick lumps -> charred tan with dark gold spots; the pile stays crumbled, never a pool) instead of the generic 20x20 px single-colour disc `.pizza-cheese--goat-cheese` it showed on the pizza. `ingredients.ts` is untouched, so the tray chip, Shop and Dex keep their selection art. Arugula and avocado (California greens), fresh-tomato (Cycle 24) are verified, not changed.
 * Cuban Pizza (Cycle 56) adds swiss-cheese: a pair of thin, softly rounded straw-yellow slices (one askew underneath) with the characteristic round Emmental eyes (`SwissCheeseSlices`: hugging contact shadows without a floor oval, thin edge layer, no outline ring and no melt pool; about 7.8 cm on a 30 cm pizza, 26% dough ratio), with 180° rotation dispersion (`--swiss-cheese-rotation`), the reference views sized like the pizza, and 4-stage bakeHeat (raw straw yellow -> warming deeper butter yellow -> roasted with golden-brown blisters -> charred amber with dark blisters; the slices stay slices, never a pool) instead of the generic single-colour disc `.pizza-cheese--swiss-cheese` it showed on the pizza. `ingredients.ts` is untouched, so the tray chip, Shop and Dex keep their selection art. Pork (Cycle 40), ham (Cycle 12) and pickles are verified, not changed.
 * New Zealand Lamb Pizza (Cycle 58) adds lamb (a loose handful of three roast-lamb medallions `LambSlices`: rosy brick-red lean, creamy fat cap round the edge, herb-crust flecks, hugging contact shadows without a floor oval, 30% dough ratio, 180° rotation dispersion, 4-stage bakeHeat red -> rose-brown -> roasted brown with glossy translucent fat) and sweet-potato (a loose tumble of four roasted chunks `SweetPotatoChunks`: golden-orange flesh, purple-red skin along one side, fibrous veins, 4-stage bakeHeat to amber, caramel spots and blackened edges, 30% dough ratio, 180° rotation dispersion) instead of the whole-sheep (🐑) and whole-tuber (🍠) emoji. `ingredients.ts` is untouched, so the tray chip, Shop and Dex keep their selection art. Mozzarella and rosemary are verified, not changed.
 */
const PLACED_VISUALS: ReadonlyMap<string, ComponentType> = new Map<string, ComponentType>([
  ["parmigiano", ParmigianoSprinkle],
  ["eggplant", EggplantRounds],
  ["egg", EggSunnySideUp],
  ["mushroom", MushroomSlices],
  ["bacon", BaconStrips],
  ["basil", BasilLeafPair],
  ["pepperoni", PepperoniSlices],
  ["garlic", GarlicSlices],
  ["oregano", OreganoScatter],
  ["onion", OnionSlices],
  ["sausage", SausagePlaced],
  ["ham", HamSlices],
  ["corn", CornKernels],
  ["anchovy", AnchovyFillets],
  ["cherry-tomato", CherryTomatoHalves],
  ["tuna", TunaFlakes],
  ["black-olive", BlackOliveRings],
  ["rosemary", RosemaryScatter],
  ["gorgonzola", GorgonzolaChunks],
  ["fontina", FontinaMelts],
  ["fresh-tomato", FreshTomatoSlices],
  ["cream-cheese", CreamCheeseDollops],
  ["spinach", SpinachPlaced],
  ["artichoke", ArtichokeQuarters],
  ["baked-beans", BakedBeans],
  ["shrimp", ShrimpPlaced],
  ["clam", ClamPlaced],
  ["mussel", MusselPlaced],
  ["parsley", ParsleyScatter],
  ["zucchini", ZucchiniCoins],
  ["bell-pepper", BellPepperStrips],
  ["avocado", AvocadoSlices],
  ["arugula", ArugulaLeaves],
  ["prosciutto-crudo", ProsciuttoFolds],
  ["green-pepper", GreenPepperRings],
  ["capers", CaperBuds],
  ["green-onion", GreenOnionRings],
  ["pork", PorkSlices],
  ["lemon", LemonSlices],
  ["chicken", ChickenChunks],
  ["squid", SquidRings],
  ["porcini", PorciniSlices],
  ["cucumber", CucumberSlices],
  ["peking-duck", PekingDuckSlices],
  ["cilantro", CilantroSprigs],
  ["spicy-salami", SpicySalamiSlices],
  ["beef", BeefChunks],
  ["paprika-powder", PaprikaPowderScatter],
  ["walnut", WalnutPieces],
  ["burrata", BurrataTorn],
  ["shiso", ShisoPlaced],
  ["apple", AppleSlices],
  ["goat-cheese", GoatCheeseCrumbles],
  ["swiss-cheese", SwissCheeseSlices],
  ["lamb", LambSlices],
  ["sweet-potato", SweetPotatoChunks],
]);

/** The placed drawing for an ingredient id as an element, or `null` when none is registered (the caller then draws its usual representation). */
export function renderPlacedVisual(ingredientId: string, bakeHeat?: number, recipeId?: string): ReactElement | null {
  if (ingredientId === "egg" && usesBoiledEggSlices(recipeId)) return createElement(BoiledEggSlices);
  if (ingredientId === "egg") return createElement<{ bakeHeat?: number }>(EggSunnySideUp, { bakeHeat });
  if (ingredientId === "bacon" && usesBaconLardons(recipeId)) return createElement<{ bakeHeat?: number }>(BaconLardons, { bakeHeat });
  if (ingredientId === "bacon") return createElement<{ bakeHeat?: number }>(BaconStrips, { bakeHeat });
  if (ingredientId === "pepperoni") return createElement<{ bakeHeat?: number }>(PepperoniSlices, { bakeHeat });
  if (ingredientId === "garlic" && usesMincedGarlic(recipeId)) return createElement<{ bakeHeat?: number }>(MincedGarlic, { bakeHeat });
  if (ingredientId === "garlic") return createElement<{ bakeHeat?: number }>(GarlicSlices, { bakeHeat });
  if (ingredientId === "onion") return createElement<{ bakeHeat?: number }>(OnionSlices, { bakeHeat });
  if (ingredientId === "sausage") return createElement<{ bakeHeat?: number }>(SausagePlaced, { bakeHeat });
  if (ingredientId === "ham") return createElement<{ bakeHeat?: number }>(HamSlices, { bakeHeat });
  if (ingredientId === "corn") return createElement<{ bakeHeat?: number }>(CornKernels, { bakeHeat });
  if (ingredientId === "anchovy") return createElement<{ bakeHeat?: number }>(AnchovyFillets, { bakeHeat });
  if (ingredientId === "cherry-tomato") return createElement<{ bakeHeat?: number }>(CherryTomatoHalves, { bakeHeat });
  if (ingredientId === "tuna") return createElement<{ bakeHeat?: number }>(TunaFlakes, { bakeHeat });
  if (ingredientId === "rosemary") return createElement<{ bakeHeat?: number }>(RosemaryScatter, { bakeHeat });
  if (ingredientId === "gorgonzola") return createElement<{ bakeHeat?: number }>(GorgonzolaChunks, { bakeHeat });
  if (ingredientId === "fontina") return createElement<{ bakeHeat?: number }>(FontinaMelts, { bakeHeat });
  if (ingredientId === "fresh-tomato") return createElement<{ bakeHeat?: number }>(FreshTomatoSlices, { bakeHeat });
  if (ingredientId === "cream-cheese") return createElement<{ bakeHeat?: number }>(CreamCheeseDollops, { bakeHeat });
  if (ingredientId === "spinach") return createElement<{ bakeHeat?: number }>(SpinachPlaced, { bakeHeat });
  if (ingredientId === "artichoke") return createElement<{ bakeHeat?: number }>(ArtichokeQuarters, { bakeHeat });
  if (ingredientId === "baked-beans") return createElement<{ bakeHeat?: number }>(BakedBeans, { bakeHeat });
  if (ingredientId === "shrimp") return createElement<{ bakeHeat?: number }>(ShrimpPlaced, { bakeHeat });
  if (ingredientId === "clam" && usesShuckedClams(recipeId)) return createElement<{ bakeHeat?: number }>(ShuckedClams, { bakeHeat });
  if (ingredientId === "clam") return createElement<{ bakeHeat?: number }>(ClamPlaced, { bakeHeat });
  if (ingredientId === "mussel") return createElement<{ bakeHeat?: number }>(MusselPlaced, { bakeHeat });
  if (ingredientId === "parsley") return createElement<{ bakeHeat?: number }>(ParsleyScatter, { bakeHeat });
  if (ingredientId === "zucchini") return createElement<{ bakeHeat?: number }>(ZucchiniCoins, { bakeHeat });
  if (ingredientId === "bell-pepper") return createElement<{ bakeHeat?: number }>(BellPepperStrips, { bakeHeat });
  if (ingredientId === "oregano") return createElement<{ bakeHeat?: number }>(OreganoScatter, { bakeHeat });
  if (ingredientId === "eggplant") return createElement<{ bakeHeat?: number }>(EggplantRounds, { bakeHeat });
  if (ingredientId === "avocado") return createElement(AvocadoSlices, { bakeHeat });
  if (ingredientId === "arugula") return createElement(ArugulaLeaves, { bakeHeat });
  if (ingredientId === "prosciutto-crudo") return createElement<{ bakeHeat?: number }>(ProsciuttoFolds, { bakeHeat });
  if (ingredientId === "chicken") return createElement<{ bakeHeat?: number }>(ChickenChunks, { bakeHeat });
  if (ingredientId === "green-pepper") return createElement<{ bakeHeat?: number }>(GreenPepperRings, { bakeHeat });
  if (ingredientId === "capers") return createElement<{ bakeHeat?: number }>(CaperBuds, { bakeHeat });
  if (ingredientId === "green-onion") return createElement<{ bakeHeat?: number }>(GreenOnionRings, { bakeHeat });
  if (ingredientId === "pork") return createElement<{ bakeHeat?: number }>(PorkSlices, { bakeHeat });
  if (ingredientId === "lemon") return createElement<{ bakeHeat?: number }>(LemonSlices, { bakeHeat });
  if (ingredientId === "squid") return createElement<{ bakeHeat?: number }>(SquidRings, { bakeHeat });
  if (ingredientId === "porcini") return createElement<{ bakeHeat?: number }>(PorciniSlices, { bakeHeat });
  if (ingredientId === "cucumber") return createElement<{ bakeHeat?: number }>(CucumberSlices, { bakeHeat });
  if (ingredientId === "peking-duck") return createElement<{ bakeHeat?: number }>(PekingDuckSlices, { bakeHeat });
  if (ingredientId === "cilantro") return createElement<{ bakeHeat?: number }>(CilantroSprigs, { bakeHeat });
  if (ingredientId === "spicy-salami") return createElement<{ bakeHeat?: number }>(SpicySalamiSlices, { bakeHeat });
  if (ingredientId === "beef") return createElement<{ bakeHeat?: number }>(BeefChunks, { bakeHeat });
  if (ingredientId === "paprika-powder") return createElement<{ bakeHeat?: number }>(PaprikaPowderScatter, { bakeHeat });
  if (ingredientId === "walnut") return createElement<{ bakeHeat?: number }>(WalnutPieces, { bakeHeat });
  if (ingredientId === "burrata") return createElement<{ bakeHeat?: number }>(BurrataTorn, { bakeHeat });
  if (ingredientId === "shiso") return createElement<{ bakeHeat?: number }>(ShisoPlaced, { bakeHeat });
  if (ingredientId === "apple") return createElement<{ bakeHeat?: number }>(AppleSlices, { bakeHeat });
  if (ingredientId === "goat-cheese") return createElement<{ bakeHeat?: number }>(GoatCheeseCrumbles, { bakeHeat });
  if (ingredientId === "swiss-cheese") return createElement<{ bakeHeat?: number }>(SwissCheeseSlices, { bakeHeat });
  if (ingredientId === "lamb") return createElement<{ bakeHeat?: number }>(LambSlices, { bakeHeat });
  if (ingredientId === "sweet-potato") return createElement<{ bakeHeat?: number }>(SweetPotatoChunks, { bakeHeat });
  const Visual = PLACED_VISUALS.get(ingredientId);
  return Visual ? createElement(Visual) : null;
}

export function placedVisualIds(): readonly string[] {
  return [...PLACED_VISUALS.keys()];
}

/**
 * The size of the placed box in CSS px for a registered drawing that needs more room than the default 28px glyph box (a wide sprinkle). `undefined` = keep the default.
 * IngredientPieceVisual sets it as `--cheese-glyph-size` on the piece's wrapper, only on the placed surface.
 */
const PLACED_BOX_PX: ReadonlyMap<string, number> = new Map<string, number>([["parmigiano", SPRINKLE_BOX_PX]]);

export function placedBoxPx(ingredientId: string): number | undefined {
  return PLACED_BOX_PX.get(ingredientId);
}

