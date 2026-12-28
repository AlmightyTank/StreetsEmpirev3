# Mechanics evidence matrix

Status: **V** verified, **P** partially verified, **U** unknown. Source IDs are defined in [ORIGINAL_GAME_RESEARCH.md](ORIGINAL_GAME_RESEARCH.md). "Quote" gives the smallest detail that supports the claim.

Code tags in `src/rules/ruleset.ts`: `verified`, `partial`, `derived`, `reconstructed`. "Verified" means a period source states it. Where that source is S5-S8, it was read as a search excerpt.

## Economy and rounds (used by Milestone 1)

| ID | Mechanic | Status | Evidence |
|---|---|---|---|
| E-01 | 2 turns every 10 minutes, 200 maximum | V | S7: 2 per 10 min in most games. S9: 2 per 10 min, max 200. S13 agrees. S2 #78: "my 200 turns" |
| E-02 | Rounds of about a month, then a full reset; 10,000 places | V | S12, S10: about a month. S1 #153 and S2: resets on 20 May and 1 June 2001. S2 #35: "0/10,000 players" |
| E-03 | Start with $10,000 | P | S8 states $10,000 but is undated. S4 (April 2001) says "a few thousand" plus a small stable |
| E-04 | Net worth: low-rider $3,000, hoe $2,000, thug $750, medicine $5, crack $3, condom $0.10 | V | S6, crediting S5. Cash counting is implied by S2 #92 (stolen cash lowers net worth) |
| E-05 | Weapons do not count toward net worth | P | S10 only (2022 memory). Consistent with S2 #66, which targets rivals whose guns lag their net worth |
| E-06 | Corner store: condoms $1, medicine $20, beer $2; no resale | V | S5 |
| E-07 | Guns, July 2001. Resale: $188 / $398 / $1,875 / $4,125. Buy: $250 / $530 / $2,500 / $5,500 | P | See working below |
| E-08 | Thugs hired at $1,000, not resold | V | S5. An excerpt hints that the price rises as you hire more (U-04) |
| E-09 | Low-riders $5,000, resale $3,000 | P | S5 gives both figures. S3 #4: "sell them for $3000 each" |
| E-10 | Selling crack lowers net worth | V | S2 #77, #91. So crack resells below $3 |
| E-11 | Net worth decides rank; city and national lists | V | S5, S6, S10. S9 says final rankings weigh all resources |
| E-12 | Cities include New York, Los Angeles, Miami, Beverly Hills | V | S1 #13, #28, #212, #255, #274. The full list is unknown (U-05) |
| E-13 | Find Pimp by name or number; numbered pimps | V | S5; pimp numbers throughout S1 and S2 |

**E-07 working.** S5's excerpts show one gun price list ($188, $398, $1,875, $4,125) and, separately, a pistol at $250 and thugs at $1,000. $250 x 75% = $187.50, which rounds to $188, so we read the first list as resale prices. Dividing by 75% gives $530 (x 75% = $397.50, rounds to $398), $2,500 and $5,500 exactly. If the table's heading says otherwise, only `ruleset.ts` changes.

**Earlier prices (April to June 2001),** kept for a possible second ruleset: pistol $50, shotgun $450, Tek-9 $1,250, AK-47 $3,500. S2 #52 gives three Tek-9s as $3,750, and one AK plus two pistols as $3,600. S4's ratios (shotgun 9x a pistol, Tek-9 a little under 3x a shotgun, AK 3x a Tek-9) fit only those values.

## Turn actions

| ID | Mechanic | Status | Evidence |
|---|---|---|---|
| E-20 | Scout with a chosen number of turns; finds hoes, thugs, cash | V | S5, S9. Observed: about 10 hoes and 3-4 thugs per 10 turns (S2 #49) |
| E-21 | Five districts: Casino, Wino Slums, Low Rent, Nightclub, Urban Ghetto | V | S6. Bias is a player consensus: nightclub cash, ghetto thugs, wino hoes (S2 #75) |
| E-22 | A "hot" district pays 2-3x for 4-5 trips; also applies to cooking | P | S2 #70, #71. S2 #75 says it was gone by June |
| E-23 | Payout 1-99%, the hoes' share of each turn's income | V | S6, S7, S1 #95 |
| E-24 | Hoe income does not depend on happiness; hoes leave below about 75-80% | P | S2 #52, #69. Losses are 1-5 at a time (S2 #70), though 22 were lost at once early in a round (#15) |
| E-25 | Happiness rises with payout, condoms, crack and thugs; zero thugs means about 0% | V (inputs), U (formula) | S3 #12, S2 #56, #59, #70 |
| E-26 | Running out of condoms causes disease, 20-50 hoes at a time; medicine saves them | P | S2 #70, S1 #223, S7 |
| E-27 | Thugs need beer and guns, at least one gun each; unhappy thugs leave | V (inputs), U (formula) | S2 #28, S4 |
| E-28 | Produce crack: thugs cook; hoes still earn that turn | P | S1 #53: 2 turns gave 1 rock per thug and used 6 beers |
| E-29 | Random events: cash from celebrities or a talk show ($5,000-$60,000), a thug becoming a hoe, police seizing beer | V (exist), U (odds) | S1 #47, #50, #51, #164, #283; S2 #67; S11 |
| E-30 | 5 bonus turns for voting; about 6 extra for absence | P | S1 #180; S6 (text cut off) |

## Combat

| ID | Mechanic | Status | Evidence |
|---|---|---|---|
| E-40 | Each attack costs 2 turns | V | S5, S7 |
| E-41 | Target must be worth 50-200% of you | V | S10, S13; S1 #265 (said of Redlite), and many PimpWar "out of range" posts |
| E-42 | Target must be in the same city | P | S1 #98, #274: moving avoids retaliation |
| E-43 | One gun per thug. Bullets: pistol 1, shotgun 2, SMG 9 or 10, AK 30 | V | S4 (SMG 9), S2 #52 (SMG 10), S2 #80 |
| E-44 | 8% of bullets hit; 12 hits per kill | V for home invasion | S2 #80 (exact) and S1 #219 (independent). Working in the research document |
| E-45 | Alliance thugs: pistols, about 40% hit rate | V | S1 #219, S2 #80 |
| E-46 | Home invasion: kill thugs, take cash; everything exposed at zero thugs | V (effect), U (amount) | S1 #43; S2 #49; S3 #19 |
| E-47 | Drive-by: needs low-riders, about 4 thugs each | P | S6, S8, S13. Kills more, but sources disagree on own losses (S1 #224, #295) |
| E-48 | Steal hoes with crack: works only on unhappy hoes, best at zero thugs; returns fall off above about 1,200 rocks | P | S5, S7, S13, S1 #257 |
| E-49 | Infest hoes: medicine saves them | V (effect), U (amount) | S7, S2 #70 |
| E-50 | Steal low-riders when the target has no thugs | P | S1 #43; S3 #19 |
| E-51 | Frame another pimp; not in every game | P | S7 |
| E-52 | A failed attack can cost some of your cash | P | S7 |

## Social

| ID | Mechanic | Status | Evidence |
|---|---|---|---|
| E-60 | Alliances: 20 members including the founder; invitation only | V | S7, S5, S1 #30 |
| E-61 | Founder sets dues, a percentage of members' income, into a shared fund | V | S7, S4, S2 #4 |
| E-62 | Fund hires thugs: offensive $10,000, defensive $15,000; guns fixed | V | S1 #79 |
| E-63 | Leaving the city suspends alliance protection | V | S1 #98, #212 |
| E-64 | Alliance enemy list, chat, recruitment board, ranks | V (exist) | S5, S6 |
| E-65 | Messages, alliance posts, attacks in and out, notes left on attacks | V | S6, S1 #245 |
| E-66 | Travel: low-riders carry thugs, 5 or 6 each; hoes come along | P | S6, S7 (5), S5 (6) |
| E-67 | Player-written profiles | V | S1 #245 |
| E-68 | No bank; cash is exposed | V | S2 #52, #69; S3 #14 |
