import type { MoveId } from '../core/types';

/** One canonical example per move, written over C major, for the Move Encyclopedia cards. */
export const MOVE_EXAMPLES: Record<MoveId, string> = {
  'relative-sub': 'Cmaj7 → Em7 / Am7',
  'secondary-dominant': 'Fmaj7 → D7 into G7',
  'ii-v-split': 'G7 → Dm7 | G7',
  'altered-color': 'G7 → G7#11 / G7b9',
  'modal-interchange': 'Fmaj7 → Fm7',
  'dim-passing-split': 'Cmaj7 → Cmaj7 | C#dim7 into Dm7',
  'dim-v7': 'G7 → Bdim7 into Cmaj7',
  'tritone-sub': 'G7 → Db7 into Cmaj7',
  'chromatic-mediant': 'Cmaj7 → Abmaj7 / Ebmaj7',
  'backdoor-dominant': 'G7 → Fm7 | Bb7 into Cmaj7',
  'tritone-ii-v': 'G7 → Abm7 | Db7 into Cmaj7',
  'coltrane-pivot': 'G7 → Emaj7 | G7 into Cmaj7',
};
