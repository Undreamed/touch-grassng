// How long until nothing grows any more, in milliseconds of lawn time. Plays it through on a copy.
import { HOUR, Lawn } from "../com.undreamed.touchgrassng.sdPlugin/bin/lawn.js";

export function timeLeft(lawn) {
  const copy = new Lawn(JSON.parse(JSON.stringify(lawn)), lawn.at), size = () => copy.laid.reduce((sum, { grass }) => sum + grass, 0);
  for (let last = size(), at = copy.at; ; last = size(), at = copy.at) {
    copy.advance(at + HOUR);
    if (size() === last) return at - lawn.at;
  }
}
