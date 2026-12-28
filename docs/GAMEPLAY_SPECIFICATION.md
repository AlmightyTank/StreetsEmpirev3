# Gameplay specification

What the game does, for ruleset `classic-2001-07`. Each entry answers: what it does, how players reach it, cost, reward, cooldown, links to other systems, formula, evidence. **Built** means playable now; the rest is specified for later milestones and must not appear in the interface until it works.

## Built (Milestone 1)

### Accounts, rounds and pimps
- **Does:** one account; one pimp per round, with a permanent number, name and city.
- **Access:** Sign up, then New pimp.
- **Cost / reward:** free; $10,000, 10 hoes, 5 thugs, 100 turns.
- **Cooldown:** one per round. The round closes at its player limit.
- **Links:** everything. A reset is a new round; old standings are kept.
- **Evidence:** E-02, E-03, E-12, U-01.

### Turns
- **Does:** the currency for all actions except shopping.
- **Access:** automatic; shown on every page.
- **Formula:** `turns = min(200, turns + 2 x ten-minute ticks passed)`. Ticks earned at the cap are lost. None accrue after the round ends.
- **Links:** nothing spends turns until M2.
- **Evidence:** E-01.

### Stores
- **Does:** buys and, where listed, sells back.
- **Access:** left menu.
- **Cost / reward:** cash only, no turns, no cooldown.

| Store (original) | Item | Buy | Sell |
|---|---|---|---|
| Corner Mart (Corner Store) | Condoms / medicine / beer | $1 / $20 / $2 | - |
| Rusty's Back Room (Tek9 Tommy's) | Pistol | $250 | $188 |
| | Shotgun | $530 | $398 |
| | Submachine gun | $2,500 | $1,875 |
| | AK-47 | $5,500 | $4,125 |
| | Thug | $1,000 | - |
| Chrome & Hydraulics (Charlie's Chop Shop) | Low-rider | $5,000 | $3,000 |
| The Van Out Back (Pip's Deals on Wheels) | Crack | $5 (U-03) | $2 (U-03) |

- **Links:** net worth, ranks, cash ledger.
- **Evidence:** E-06 to E-10.

### Net worth and ranks
- **Does:** the score.
- **Access:** Main Menu, City Ranks, National Ranks.
- **Formula:** `cash + 3000 x low-riders + 2000 x hoes + 750 x thugs + 5 x medicine + 3 x crack + 0.10 x condoms`, rounded down. Guns and beer count zero. Ties go to the lower pimp number (our choice).
- **Evidence:** E-04, E-05, E-11.

### Find Pimp and profiles
- **Does:** look up rivals by name or number; shows city, ranks, net worth, hoes, thugs and low-riders, but not cash or guns.
- **Evidence:** E-13. What the original hid is not documented; players did have to test-attack to learn a rival's guns (S1 #53).

### Not in the original
Receipts (the brief asks for transaction history), the 18+ confirmation, and password and rate-limit rules.

## Specified, not built

### Payout and happiness (M2)
Payout 1-99% sets the hoes' share of income. Hoe happiness comes from payout, condoms, crack and the ratio of thugs to hoes. Thug happiness comes from beer and one gun each. Below about 75-80% hoes start to leave. *Formulas unknown: U-07.* E-23 to E-27.

### Scouting (M2)
Costs 1 to all of your turns, in one of five districts. Rewards hoes, thugs and cash less payout and dues; may trigger an event. Supplies are used each turn. *Yields unknown: U-06; target 10 turns giving about 10 hoes and 3-4 thugs.* E-20 to E-22, E-26, E-29.

### Producing crack (M2)
Costs turns and beer; thugs cook while hoes earn. *Yield unknown: U-10.* E-28.

### Attacks (M3)
All cost 2 turns. Target must be in the same city and worth 50-200% of the attacker (E-40 to E-42).

Shared shooting formula, reproducing the surviving battle report:

```
bullets = sum over thugs, best guns first, one each: pistol 1, shotgun 2, SMG 10, AK 30
hits    = bullets x 8%  +  alliance bullets x 40%
kills   = hits / 12, never more than the thugs present
```

| Attack | Needs | Effect | Open question |
|---|---|---|---|
| Home invasion | Thugs | Both sides shoot; attacker takes cash | Amount taken (U-08) |
| Drive-by | Low-riders, 4 thugs each | More kills, no cash | Modifiers (U-08) |
| Steal low-riders | Thugs | Takes rides once thugs are gone | Amount |
| Steal hoes | Crack | Takes unhappy hoes | Rate (U-09) |
| Infest hoes | Unknown | Kills hoes not covered by medicine | Rate (U-09) |
| Frame | Unknown | Blames another pimp | Optional per round |

### Messages, attack logs and profile text (M4)
Inbox, outbox, attacks in and out, a note left with an attack. E-65, E-67.

### Alliances and travel (M5)
Up to 20 members, by invitation. The founder sets dues; the fund hires offensive ($10,000) and defensive ($15,000) thugs with pistols. Protection applies in the alliance's city only. Travel moves you, your hoes, and 5-6 thugs per low-rider. E-60 to E-66.
