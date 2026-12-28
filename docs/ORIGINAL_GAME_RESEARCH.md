# Original game research

Research date: 28 December 2026. Evidence IDs (E-nn) are in [MECHANICS_EVIDENCE_MATRIX.md](MECHANICS_EVIDENCE_MATRIX.md); unknowns (U-nn) are in [UNKNOWN_MECHANICS.md](UNKNOWN_MECHANICS.md).

## Which game this is

Two unrelated games have nearly the same name.

| | PimpWars | PimpWar |
|---|---|---|
| Platform | BBS door game | Web browser, pimpwar.com |
| Released | 1990, Paul J. Martino | 2000; run by "Happy Empire" (Ron Jamison and "Zavon", Florida) |
| Aim | Save up to buy a restaurant | Highest net worth when a monthly round ends |

The brief describes an early-2000s browser multiplayer game, so **the target is PimpWar (pimpwar.com)**. The site carried a notice saying it was not Martino's game. It went offline around 2020.

**Target version: "PW5", June-July 2001.** Both surviving player guides document it, and most of the forum evidence is from the weeks either side of its 1 June 2001 reset.

## Sources

Reliability: **A** = the game itself or quoted game output; **B** = written by a player at the time; **C** = later recollection or undated.

| ID | Source | Grade | How it was read |
|---|---|---|---|
| S1 | [Straight Dope: "I am a pimp warrior"](https://boards.straightdope.com/t/65316), May 2001, 314 posts | B, with A excerpts | In full |
| S2 | [Straight Dope: "Pimpwar, 6-1-01, a new start"](https://boards.straightdope.com/t/67176), June 2001, 93 posts | B, with A excerpts | In full |
| S3 | [Straight Dope: "To the Pimpwar People"](https://boards.straightdope.com/t/67554), June 2001, 26 posts | B | In full |
| S4 | [Linux.com: "Geekz 4Life"](https://www.linux.com/news/geekz-4life-controversial-online-game-pimpwar/), 25 April 2001 | B | In full |
| S5 | [GameFAQs strategy guide, _Pepperouchou_](https://gamefaqs.gamespot.com/webonly/916664-pimp-war/faqs/12775), 11 July 2001 | B | **Search excerpts only** |
| S6 | [GameFAQs FAQ, ssmith1 v1.2](https://gamefaqs.gamespot.com/webonly/916664-pimp-war/faqs/12603), 2 August 2001 | B | **Search excerpts only** |
| S7 | Official manual, the "Pimps Bible" (pimpwar.com/support/bible/bible.html), undated | A | **Search excerpts only** |
| S8 | StealthGanker's guide (angelfire.com/pro/stealthganker/guide.html), undated | C | **Search excerpts only** |
| S9 | GameFAQs reader reviews (19377, 55809), 2001-2003 | B | Search excerpts only |
| S10 | [Shroomery thread](https://www.shroomery.org/forums/showflat.php/Number/27767464), 2022 | C | Search excerpts only |
| S11 | [Museum of Hoaxes thread](https://hoaxes.org/forum_old/forum_comments/2665.html), 2005-2008; one post quotes game output | C, with A excerpt | In full |
| S12 | [Turf Wars forum](https://turfwarsapp.com/forum/43/topic/303168779/), 2016 | C | In full |
| S13 | AnandTech threads, 2001-2002 | B | Search excerpts only |
| S14 | [Pimpageddon FAQ](https://www.pimpageddon.com/faq/crazyjap_faq.html), written for a 2005 clone | Clone: hints only | In full |

### Limits of this research

- S5-S8 matter most and were **not read in full**. GameFAQs refuses automated readers, the Wayback Machine is unreachable from the build environment, and Angelfire did not respond. Figures from them come from search-engine excerpts, which can drop table headings. Reading them is the most valuable next step; see [UNKNOWN_MECHANICS.md](UNKNOWN_MECHANICS.md).
- **Redlite** was a separate competitor discussed in S1 beside PimpWar. Its features (cartels, Caddies, heroin, Uzis, a player market, 30 attacks a day, "registered" players attackable 3 times while offline, a Philadelphia/Atlanta map) are **not** evidence for PimpWar.
- Clones (S14, PurePimps, pimp.fun) are never used as proof.

## 1. Feature inventory

**Existed:** accounts with one pimp per game, cities, scouting five districts, producing crack, payout, hoe and thug happiness, condoms, medicine, beer, crack, four weapon tiers, low-riders, four stores, six attack types, alliances with dues and hired thugs, travel, messages, attack logs, profiles, rankings, player search, news, an enemy list, monthly rounds, bonus turns for voting, random scouting events, an in-game manual.

**In your brief, but no evidence found.** These are not to be built as original features:

| Requested | What the evidence shows |
|---|---|
| Levels and experience | None. Progression is net worth and rank. |
| Health, death, healing, hospital | None for the player. Thugs die; hoes die of disease; medicine treats hoes. Losing everything means rebuilding. |
| Jail and crimes | None. Police appear only in random event text (S11). |
| Bank accounts | None. Players complain that cash lies exposed and advise spending it at once (S2 #52, S3 #14). |
| Businesses, properties, upgrades | None. |
| Equipping items, inventory limits | None. Guns are counted and fired by thugs automatically. |
| Offensive and defensive stats, reputation | None. |
| Player-to-player trade | None confirmed. A manual excerpt mentions a "black market trading post", probably in a later version (U-13). |

## 2. Gameplay loops

1. **Core:** turns arrive on a clock; scout for hoes, thugs and cash; buy supplies and guns; repeat. Players used roughly half their turns scouting, 40-50% cooking and the last 10% attacking (S2 #70).
2. **Happiness squeeze:** a low payout keeps more cash but makes hoes unhappy, so they leave or can be stolen. Condoms, crack and thugs make up the difference.
3. **Raiding:** wear down a rival's thugs with repeated invasions, then take cash and rides, then steal the unhappy hoes.
4. **Protection while away:** spend all cash, raise payout to 99%, rely on alliance thugs.
5. **Range games:** players sold crack to drop their own net worth and reach weaker targets (S2 #77, #91).
6. **Round:** about a month, then a full reset.

## 3. Economy model

| Money in | Money out |
|---|---|
| Hoes' earnings when scouting, less payout and alliance dues | Supplies |
| Selling crack, guns, low-riders | Guns, thugs, low-riders |
| Cash taken in home invasions | Payout, dues |
| Random events ($5,000 to $60,000) | Cash lost to raiders and failed attacks |

There is no bank, interest or tax. Weapons resell at 75%. On 16 May 2001 a bug gave players about $18,446,744,073,664,542,720 (S1 #103). That is just under 2^64, which looks like an unsigned balance going below zero. Our schema makes that impossible.

## 4. Progression model

No levels. A pimp *is* their net worth: cash plus fixed values for hoes, thugs, low-riders, crack, medicine and condoms (E-04). Rank is by city and nation.

## 5. Combat model

Two independent sources agree on the arithmetic, and it is deterministic. A battle report quoted in S2 #80:

| | Attacker's thugs | Defender's thugs |
|---|---|---|
| Bullets fired | 15,250 (plus 80 from alliance thugs) | 4,500 |
| Hits | 1,254 | 360 |
| Kills | 105 | 30 |

- Defender hit rate: 360 / 4,500 = **exactly 8%**. Hits per kill: 360 / 30 = **exactly 12**.
- The defender had 105 + 45 = 150 thugs. 150 x 30 bullets = 4,500, so **each thug fired one AK-47 for 30 bullets**.
- Attacker: 15,250 x 8% = 1,220. The other 34 hits fit the 80 alliance bullets at about 40%. 1,254 / 12 = 104.5, against 105 kills.
- A different player, a week earlier (S1 #219): one kill per 151 bullets for thugs, one per 31 for alliance thugs. The formula predicts 12 / 0.08 = **150** and 12 / 0.40 = **30**.

Still unknown: drive-by modifiers, the cash-theft formula, what decides a win, and thug happiness effects (U-06 to U-08).

## 6. Multiplayer interactions

Attacks within half to double your net worth and in the same city; alliances of up to 20 with percentage dues, a shared fund and hired offensive or defensive thugs; private and alliance messages; notes left on attacks; player profiles; city and national ranks.

## 7. Interface map

Reconstructed from the guides' contents lists and players' descriptions. No screenshot was available.

- **Login page:** cartoon of a purple-suited pimp (S4). Ours uses original branding and no such art.
- **Main menu:** user name with user ID, rank, net worth and stats in the centre; news on the left (S5).
- **Right menu:** Scout, Produce Crack, Attack Pimp, Find Pimp, Pimp Travel, Pimp's Bible, New Pimp's Guide (S5, S6).
- **Stores:** Corner Store, Tek9 Tommy's (guns and thugs), Charlie's Chop Shop (low-riders), Pip's Deals on Wheels (crack).
- **Console** (link at the bottom): messages in, out and alliance; attacks in and out (S1 #70, S6).
- **Ranks:** city, national, alliance. The national page shows a top ten (S5).

Colours, fonts and exact placement are unknown (U-14). Our purple, black and gold theme is a period-style design, not a copy.

## Name and content

The original's name was defended with a cease-and-desist in 2005. This project uses its own name, store names, text and styling. Store names above are recorded for research only.
