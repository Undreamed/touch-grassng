// Plays the whole life of the current layout in fast motion, by the same rules, on a copy.
import { DAY, HOUR, MINUTE, SPEEDS } from "./lawn.js";

const TILE = 15, HOLD = 4, FADE = 0.5; // seconds: to fill one tile, to look at the result, to fade out
const SPEED = SPEEDS.cozy / TILE;

export class Preview {
  settled = null;
  bright = 1;
  constructor(lawn, now = Date.now()) {
    Object.assign(this, { now, real: lawn.fills || SPEEDS.cozy, lawn: lawn.rehearsal(now), started: performance.now() / 1000 });
  }
  numberOf(id) { return this.lawn.tiles.findIndex((tile) => tile.id === id); }
  // How long this would really take at the chosen speed
  get label() {
    const passed = ((this.settledAt ?? this.lawn.at) - this.now) * (this.real / SPEEDS.cozy);
    return this.real >= DAY ? `DAY ${Math.floor(passed / DAY)}` : this.real >= HOUR ? `${Math.floor(passed / HOUR)} H` : `${Math.floor(passed / MINUTE)} MIN`;
  }
  // Returns false once it is over
  play(seconds = performance.now() / 1000 - this.started) {
    const { lawn } = this, until = this.now + seconds * SPEED;
    if (this.settled === null) {
      const size = () => lawn.laid.reduce((sum, { grass }) => sum + grass, 0), before = size();
      lawn.advance(until);
      if (seconds > 1 && size() === before) Object.assign(this, { settled: seconds, settledAt: lawn.at });
    }
    const left = this.settled === null ? Infinity : this.settled + HOLD - seconds;
    this.bright = Math.max(0, Math.min(1, left / FADE));
    return left > 0;
  }
}
