/* =============================================================================
   声音 · 全部用 Web Audio 合成，零素材、零体积。
   默认关闭；只有用户主动开启后才创建 AudioContext，因此不会违反自动播放策略。
   ============================================================================= */

let ctx = null;
let on = false;

export function setSound(v) {
  on = Boolean(v);
  if (on && !ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (on && ctx && ctx.state === 'suspended') ctx.resume();
  return on && Boolean(ctx);
}

function env(gain, t0, peak, attack, decay) {
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
}

/* 金属泛音：三角波 + 极短包络，听起来是铜钱相碰 */
function ping(t0, freq, peak, decay) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(freq, t0);
  env(g, t0, peak, 0.002, decay);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + decay + 0.05);
}

/* 噪声扫频。缓冲用固定种子生成，不动 Math.random：
   三钱起卦的可复算性依赖随机序列只由投掷决定。 */
let seed = 987654321;
function noise(t0, dur, peak, type, f0, f1, q = 1) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = seed / 2147483648 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(f0, t0);
  filter.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = ctx.createGain();
  env(g, t0, peak, 0.005, dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

export function play(kind) {
  if (!on || !ctx) return;
  const t = ctx.currentTime + 0.01;
  if (kind === 'coin') {
    /* 三枚先后落定，间隔略错开 */
    [0, 0.045, 0.1].forEach((dt, i) => {
      ping(t + dt, 2900 + i * 420, 0.07, 0.16);
      ping(t + dt, 4300 + i * 310, 0.04, 0.1);
    });
  } else if (kind === 'stamp') {
    /* 落印：一声低闷的「咚」加一点纸面摩擦 */
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.14);
    env(g, t, 0.22, 0.004, 0.18);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.3);
    noise(t, 0.09, 0.05, 'lowpass', 1400, 500);
  } else if (kind === 'page') {
    /* 翻页：极轻的一段扫频 */
    noise(t, 0.2, 0.035, 'bandpass', 900, 2600, 0.8);
  }
}
