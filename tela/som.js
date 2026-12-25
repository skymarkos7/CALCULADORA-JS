// O som da tecla, feito na hora (o mp3 antigo vinha de outro site): um estalo de plástico e, na realista, o bipe.
let ctx = null;
export const som = {
  ligado: true,
  tocar({ bipe = false } = {}) {
    if (!this.ligado) return;
    try {
      ctx ??= new AudioContext();
      if (ctx.state === 'suspended') ctx.resume();
      const t = ctx.currentTime, ganho = (v, dura) => { const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dura); g.connect(ctx.destination); return g; };
      const n = ctx.sampleRate * 0.02, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
      const estalo = ctx.createBufferSource(), filtro = ctx.createBiquadFilter();
      estalo.buffer = b; filtro.type = 'bandpass'; filtro.frequency.value = 2400 + Math.random() * 500; filtro.Q.value = 0.8;
      estalo.connect(filtro).connect(ganho(0.35, 0.03)); estalo.start(t);
      if (bipe) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 2050; o.connect(ganho(0.035, 0.075)); o.start(t); o.stop(t + 0.08); }
    } catch { /* sem áudio, a calculadora segue muda */ }
  },
};
