'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { KnobMachine, signalFor } = require('../model.js');

test('全部 1024 个输入的命令、脉宽、轴角与周期', () => {
  const observed = new Set();
  let previous = 0;
  for (let code = 0; code < 1024; code++) {
    const machine = new KnobMachine();
    machine.setInput(code);
    machine.advance(160);
    // Independent integer inequalities check truncation, including the endpoints.
    const cmd = machine.command;
    const pulse = machine.widthUs;
    assert.ok(cmd * 1023 <= code * 180 && (cmd + 1) * 1023 > code * 180);
    assert.ok((pulse - 900) * 180 <= cmd * 1200 && (pulse - 899) * 180 > cmd * 1200);
    assert.ok(pulse >= 900 && pulse <= 2100 && pulse >= previous);
    assert.equal(machine.periodUs, 20000);
    assert.equal(machine.pulses.length, 3);
    assert.equal(machine.angle, Math.abs(pulse - 1500) < 10 ? 0 : (pulse - 1500) / 10);
    observed.add(cmd);
    previous = pulse;
  }
  assert.equal(observed.size, 181);
});

test('三个预设及输入范围', () => {
  assert.deepEqual(signalFor(0), { command: 0, width: 900 });
  assert.deepEqual(signalFor(512), { command: 90, width: 1500 });
  assert.deepEqual(signalFor(1023), { command: 180, width: 2100 });
  const machine = new KnobMachine();
  for (const invalid of [null, -1, 0.5, '123', true, NaN, Infinity, 1024]) {
    assert.throws(() => machine.setInput(invalid), RangeError);
    assert.equal(machine.adcCode, 512);
  }
  for (const invalid of [-1, NaN, Infinity, 60001]) {
    assert.throws(() => machine.advance(invalid), RangeError);
    assert.equal(machine.nowUs, 0);
  }
});

test('脉冲中途转动旋钮，下一帧才采用新输入', () => {
  const m = new KnobMachine();
  m.setInput(1023);
  m.advance(1);
  m.setInput(0);
  assert.equal(m.widthUs, null);
  m.advance(1.1);
  assert.equal(m.widthUs, 2100);
  assert.equal(m.angle, 0);
  m.advance(10);
  assert.equal(m.angle, 5);
  m.advance(8.8);
  assert.equal(m.widthUs, 900);
  assert.equal(m.periodUs, 20000);
  m.advance(150);
  assert.equal(m.angle, -60);
});

test('死区相对于上次接受的脉宽，细小调整可以累积', () => {
  const m = new KnobMachine();
  m.setInput(518);
  m.advance(30);
  assert.equal(m.widthUs, 1506);
  assert.equal(m.angle, 0);
  m.setInput(524);
  m.advance(30);
  assert.equal(m.widthUs, 1513);
  assert.equal(m.angle, 1.3);
});

test('分步推进与一次推进一致，往返后回到中位', () => {
  const a = new KnobMachine();
  const b = new KnobMachine();
  for (const [code, expected] of [[0, -60], [1023, 60], [512, 0]]) {
    a.setInput(code);
    b.setInput(code);
    a.advance(300);
    for (let i = 0; i < 30; i++) b.advance(10);
    assert.equal(a.angle, expected);
    assert.deepEqual(a, b);
  }
});
