/* Maths (no page needed, so it can be tested on its own) */
const Riemann = (function () {
    const functions = {
        square: { f: x => x * x, F: x => x ** 3 / 3, domain: [0, 2.4], start: [0, 2] },
        sine: { f: Math.sin, F: x => -Math.cos(x), domain: [0, 2 * Math.PI], start: [0, Math.PI] },
        root: { f: Math.sqrt, F: x => 2 / 3 * x ** 1.5, domain: [0, 4.8], start: [0, 4] },
        bell: { f: x => Math.exp(-x * x), domain: [-2.4, 2.4], start: [-1, 2] }
    };

    /* order = how fast the error shrinks for a smooth function */
    const rules = {
        left: { name: "Left", order: 1, piece: (f, x, h) => h * f(x) },
        right: { name: "Right", order: 1, piece: (f, x, h) => h * f(x + h) },
        midpoint: { name: "Midpoint", order: 2, piece: (f, x, h) => h * f(x + h / 2) },
        trapezoid: { name: "Trapezoid", order: 2, piece: (f, x, h) => h * (f(x) + f(x + h)) / 2 }
    };

    function sum(rule, f, a, b, n) {
        const h = (b - a) / n;
        let total = 0;
        for (let i = 0; i < n; i++) total += rules[rule].piece(f, a + i * h, h);
        return total;
    }

    /* From the antiderivative, or a very fine Simpson sum when there isn't one */
    function exact(fn, a, b) {
        if (fn.F) return fn.F(b) - fn.F(a);
        return (2 * sum("midpoint", fn.f, a, b, 2000) + sum("trapezoid", fn.f, a, b, 2000)) / 3;
    }

    /* Differences at the level of rounding count as zero */
    function error(rule, fn, a, b, n) {
        const e = Math.abs(sum(rule, fn.f, a, b, n) - exact(fn, a, b));
        return e < 1e-13 ? 0 : e;
    }

    return { functions, rules, sum, exact, error };
})();

/* Page */
if (typeof document !== "undefined") (function () {
    const STEPS = 24, N_MAX = 100;           // a and b sliders move in 24 steps
    const $ = id => document.getElementById(id);
    const picked = name => document.querySelector(`input[name="${name}"]:checked`).value;
    const format = LabPlot.format;

    const areaPlot = new LabPlot($("area-plot"), { xLabel: "x", yLabel: "f(x)", height: 360 });
    const errorPlot = new LabPlot($("error-plot"), {
        xLabel: "number of pieces n", yLabel: "error", logX: true, logY: true, height: 280
    });

    function resetInterval() {
        const { domain: [lo, hi], start } = Riemann.functions[picked("function")];
        $("a").value = Math.round((start[0] - lo) / (hi - lo) * STEPS);
        $("b").value = Math.round((start[1] - lo) / (hi - lo) * STEPS);
    }

    function update() {
        const fn = Riemann.functions[picked("function")];
        const rule = picked("rule");
        const { name, order } = Riemann.rules[rule];
        const [lo, hi] = fn.domain;
        const at = s => lo + (hi - lo) * s / STEPS;
        const a = at(Number($("a").value)), b = at(Number($("b").value));
        const n = Number($("n").value), h = (b - a) / n;

        /* Shapes */
        const shapes = [], samples = [];
        for (let i = 0; i < n; i++) {
            const x = a + i * h, r = x + h;
            let yl, yr;
            if (rule === "trapezoid") {
                yl = fn.f(x); yr = fn.f(r);
                if (i === 0) samples.push([x, yl]);
                samples.push([r, yr]);
            } else {
                const s = { left: x, right: r, midpoint: x + h / 2 }[rule];
                yl = yr = fn.f(s);
                samples.push([s, yl]);
            }
            shapes.push({
                points: [[x, 0], [x, yl], [r, yr], [r, 0]],
                fill: "--tint-rust", color: "--plot-highlight", width: n > 50 ? 0.5 : 1
            });
        }
        const curve = [];
        for (let i = 0; i <= 300; i++) {
            const x = lo + (hi - lo) * i / 300;
            curve.push([x, fn.f(x)]);
        }
        const ys = curve.map(p => p[1]);
        const yMin = Math.min(0, ...ys), yMax = Math.max(...ys), pad = 0.06 * (yMax - yMin);
        areaPlot.show({
            xRange: fn.domain,
            yRange: [yMin < 0 ? yMin - pad : 0, yMax + pad],
            layers: [
                ...shapes,
                { points: curve, color: "--plot-curve", width: 2.5 },
                { points: samples, color: "--plot-highlight", line: false, dots: n <= 30 ? 4 : 0 }
            ],
            tip: x => ({ x, lines: ["x = " + format(x), "f(x) = " + format(fn.f(x))] })
        });

        /* Error against n */
        const errors = [];
        for (let k = 1; k <= N_MAX; k++) errors.push([k, Riemann.error(rule, fn, a, b, k)]);
        const visible = errors.filter(p => p[1] > 0);
        const last = visible.length ? visible[visible.length - 1] : [1, 1];
        const guide = [1, N_MAX].map(k => [k, 4 * last[1] * (last[0] / k) ** order]);
        const all = visible.concat(guide).map(p => Math.log10(p[1]));
        const current = errors[n - 1];
        errorPlot.show({
            xRange: [1, N_MAX],
            yRange: [10 ** Math.floor(Math.min(...all)), 10 ** Math.ceil(Math.max(...all))],
            layers: visible.length ? [
                { points: guide, color: "--plot-axis", width: 1.5, dash: [6, 5] },
                { points: errors, color: "--plot-curve" },
                { points: [current], color: "--plot-highlight", line: false, dots: 6 }
            ] : [],
            tip: x => {
                const k = Math.min(N_MAX, Math.max(1, Math.round(x)));
                return { x: k, lines: ["n = " + k, "error = " + format(errors[k - 1][1])] };
            }
        });
        $("guide-label").textContent = order === 1
            ? "Guide: 10 times the pieces, 10 times less error"
            : "Guide: 10 times the pieces, 100 times less error";

        $("a-out").value = a.toFixed(2);
        $("b-out").value = b.toFixed(2);
        $("n-out").value = n;
        $("rule-name").textContent = name;
        $("width").textContent = format(h);
        $("approx").textContent = format(Riemann.sum(rule, fn.f, a, b, n));
        $("exact").textContent = format(Riemann.exact(fn, a, b));
        $("error").textContent = format(current[1]);
    }

    document.querySelectorAll('input[name="function"]').forEach(input =>
        input.addEventListener("change", () => { resetInterval(); update(); }));
    document.querySelectorAll('input[name="rule"]').forEach(input =>
        input.addEventListener("change", update));
    $("n").addEventListener("input", update);
    /* Keep a to the left of b */
    $("a").addEventListener("input", () => {
        $("a").value = Math.min($("a").value, $("b").value - 1);
        update();
    });
    $("b").addEventListener("input", () => {
        $("b").value = Math.max($("b").value, Number($("a").value) + 1);
        update();
    });

    resetInterval();
    update();
})();
