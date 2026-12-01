import { CIRCUITS } from '../src/data/circuits'
import { getPitLane } from '../src/engine/pitLane'
for (const c of CIRCUITS) {
  const lane = getPitLane(c)
  const gap = lane.boxProgress[2] - lane.boxProgress[1]
  console.log(c.id, 'lane', lane.length.toFixed(1), 'side', lane.side, 'gap', (gap * lane.length).toFixed(1), 'box', lane.boxes[0].width.toFixed(1), 'x', lane.boxes[0].depth.toFixed(1))
}
