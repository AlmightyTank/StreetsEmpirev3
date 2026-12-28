/**
 * Every tunable number in the game lives here, next to how well it is evidenced.
 * IDs (E-01, U-03 ...) refer to docs/MECHANICS_EVIDENCE_MATRIX.md and
 * docs/UNKNOWN_MECHANICS.md.
 *
 *   verified      - stated directly by a period source
 *   partial       - stated by a source that is undated, contradicted or ambiguous
 *   derived       - arithmetic on period figures; the working is in the matrix
 *   reconstructed - NO reliable evidence; our placeholder, listed as unknown
 */
export type Provenance = 'verified' | 'partial' | 'derived' | 'reconstructed';
export interface Sourced {
  value: number;
  provenance: Provenance;
  ref: string;
}

export const ASSET_CODES = [
  'hoes', 'thugs', 'condoms', 'medicine', 'beer',
  'pistol', 'shotgun', 'smg', 'ak47', 'lowrider', 'crack',
] as const;
export type AssetCode = (typeof ASSET_CODES)[number];

export type StoreCode = 'corner' | 'guns' | 'rides' | 'van';

export interface StoreItem {
  asset: AssetCode;
  buy: Sourced;
  /** null when the store does not buy the item back */
  sell: Sourced | null;
}
export interface Store {
  code: StoreCode;
  name: string;
  blurb: string;
  items: StoreItem[];
}

export interface Ruleset {
  id: string;
  turns: { perTick: Sourced; tickSeconds: Sourced; max: Sourced; starting: Sourced };
  starting: { cash: Sourced; hoes: Sourced; thugs: Sourced };
  /** Value of one unit in tenths of a dollar, because a condom is worth $0.10 */
  netWorthTenths: Partial<Record<AssetCode, Sourced>>;
  stores: Store[];
}

const verified = (value: number, ref: string): Sourced => ({ value, provenance: 'verified', ref });
const partial = (value: number, ref: string): Sourced => ({ value, provenance: 'partial', ref });
const derived = (value: number, ref: string): Sourced => ({ value, provenance: 'derived', ref });
const reconstructed = (value: number, ref: string): Sourced => ({ value, provenance: 'reconstructed', ref });

/** Models version 5 of the original as documented in July 2001. */
export const CLASSIC_2001_07: Ruleset = {
  id: 'classic-2001-07',
  turns: {
    perTick: verified(2, 'E-01'),
    tickSeconds: verified(600, 'E-01'),
    max: verified(200, 'E-01'),
    starting: reconstructed(100, 'U-01'),
  },
  starting: {
    cash: partial(10_000, 'E-03'),
    hoes: reconstructed(10, 'U-01'),
    thugs: reconstructed(5, 'U-01'),
  },
  netWorthTenths: {
    lowrider: verified(30_000, 'E-04'),
    hoes: verified(20_000, 'E-04'),
    thugs: verified(7_500, 'E-04'),
    medicine: verified(50, 'E-04'),
    crack: verified(30, 'E-04'),
    condoms: verified(1, 'E-04'),
    // Weapons deliberately absent (E-05). Beer's value is undocumented (U-02).
  },
  stores: [
    {
      code: 'corner',
      name: 'Corner Mart',
      blurb: 'Supplies for the crew. All sales final.',
      items: [
        { asset: 'condoms', buy: verified(1, 'E-06'), sell: null },
        { asset: 'medicine', buy: verified(20, 'E-06'), sell: null },
        { asset: 'beer', buy: verified(2, 'E-06'), sell: null },
      ],
    },
    {
      code: 'guns',
      name: "Rusty's Back Room",
      blurb: 'Hardware, and people to carry it. Guns can be sold back; hired thugs cannot.',
      items: [
        { asset: 'pistol', buy: partial(250, 'E-07'), sell: partial(188, 'E-07') },
        { asset: 'shotgun', buy: derived(530, 'E-07'), sell: partial(398, 'E-07') },
        { asset: 'smg', buy: derived(2_500, 'E-07'), sell: partial(1_875, 'E-07') },
        { asset: 'ak47', buy: derived(5_500, 'E-07'), sell: partial(4_125, 'E-07') },
        { asset: 'thugs', buy: verified(1_000, 'E-08'), sell: null },
      ],
    },
    {
      code: 'rides',
      name: 'Chrome & Hydraulics',
      blurb: 'Low-riders, bought and sold.',
      items: [{ asset: 'lowrider', buy: partial(5_000, 'E-09'), sell: verified(3_000, 'E-09') }],
    },
    {
      code: 'van',
      name: 'The Van Out Back',
      blurb: 'One product. No questions.',
      items: [{ asset: 'crack', buy: reconstructed(5, 'U-03'), sell: reconstructed(2, 'U-03') }],
    },
  ],
};

const RULESETS: Record<string, Ruleset> = { [CLASSIC_2001_07.id]: CLASSIC_2001_07 };

export function getRuleset(id: string): Ruleset {
  const rules = RULESETS[id];
  if (!rules) throw new Error(`Unknown ruleset: ${id}`);
  return rules;
}

export const ASSET_LABELS: Record<AssetCode, string> = {
  hoes: 'Hoes', thugs: 'Thugs', condoms: 'Condoms', medicine: 'Medicine (crates)',
  beer: 'Beer (40 oz.)', pistol: 'Pistols', shotgun: 'Shotguns', smg: 'Submachine guns',
  ak47: 'AK-47s', lowrider: 'Low-riders', crack: 'Crack (rocks)',
};
