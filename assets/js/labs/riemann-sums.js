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
        trapezoid: { name: "Trapezoid", order: 2, piece: (f, x, h) => h * (f(x) + f(x + h)) / 2 },
        gauss: { name: "Gauss" }             // one polynomial over the whole interval, no pieces
    };

    /* Gauss points and weights on [-1, 1]: the points are the roots of the Legendre polynomial P_n */
    const savedGauss = [];
    function gauss(n) {
        if (savedGauss[n]) return savedGauss[n];
        const x = [], w = [];
        for (let i = 0; i < n; i++) {
            let t = -Math.cos(Math.PI * (i + 0.75) / (n + 0.5)), slope = 1;
            for (let pass = 0; pass < 10; pass++) {          // Newton's method
                let p = 1, before = 0;
                for (let k = 1; k <= n; k++) [p, before] = [((2 * k - 1) * t * p - (k - 1) * before) / k, p];
                slope = n * (t * p - before) / (t * t - 1);
                t -= p / slope;
            }
            x.push(t);
            w.push(2 / ((1 - t * t) * slope * slope));
        }
        return savedGauss[n] = { x, w };
    }

    /* The polynomial through the n Gauss points. Its area is exactly the Gauss sum. */
    function gaussCurve(f, a, b, n) {
        const { x, w } = gauss(n), mid = (a + b) / 2, half = (b - a) / 2;
        const y = x.map(t => f(mid + half * t));
        const v = x.map((t, i) => (i % 2 ? -1 : 1) * Math.sqrt((1 - t * t) * w[i]));
        const p = s => {
            const t = (s - mid) / half;
            let top = 0, bottom = 0;
            for (let i = 0; i < n; i++) {
                if (Math.abs(t - x[i]) < 1e-14) return y[i];
                top += v[i] * y[i] / (t - x[i]);
                bottom += v[i] / (t - x[i]);
            }
            return top / bottom;
        };
        return { p, points: x.map((t, i) => [mid + half * t, y[i]]) };
    }

    /* How many times f is worked out */
    const evaluations = (rule, n) => rule === "trapezoid" ? n + 1 : n;

    function sum(rule, f, a, b, n) {
        if (rule === "gauss") {
            const { x, w } = gauss(n), mid = (a + b) / 2, half = (b - a) / 2;
            return half * x.reduce((total, t, i) => total + w[i] * f(mid + half * t), 0);
        }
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

    return { functions, rules, gauss, gaussCurve, evaluations, sum, exact, error };
})();

/* Page */
if (typeof document !== "undefined") (function () {
    const STEPS = 24, N_MAX = 100, FLOOR = 1e-14;           // a and b sliders move in 24 steps
    const $ = id => document.getElementById(id);
    const picked = name => document.querySelector(`input[name="${name}"]:checked`).value;
    const format = LabPlot.format;

    const areaPlot = new LabPlot($("area-plot"), { xLabel: "x", yLabel: "f(x)", height: 360 });
    const errorPlot = new LabPlot($("error-plot"), {
        xLabel: "times f is worked out", yLabel: "error", logX: true, logY: true, height: 280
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
        if (rule === "gauss") {
            const { p, points } = Riemann.gaussCurve(fn.f, a, b, n);
            samples.push(...points);
            shapes.push({
                points: [[a, 0], ...LabPlot.sample(p, a, b), [b, 0]],
                fill: "--tint-rust", color: "--plot-highlight", width: 1
            });
        } else for (let i = 0; i < n; i++) {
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

        /* Error against the number of evaluations. The axes fit the chosen rule. */
        const line = name => Array.from({ length: N_MAX }, (_, i) =>
            [Riemann.evaluations(name, i + 1), Riemann.error(name, fn, a, b, i + 1)]);
        const errors = line(rule);
        /* Gauss soon reaches rounding level, which is drawn as a flat line at the bottom */
        const drawn = rule === "gauss" ? errors.map(p => [p[0], Math.max(p[1], FLOOR)]) : errors;
        const visible = drawn.filter(p => p[1] > 0);
        let guide = [];
        if (order && visible.length) {
            const last = visible[visible.length - 1], pieces = errors.indexOf(last) + 1;
            guide = errors.map((p, i) => [p[0], 4 * last[1] * (pieces / (i + 1)) ** order]);
        }
        const all = visible.concat(guide).map(p => Math.log10(p[1]));
        const current = drawn[n - 1];
        const others = Object.keys(Riemann.rules).filter(name => name !== rule);
        errorPlot.show({
            xRange: [1, N_MAX + 1],
            yRange: all.length ? [10 ** Math.floor(Math.min(...all)), 10 ** Math.ceil(Math.max(...all))] : [FLOOR, 1],
            layers: [
                ...others.map(name => ({ points: line(name), color: "--plot-axis", width: 1 })),
                { points: guide, color: "--plot-axis", width: 1.5, dash: [6, 5] },
                { points: drawn, color: "--plot-curve", width: 2.5 },
                { points: [current], color: "--plot-highlight", line: false, dots: 6 }
            ],
            tip: x => {
                const first = errors[0][0];
                const k = Math.min(N_MAX, Math.max(1, Math.round(x) - first + 1));
                return { x: errors[k - 1][0], lines: ["n = " + k, "error = " + format(errors[k - 1][1])] };
            }
        });
        $("guide-label").hidden = !order;
        $("guide-label").textContent = order === 1
            ? "Guide: 10 times the pieces, 10 times less error"
            : "Guide: 10 times the pieces, 100 times less error";
        $("shape-label").textContent = rule === "gauss" ? "Polynomial through the points" : "Strips";
        $("n-name").textContent = rule === "gauss" ? "Number of points n" : "Number of pieces n";

        $("a-out").value = a.toFixed(2);
        $("b-out").value = b.toFixed(2);
        $("n-out").value = n;
        $("rule-name").textContent = name;
        $("evaluations").textContent = Riemann.evaluations(rule, n);
        $("approx").textContent = format(Riemann.sum(rule, fn.f, a, b, n));
        $("exact").textContent = format(Riemann.exact(fn, a, b));
        $("error").textContent = format(errors[n - 1][1]);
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
