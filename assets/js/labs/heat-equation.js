/* Maths (no page needed, so it can be tested on its own).
   u_t = u_xx on 0 < x < 1 with u = 0 at both ends. */
const Heat = (function () {
    const shapes = {
        sine: {
            start: x => Math.sin(Math.PI * x),
            exact: (x, t) => Math.exp(-Math.PI * Math.PI * t) * Math.sin(Math.PI * x)
        },
        pulse: {
            start: x => {
                const d = Math.abs(x - 0.5) - 0.2;
                return Math.abs(d) < 1e-9 ? 0.5 : d < 0 ? 1 : 0;
            },
            /* Fourier sine series */
            exact: (x, t) => {
                let u = 0;
                for (let k = 1; k <= 4000; k++) {
                    const w = k * Math.PI, decay = Math.exp(-w * w * t);
                    if (decay < 1e-17) break;
                    u += 2 / w * (Math.cos(0.3 * w) - Math.cos(0.7 * w)) * decay * Math.sin(w * x);
                }
                return u;
            }
        }
    };

    /* theta = share of the new time level: 0 forward, 1 backward, 1/2 Crank-Nicolson */
    const schemes = { forward: 0, backward: 1, crank: 0.5 };

    function initial(shape, N) {
        const u = Array.from({ length: N + 1 }, (_, i) => shapes[shape].start(i / N));
        u[0] = u[N] = 0;
        return u;
    }

    function exact(shape, N, t) {
        if (t === 0) return initial(shape, N);
        return Array.from({ length: N + 1 }, (_, i) => shapes[shape].exact(i / N, t));
    }

    /* One time step. The implicit part is a tridiagonal system (Thomas algorithm). */
    function step(u, r, theta) {
        const N = u.length - 1, out = new Array(N + 1).fill(0);
        for (let i = 1; i < N; i++) {
            out[i] = u[i] + (1 - theta) * r * (u[i - 1] - 2 * u[i] + u[i + 1]);
        }
        if (theta === 0) return out;
        const off = -theta * r, diag = 1 + 2 * theta * r, c = new Array(N + 1).fill(0);
        for (let i = 1; i < N; i++) {
            const m = diag - off * c[i - 1];
            c[i] = off / m;
            out[i] = (out[i] - off * out[i - 1]) / m;
        }
        for (let i = N - 1; i >= 1; i--) out[i] -= c[i] * out[i + 1];
        return out;
    }

    function maxError(u, v) {
        return Math.max(...u.map((value, i) => Math.abs(value - v[i])));
    }

    return { schemes, initial, exact, step, maxError };
})();

/* Page */
if (typeof document !== "undefined") (function () {
    const T_END = 0.3, BLOWN_UP = 10, PLAY_MS = 8000;
    const $ = id => document.getElementById(id);
    const picked = name => document.querySelector(`input[name="${name}"]:checked`).value;
    const format = LabPlot.format;

    const barPlot = new LabPlot($("bar-plot"), { xLabel: "position x", yLabel: "temperature u", height: 360 });
    const errorPlot = new LabPlot($("error-plot"), {
        xLabel: "time t", yLabel: "largest error", logY: true, height: 280
    });

    let shape, theta, N, r, dt, u, steps, history, blown, playing = false, lastTick = 0;

    const finished = () => blown || (steps + 1) * dt > T_END + 1e-9;

    function reset() {
        stop();
        shape = picked("shape");
        theta = Heat.schemes[picked("scheme")];
        N = Number($("points").value);
        r = Number($("ratio").value);
        dt = r / (N * N);
        u = Heat.initial(shape, N);
        steps = 0;
        history = [];
        blown = false;
        render();
    }

    function advance() {
        if (finished()) return;
        u = Heat.step(u, r, theta);
        steps++;
        history.push([steps * dt, Heat.maxError(u, Heat.exact(shape, N, steps * dt))]);
        blown = Math.max(...u.map(Math.abs)) > BLOWN_UP;
    }

    function render() {
        const t = steps * dt, v = Heat.exact(shape, N, t);
        const smooth = [];
        for (let i = 0; i <= 200; i++) smooth.push(i / 200);
        const line = t === 0 ? Heat.initial(shape, 200) : Heat.exact(shape, 200, t);
        barPlot.show({
            xRange: [0, 1], yRange: [-0.4, 1.4],
            layers: [
                { points: smooth.map((x, i) => [x, line[i]]), color: "--plot-curve", width: 2.5 },
                { points: u.map((value, i) => [i / N, value]), color: "--plot-highlight", width: 1.5, dots: 4 }
            ],
            tip: x => {
                const i = Math.min(N, Math.max(0, Math.round(x * N)));
                return { x: i / N, lines: ["x = " + format(i / N), "numerical " + format(u[i]), "exact " + format(v[i])] };
            }
        });
        errorPlot.show({
            xRange: [0, T_END], yRange: [1e-6, 10],
            layers: [{ points: history, color: "--plot-highlight", dots: history.length < 40 ? 3 : 0 }],
            tip: x => {
                if (!history.length) return null;
                const p = history[Math.min(history.length, Math.max(1, Math.round(x / dt))) - 1];
                return { x: p[0], lines: ["t = " + format(p[0]), "error = " + format(p[1])] };
            }
        });

        $("points-out").value = N;
        $("ratio-out").value = r.toFixed(2);
        $("time").textContent = t.toFixed(4);
        $("steps").textContent = steps;
        $("dt").textContent = format(dt);
        $("error").textContent = steps ? format(history[steps - 1][1]) : "0";
        const unstable = theta === 0 && r > 0.5;
        $("status").textContent = blown ? "Blown up" : unstable ? "Unstable, r is above 1/2" : "Stable";
        $("status").classList.toggle("is-bad", blown || unstable);
        $("play").textContent = playing ? "Pause" : "Play";
    }

    /* A full run takes about 8 seconds whatever the step size */
    function tick(now) {
        if (!playing) return;
        const wait = Math.min(400, PLAY_MS * dt / T_END);
        lastTick = Math.max(lastTick, now - wait - 100);     // don't race to catch up after a pause
        const due = Math.floor((now - lastTick) / wait);
        if (due > 0) {
            for (let i = 0; i < due; i++) advance();
            lastTick += due * wait;
            if (finished()) playing = false;
            render();
        }
        if (playing) requestAnimationFrame(tick);
    }

    function stop() {
        playing = false;
    }

    $("play").addEventListener("click", () => {
        if (playing) {
            stop();
            render();
            return;
        }
        if (finished()) reset();
        playing = true;
        lastTick = performance.now();
        render();
        requestAnimationFrame(tick);
    });
    $("step").addEventListener("click", () => { stop(); advance(); render(); });
    $("reset").addEventListener("click", reset);
    document.querySelectorAll('input[name="shape"], input[name="scheme"]').forEach(input =>
        input.addEventListener("change", reset));
    $("points").addEventListener("input", reset);
    $("ratio").addEventListener("input", reset);

    reset();
})();
