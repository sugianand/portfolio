// A coarse land mask for decorative maps: 34 rows from 76°N to 56°S in 4° steps, each
// 90 columns from 180°W in 4° steps, packed as hex (one bit per cell, high bit first).
// Generated once with the global-land-mask Python package; regenerate rather than hand-edit.
const ROWS = [
  '0001838fff0000181f80000',
  '0603efe1ff000023fffff80',
  '8fffffb8fc007effffffffc',
  '5fffffb8e181ffffffffffc',
  '0ffffc784003fffffffff70',
  '040fff7c0019bfffffff0c0',
  '0007fffe002fffffffff880',
  '0003fffb000fffffffff800',
  '0003fff8001ff3fffffe800',
  '0003ffe000383ffffff8000',
  '0003ffc0001f0fffffe3000',
  '0000ff80001fbfffffe4000',
  '0000f880003fffffffe0000',
  '00003880007ffffbffe0000',
  '00001a50007ffff1ef80000',
  '00000f00007fffc1c710000',
  '00000130007fff808710000',
  '0000007e003fffc0c018000',
  '0000007f0011ff800660000',
  '0000007f8001ff0002e0000',
  '0000007ff001fe000351800',
  '0000007ff000fe000001c00',
  '0000003ff000fe000002800',
  '0000003ff000fec0000fc00',
  '0000001fe000fc80003fc00',
  '0000001fc000fc80007fe00',
  '0000001f80007800007ff00',
  '0000001f00007800003fe00',
  '0000001e000000000000e00',
  '0000003c000000000000408',
  '00000038000000000000010',
  '00000038000000000000000',
  '00000030000000000000000',
  '00000000000000000000000',
]

export const DOT_STEP = 4
export const TOP_LAT = 76

/** Land cells as [lng, lat] at each cell's centre. */
export const landDots: [number, number][] = ROWS.flatMap((hex, row) =>
  [...hex].flatMap((h, k) =>
    [3, 2, 1, 0].flatMap((b, j) => {
      const col = k * 4 + j
      return (parseInt(h, 16) >> b) & 1 && col < 90 ? [[-180 + (col + 0.5) * DOT_STEP, TOP_LAT - row * DOT_STEP] as [number, number]] : []
    }),
  ),
)
