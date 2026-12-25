/* Maths (no page needed, so it can be tested on its own). Everything is on [-1, 1]. */
const Interpolation = (function () {
    const functions = {
        runge: { f: x => 1 / (1 + 25 * x * x), yRange: [-0.8, 2] },
        sine: { f: x => Math.sin(Math.PI * x), yRange: [-1.6, 1.6] },
        corner: { f: Math.abs, yRange: [-0.8, 2] }
    };

    /* Nodes and barycentric weights for degree n (n + 1 nodes) */
    const spacings = {
        equal: n => {
            const x = [], w = [];
            for (let i = 0, binomial = 1; i <= n; i++) {
                x.push((2 * i - n) / n);
                w.push(i % 2 ? -binomial : binomial);
                binomial *= (n - i) / (i + 1);
            }
            return { x, w };
        },
        chebyshev: n => {
            const x = [], w = [];
            for (let i = 0; i <= n; i++) {
                const angle = (2 * i + 1) * Math.PI / (2 * n + 2);
                x.push(-Math.cos(angle));
                w.push((i % 2 ? -1 : 1) * Math.sin(angle));
            }
            return { x, w };
        }
    };

    /* The polynomial through the nodes, by the barycentric formula */
    function interpolant(f, spacing, n) {
        const { x, w } = spacings[spacing](n), y = x.map(f);
        const p = t => {
            let top = 0, bottom = 0;
            for (let i = 0; i <= n; i++) {
                if (t === x[i]) return y[i];
                const q = w[i] / (t - x[i]);
                top += q * y[i];
                bottom += q;
            }
            return top / bottom;
        };
        return { p, nodes: x.map((v, i) => [v, y[i]]) };
    }

    function maxError(f, spacing, n) {
        const { p } = interpolant(f, spacing, n);
        let worst = 0;
        for (let i = 0; i <= 1000; i++) {
            const t = -1 + i / 500;
            worst = Math.max(worst, Math.abs(p(t) - f(t)));
        }
        return worst;
    }

    return { functions, spacings, interpolant, maxError };
})();

/* Page */
if (typeof document !== "undefined") (function () {
    const MAX = 40;
    const $ = id => document.getElementById(id);
    const picked = name => document.querySelector(`input[name="${name}"]:checked`).value;
    const format = LabPlot.format;

    const mainPlot = new LabPlot($("fit-plot"), { xLabel: "x", yLabel: "y", height: 360 });
    const errorPlot = new LabPlot($("error-plot"), {
        xLabel: "degree n", yLabel: "largest error", logY: true, height: 280
    });

    /* Error against degree, worked out once per function */
    const saved = {};
    function errors(name) {
        if (!saved[name]) {
            saved[name] = {};
            for (const spacing of ["equal", "chebyshev"]) {
                saved[name][spacing] = Array.from({ length: MAX }, (_, i) =>
                    [i + 1, Interpolation.maxError(Interpolation.functions[name].f, spacing, i + 1)]);
            }
        }
        return saved[name];
    }

    function update() {
        const name = picked("function"), spacing = picked("spacing"), n = Number($("degree").value);
        const { f, yRange } = Interpolation.functions[name];
        const { p, nodes } = Interpolation.interpolant(f, spacing, n);
        const mine = errors(name)[spacing], other = errors(name)[spacing === "equal" ? "chebyshev" : "equal"];

        mainPlot.show({
            xRange: [-1, 1], yRange,
            layers: [
                { points: LabPlot.sample(f, -1, 1, 400), color: "--plot-curve", width: 2.5 },
                { points: LabPlot.sample(p, -1, 1, 800), color: "--plot-highlight" },
                { points: nodes, color: "--plot-highlight", line: false, dots: n <= 20 ? 5 : 3.5 }
            ],
            tip: x => ({ x, lines: ["x = " + format(x), "f(x) = " + format(f(x)), "polynomial = " + format(p(x))] })
        });

        const logs = mine.concat(other).map(q => Math.log10(q[1]));
        errorPlot.show({
            xRange: [1, MAX],
            yRange: [10 ** Math.floor(Math.min(...logs)), 10 ** Math.ceil(Math.max(...logs))],
            layers: [
                { points: other, color: "--plot-axis", width: 1.5 },
                { points: mine, color: "--plot-highlight" },
                { points: [mine[n - 1]], color: "--plot-highlight", line: false, dots: 6 }
            ],
            tip: x => {
                const k = Math.min(MAX, Math.max(1, Math.round(x)));
                return { x: k, lines: ["degree " + k, "error = " + format(mine[k - 1][1]), "other spacing " + format(other[k - 1][1])] };
            }
        });

        $("degree-out").value = n;
        $("count").textContent = n + 1;
        $("error").textContent = format(mine[n - 1][1]);
        $("other-name").textContent = spacing === "equal" ? "Chebyshev" : "equal spacing";
        $("other-error").textContent = format(other[n - 1][1]);
        $("mine-key").textContent = spacing === "equal" ? "Equal spacing" : "Chebyshev";
        $("other-key").textContent = spacing === "equal" ? "Chebyshev" : "Equal spacing";
    }

    document.querySelectorAll(".lab-side input").forEach(input => input.addEventListener("input", update));
    update();
})();
