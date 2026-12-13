'use strict';

// Model time is in microseconds. An input change cannot shorten a pulse in flight.
const PERIOD_US = 20_000;
const SPEED_DEG_PER_SECOND = 500;
const DEADBAND_US = 10;

function signalFor(code) {
  if (!Number.isInteger(code) || code < 0 || code > 1023) {
    throw new RangeError('输入码必须是 0 到 1023 的整数');
  }
  const command = Math.floor(code * 180 / 1023);
  const width = 900 + Math.floor(command * 1200 / 180);
  return { command, width };
}

class KnobMachine {
  constructor() {
    this.nowUs = 0;
    this.nextRise = 0;
    this.activePulse = null;
    this.pulses = [];
    this.adcCode = 512;
    this.command = null;
    this.angle = 0;
    this.target = 0;
    this.acceptedWidth = 1500;
  }

  setInput(code) {
    signalFor(code);
    this.adcCode = code;
  }

  moveTo(time) {
    const travel = (time - this.nowUs) * SPEED_DEG_PER_SECOND / 1_000_000;
    const distance = this.target - this.angle;
    this.angle += Math.max(-travel, Math.min(travel, distance));
    this.nowUs = time;
  }

  startPulse() {
    const { command, width } = signalFor(this.adcCode);
    this.command = command;
    this.activePulse = { start: this.nowUs, width };
    this.nextRise += PERIOD_US;
  }

  endPulse() {
    const pulse = this.activePulse;
    this.pulses.push(pulse);
    if (this.pulses.length > 3) this.pulses.shift();
    this.activePulse = null;
    if (Math.abs(pulse.width - this.acceptedWidth) >= DEADBAND_US) {
      this.acceptedWidth = pulse.width;
      this.target = (pulse.width - 1500) / 10;
    }
  }

  advance(ms) {
    if (!Number.isFinite(ms) || ms < 0 || ms > 60_000) {
      throw new RangeError('单次推进时间须在 0 到 60000 毫秒之间');
    }
    const end = this.nowUs + Math.round(ms * 1000);
    while (this.nowUs < end) {
      const pulse = this.activePulse;
      const edge = pulse ? pulse.start + pulse.width : this.nextRise;
      if (edge > end) break;
      this.moveTo(edge);
      if (pulse) this.endPulse();
      else this.startPulse();
    }
    this.moveTo(end);
  }

  get widthUs() {
    return this.pulses.at(-1)?.width ?? null;
  }

  get periodUs() {
    const list = this.pulses;
    return list.length < 2 ? null : list.at(-1).start - list.at(-2).start;
  }
}

if (typeof module !== 'undefined') module.exports = { KnobMachine, signalFor };
