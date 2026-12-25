/* Used by two labs: Newton's method and the secant method.
   The page says which one with data-method on .lab-bench. */

/* Maths (no page needed, so it can be tested on its own) */
const Roots = (function () {
    /* newton = starting point, secant = pair of starting points */
    const functions = {
        square: {
            f: x => x * x - 2, df: x => 2 * x, roots: [-Math.SQRT2, Math.SQRT2],
            domain: [-3, 3], yRange: [-4, 8], newton: 3, secant: [0.5, 3]
        },
        cosine: {
            f: x => Math.cos(x) - x, df: x => -Math.sin(x) - 1, roots: [0.7390851332151607],
            domain: [-3, 3], yRange: [-4, 3], newton: -0.5, secant: [0, 2]
        },
        cubic: {
            f: x => x ** 3 - 2 * x + 2, df: x => 3 * x * x - 2, roots: [-1.7692923542386314],
            domain: [-3, 2.5], yRange: [-6, 8], newton: 0, secant: [-3, -2.5]
        },
        arctan: {
            f: Math.atan, df: x => 1 / (1 + x * x), roots: [0],
            domain: [-6, 6], yRange: [-2, 2], newton: 1.3, secant: [-1, 3]
        },
        double: {
            f: x => (x - 1) ** 2, df: x => 2 * (x - 1), roots: [1],
            domain: [-1, 3], yRange: [-1, 4], newton: 3, secant: [3, 2.5]
        }
    };

    const newton = (fn, x) => x - fn.f(x) / fn.df(x);
    const secant = (fn, x0, x1) => x1 - fn.f(x1) * (x1 - x0) / (fn.f(x1) - fn.f(x0));

    /* Distance to the nearest root */
    const error = (fn, x) => Math.min(...fn.roots.map(r => Math.abs(x - r)));

    /* The next point from the list so far */
    function next(method, fn, xs) {
        const x = xs[xs.length - 1];
        return method === "newton" ? newton(fn, x) : secant(fn, xs[xs.length - 2], x);
    }

    const MAX_STEPS = 70;

    /* "running", or how the search ended */
    function status(method, fn, xs) {
        const x = xs[xs.length - 1], starts = method === "newton" ? 1 : 2;
        if (error(fn, x) < 1e-12) return "found";
        if (starts === 2 && xs[xs.length - 2] === x) return "same";
        if (!Number.isFinite(next(method, fn, xs))) return "flat";
        if (Math.abs(x) > 1e4) return "lost";
        /* Back at an earlier point while still taking real steps */
        if (method === "newton" && Math.abs(next(method, fn, xs) - x) > 1e-6
            && xs.slice(0, -1).some(v => Math.abs(v - x) < 1e-9)) return "circles";
        if (xs.length - starts >= MAX_STEPS) return "slow";
        return "running";
    }

    function run(method, fn, starts) {
        const xs = starts.slice();
        while (status(method, fn, xs) === "running") xs.push(next(method, fn, xs));
        return xs;
    }

    return { functions, error, next, status, run };
})();

/* Page */
if (typeof document !== "undefined") (function () {
    const STEP_MS = 800;
    const MESSAGES = {
        running: "Searching", found: "Found a root", flat: "Stuck, the line is flat",
        same: "Pick two different points", lost: "Running away", circles: "Going in circles", slow: "Gave up"
    };
    const $ = id => document.getElementById(id);
    const picked = name => document.querySelector(`input[name="${name}"]:checked`).value;
    const format = LabPlot.format;
    const method = document.querySelector(".lab-bench").dataset.method;
    const sliders = method === "newton" ? [$("x0")] : [$("x0"), $("x1")];

    const mainPlot = new LabPlot($("root-plot"), { xLabel: "x", yLabel: "f(x)", height: 380 });
    const errorPlot = new LabPlot($("error-plot"), {
        xLabel: method === "newton" ? "steps taken" : "times f or its slope is worked out",
        yLabel: "error", logY: true, height: 280
    });

    let fn, xs, timer = null;

    function stop() {
        clearInterval(timer);
        timer = null;
    }

    function chooseFunction() {
        fn = Roots.functions[picked("function")];
        const starts = [].concat(fn[method]);
        sliders.forEach((slider, i) => {
            [slider.min, slider.max] = fn.domain;
            slider.value = starts[i];
        });
        reset();
    }

    function reset() {
        stop();
        xs = sliders.map(slider => Number(slider.value));
        render();
    }

    function advance() {
        if (Roots.status(method, fn, xs) === "running") xs.push(Roots.next(method, fn, xs));
        if (Roots.status(method, fn, xs) !== "running") stop();
        render();
    }

    /* The line used for step i, from the curve down to the axis */
    function stepLayers(i, latest) {
        const color = latest ? "--plot-highlight" : "--plot-axis", width = latest ? 2 : 1;
        const used = method === "newton" ? [xs[i]] : [xs[i], xs[i + 1]];
        const target = xs[i + sliders.length];
        const line = used.map(x => [x, fn.f(x)]).concat([[target, 0]]).sort((p, q) => p[0] - q[0]);
        const layers = [{ points: [line[0], line[line.length - 1]], color, width }];
        if (latest) {
            layers.push({ points: used.map(x => [x, fn.f(x)]), color, line: false, dots: 5 });
            layers.push({ points: [[target, 0], [target, fn.f(target)]], color: "--plot-axis", width: 1.5, dash: [4, 4] });
        }
        return layers;
    }

    /* Whole curve (wider if the search leaves it), or close up on the latest step */
    function view() {
        const latest = xs.slice(-sliders.length - 1);
        const lo = Math.min(...latest), hi = Math.max(...latest);
        if (picked("view") === "whole" || xs.length <= sliders.length) {
            const [a, b] = fn.domain, room = 0.05 * (b - a);
            return {
                domain: [lo < a ? Math.max(lo - room, -40) : a, hi > b ? Math.min(hi + room, 40) : b],
                yRange: fn.yRange
            };
        }
        const pad = Math.max(0.3 * (hi - lo), 1e-6);
        const domain = [lo - pad, hi + pad];
        const ys = LabPlot.sample(fn.f, ...domain, 60).map(p => p[1]).concat(0);
        const bottom = Math.min(...ys), top = Math.max(...ys), room = 0.12 * (top - bottom);
        return { domain, yRange: [bottom - room, top + room] };
    }

    function render() {
        const { domain, yRange } = view();
        const steps = xs.length - sliders.length, x = xs[xs.length - 1];
        const state = Roots.status(method, fn, xs);

        const lines = [];
        for (let i = 0; i < steps; i++) lines.push(...stepLayers(i, i === steps - 1));
        const names = method === "newton" ? ["x₀"] : ["x₀", "x₁"];
        const dots = steps
            ? [{ points: [[x, 0]], color: "--plot-highlight", line: false, dots: 7 }]
            : sliders.map((_, i) => ({ points: [[xs[i], 0]], color: "--plot-highlight", line: false, dots: 7, label: names[i] }));
        mainPlot.show({
            xRange: domain, yRange,
            layers: [{ points: LabPlot.sample(fn.f, ...domain), color: "--plot-curve", width: 2.5 }, ...lines, ...dots],
            handles: steps ? [] : sliders.map((slider, i) => ({
                at: [xs[i], 0],
                move: to => { slider.value = to; reset(); }
            })),
            tip: at => ({ x: at, lines: ["x = " + format(at), "f(x) = " + format(fn.f(at))] })
        });

        /* Error. The secant plot counts evaluations, and Newton needs two per step. */
        const point = (n, v) => [n, Math.max(Roots.error(fn, v), 1e-16)];
        const mine = method === "newton" ? xs.map((v, i) => point(i, v))
            : xs.slice(1).map((v, i) => point(i ? i + 1 : 0, v));
        const rival = method === "newton" ? []
            : Roots.run("newton", fn, [Number(sliders[1].value)]).map((v, i) => point(2 * i, v));
        const span = Math.max(10, mine[mine.length - 1][0]);
        const top = Math.max(10, ...mine.map(p => p[1]));
        errorPlot.show({
            xRange: [0, span], yRange: [1e-16, 10 ** Math.ceil(Math.log10(top))],
            layers: [
                { points: rival, color: "--plot-axis", width: 1.5, dots: 3 },
                { points: mine, color: "--plot-highlight", dots: 4 }
            ],
            tip: at => {
                const p = mine.reduce((a, b) => Math.abs(b[0] - at) < Math.abs(a[0] - at) ? b : a);
                return { x: p[0], lines: [(method === "newton" ? "step " : "evaluations: ") + p[0], "error = " + format(p[1])] };
            }
        });

        sliders.forEach((slider, i) => {
            $("x" + i + "-out").value = Number(slider.value).toFixed(2).replace("-", "−");
        });
        $("steps").textContent = steps;
        $("x").textContent = Math.abs(x) < 1e4 ? x.toFixed(10).replace("-", "−") : format(x);
        $("value").textContent = format(fn.f(x));
        $("error").textContent = format(Roots.error(fn, x));
        $("status").textContent = MESSAGES[state];
        $("status").classList.toggle("is-bad", state !== "running" && state !== "found");
        $("play").textContent = timer ? "Pause" : "Play";
    }

    $("play").addEventListener("click", () => {
        if (timer) {
            stop();
            render();
            return;
        }
        if (Roots.status(method, fn, xs) !== "running") reset();
        if (Roots.status(method, fn, xs) !== "running") return;     // nothing to do from this start
        timer = setInterval(advance, STEP_MS);
        advance();
    });
    $("step").addEventListener("click", () => { stop(); advance(); });
    $("reset").addEventListener("click", reset);
    sliders.forEach(slider => slider.addEventListener("input", reset));
    document.querySelectorAll('input[name="function"]').forEach(input =>
        input.addEventListener("change", chooseFunction));
    document.querySelectorAll('input[name="view"]').forEach(input =>
        input.addEventListener("change", render));
    chooseFunction();
})();
