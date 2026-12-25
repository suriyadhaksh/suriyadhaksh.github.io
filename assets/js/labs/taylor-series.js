/* Maths (no page needed, so it can be tested on its own).
   coefficients(c, n) gives a_0 ... a_n in f(x) = sum of a_k (x - c)^k.
   radius(c) is how far from c the full series converges. */
const Taylor = (function () {
    /* Coefficients d_k / k! from the derivatives d_k at c */
    function fromDerivatives(derivative, n) {
        const out = [];
        for (let k = 0, factorial = 1; k <= n; k++) {
            if (k) factorial *= k;
            out.push(derivative(k) / factorial);
        }
        return out;
    }

    const functions = {
        sine: {
            f: Math.sin, domain: [-6, 6], centres: [-6, 6], start: 0, yRange: [-2.5, 2.5],
            coefficients: (c, n) => fromDerivatives(
                k => [Math.sin(c), Math.cos(c), -Math.sin(c), -Math.cos(c)][k % 4], n),
            radius: () => Infinity
        },
        exp: {
            f: Math.exp, domain: [-3, 3], centres: [-3, 3], start: 0, yRange: [-3, 20],
            coefficients: (c, n) => fromDerivatives(() => Math.exp(c), n),
            radius: () => Infinity
        },
        log: {
            f: x => Math.log(1 + x), domain: [-1.1, 4], centres: [-0.4, 3], start: 0, yRange: [-4, 3],
            coefficients: (c, n) => Array.from({ length: n + 1 }, (_, k) =>
                k === 0 ? Math.log(1 + c) : (k % 2 ? 1 : -1) / (k * (1 + c) ** k)),
            radius: c => 1 + c
        },
        bump: {
            f: x => 1 / (1 + x * x), domain: [-3, 3], centres: [-2, 2], start: 0, yRange: [-0.6, 1.6],
            /* From (1 + x^2) f = 1, matching powers of (x - c) */
            coefficients: (c, n) => {
                const s = 1 + c * c, a = [1 / s];
                for (let k = 1; k <= n; k++) a.push(-(2 * c * a[k - 1] + (k > 1 ? a[k - 2] : 0)) / s);
                return a;
            },
            radius: c => Math.sqrt(1 + c * c)
        }
    };

    function evaluate(a, c, x) {
        let y = 0;
        for (let k = a.length - 1; k >= 0; k--) y = y * (x - c) + a[k];
        return y;
    }

    return { functions, evaluate };
})();

/* Page */
if (typeof document !== "undefined") (function () {
    const REACH = 0.5;                       // the readout covers |x - c| <= REACH
    const $ = id => document.getElementById(id);
    const picked = name => document.querySelector(`input[name="${name}"]:checked`).value;
    const format = LabPlot.format;

    const mainPlot = new LabPlot($("taylor-plot"), { xLabel: "x", yLabel: "y", height: 360 });
    const errorPlot = new LabPlot($("error-plot"), { xLabel: "x", yLabel: "error", logY: true, height: 280 });

    function chooseFunction() {
        const fn = Taylor.functions[picked("function")];
        [$("centre").min, $("centre").max] = fn.centres;
        $("centre").value = fn.start;
        update();
    }

    function update() {
        const fn = Taylor.functions[picked("function")];
        const c = Number($("centre").value), n = Number($("order").value);
        const [lo, hi] = fn.domain, radius = fn.radius(c);
        const a = fn.coefficients(c, n);
        const p = x => Taylor.evaluate(a, c, x);
        const error = x => Math.abs(p(x) - fn.f(x));

        /* Dashed lines where the full series stops converging */
        const limits = range => [c - radius, c + radius].filter(x => x >= lo && x <= hi).map(x =>
            ({ points: [[x, range[0]], [x, range[1]]], color: "--plot-axis", width: 1.5, dash: [6, 5] }));

        mainPlot.show({
            xRange: fn.domain, yRange: fn.yRange,
            layers: [
                ...limits(fn.yRange),
                { points: LabPlot.sample(fn.f, lo, hi), color: "--plot-curve", width: 2.5 },
                { points: LabPlot.sample(p, lo, hi), color: "--plot-highlight", width: 2 },
                { points: [[c, fn.f(c)]], color: "--plot-highlight", line: false, dots: 7, label: "c" }
            ],
            handles: [{ at: [c, fn.f(c)], move: x => { $("centre").value = x; update(); } }],
            tip: x => Number.isFinite(fn.f(x))
                ? { x, lines: ["x = " + format(x), "f(x) = " + format(fn.f(x)), "polynomial = " + format(p(x))] } : null
        });

        const errorRange = [1e-10, 100];
        errorPlot.show({
            xRange: fn.domain, yRange: errorRange,
            layers: [
                ...limits(errorRange),
                { points: LabPlot.sample(x => Math.max(error(x), 1e-12), lo, hi, 600), color: "--plot-highlight" }
            ],
            tip: x => Number.isFinite(error(x)) ? { x, lines: ["x = " + format(x), "error = " + format(error(x))] } : null
        });

        const near = LabPlot.sample(error, Math.max(lo, c - REACH), Math.min(hi, c + REACH), 200);
        $("centre-out").value = c.toFixed(1).replace("-", "−");
        $("order-out").value = n;
        $("radius").textContent = radius === Infinity ? "Any distance" : format(radius);
        $("near-error").textContent = format(Math.max(...near.map(q => q[1])));
        $("next").textContent = format(fn.coefficients(c, n + 1)[n + 1]);
        $("limit-key").hidden = radius === Infinity;
    }

    document.querySelectorAll('input[name="function"]').forEach(input =>
        input.addEventListener("change", chooseFunction));
    $("centre").addEventListener("input", update);
    $("order").addEventListener("input", update);
    chooseFunction();
})();
