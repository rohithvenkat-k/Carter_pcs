const IhellAudio = (() => {
    let ctx = null;
    function ensure() {
        if (!ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) ctx = new AC();
        }
        if (ctx && ctx.state === "suspended") {
            ctx.resume().catch(() => {});
        }
    }

    function tone(f1, f2, dur, type = "sine", vol = 0.1, delay = 0) {
        if (!ctx) return;
        const t = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(f1, t);
        if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
        gain.gain.setValueAtTime(vol, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur);
    }
    return {
        ensure,
        jump() {
            tone(220, 48, 0.14, "triangle", 0.1);
        },
        land() {
            tone(140, 70, 0.08, "sine", 0.08);
        },
        crack() {
            tone(320, 120, 0.18, "sawtooth", 0.12);
        },
        troll() {
            tone(420, 160, 0.22, "sawtooth", 0,16, 0);
            tone(310, 95, 0.34, "square", 0.15, 0.14);
        },
        switchClick() {
            tone(580, 820, 0.1, "square", 0.1);
        },
        checkpoint() {
            tone(440, 660, 0.12, "triangle", 0.12, 0);
            tone(660, 880, 0.16, "triangle", 0.12, 0.1);
        },
        phoneGet(){
            tone(523, 523, 0.1, "triangle", 0.15, 0);
            tone(659, 659, 0.1, "triangle", 0.15, 0.09);
            tone(784, 784, 0.1, "triangle", 0.15, 0.18);
            tone(1046, 1046, 0.28, "triangle", 0.16, 0.27);
        },
        gravityFlip() {
            tone(260, 620, 0.22, "sine", 0.12);
        },
        teleport(){
            tone(740, 240, 0.2, "sawtooth", 0.13)
        }
    };
})();