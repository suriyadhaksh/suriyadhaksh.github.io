/* Maths (no page needed, so it can be tested on its own).
   spread(N) = the largest distance between any two terms from a_N on, known from the formula. */
const Cauchy = (function () {
    const ROOT2 = "1.41421356237309504880168872420969807";
    const partialSum = term => {
        const sums = [0];
        return n => {
            for (let k = sums.length; k <= n; k++) sums.push(sums[k - 1] + term(k));
            return sums[n];
        };
    };
    const squares = partialSum(k => 1 / (k * k)), harmonic = partialSum(k => 1 / k);
    const digits = n => Number(ROOT2.slice(0, n === 1 ? 1 : n + 1));

    const all = {
        squares: {
            a: squares, spread: N => Math.PI ** 2 / 6 - squares(N), tail: N => [squares(N), Math.PI ** 2 / 6],
            terms: 60, yRange: [0.9, 1.75], gapRange: [1e-4, 10], limit: "π²/6 ≈ 1.6449"
        },
        harmonic: {
            a: harmonic, spread: () => Infinity, tail: N => [harmonic(N), Infinity],
            terms: 60, yRange: [0.8, 5], gapRange: [1e-3, 10], limit: "None, it grows forever"
        },
        root2: {
            a: digits, spread: N => Math.SQRT2 - digits(N), tail: N => [digits(N), Math.SQRT2],
            terms: 12, yRange: [0.95, 1.45], gapRange: [1e-12, 10], limit: "√2, not a fraction"
        },
        flip: {
            a: n => n % 2 ? -1 : 1, spread: () => 2, tail: () => [-1, 1],
            terms: 60, yRange: [-1.4, 1.4], gapRange: [1e-3, 10], limit: "None, it keeps jumping"
        }
    };

    /* First N whose spread is below eps, or null when there is none */
    function firstN(seq, eps) {
        if (seq.spread(seq.terms) >= eps) return null;
        let N = 1;
        while (seq.spread(N) >= eps) N++;
        return N;
    }

    return { all, firstN };
})();

/* Page */
if (typeof document !== "undefined") (function () {
    const $ = id => document.getElementById(id);
    const picked = name => document.querySelector(`input[name="${name}"]:checked`).value;
    const format = LabPlot.format;

    const mainPlot = new LabPlot($("terms-plot"), { xLabel: "n", yLabel: "term aₙ", height: 360 });
    const gapPlot = new LabPlot($("gap-plot"), { xLabel: "cutoff N", yLabel: "distance", logY: true, height: 280 });

    function chooseSequence() {
        const { terms } = Cauchy.all[picked("sequence")];
        $("cutoff").max = terms;
        $("cutoff").value = Math.round(terms / 6);
        update();
    }

    function update() {
        const seq = Cauchy.all[picked("sequence")], M = seq.terms;
        const N = Number($("cutoff").value), eps = Number($("eps").value);
        const terms = Array.from({ length: M }, (_, i) => [i + 1, seq.a(i + 1)]);
        const [low, high] = seq.tail(N), top = Math.min(high, seq.yRange[1] + 1);
        const nearest = x => Math.min(M, Math.max(1, Math.round(x)));

        mainPlot.show({
            xRange: [0, M + 1], yRange: seq.yRange,
            layers: [
                { points: [[N, low], [M + 1, low], [M + 1, top], [N, top]], fill: "--tint-blue", line: false },
                { points: [[N, seq.yRange[0]], [N, seq.yRange[1]]], color: "--plot-axis", width: 1.5, dash: [6, 5] },
                { points: terms.slice(0, N - 1), color: "--plot-axis", line: false, dots: 4 },
                { points: terms.slice(N - 1), color: "--plot-curve", line: false, dots: 4.5 }
            ],
            tip: x => {
                const n = nearest(x);
                return { x: n, lines: ["n = " + n, "term = " + (M <= 15 ? String(seq.a(n)) : format(seq.a(n)))] };
            }
        });

        const line = f => terms.map(p => [p[0], f(p[0])]);
        const step = n => Math.abs(seq.a(n + 1) - seq.a(n)), twice = n => Math.abs(seq.a(2 * n) - seq.a(n));
        gapPlot.show({
            xRange: [0, M + 1], yRange: seq.gapRange,
            layers: [
                { points: [[0, eps], [M + 1, eps]], color: "--plot-axis", width: 1.5, dash: [6, 5] },
                { points: line(step), color: "--plot-axis", width: 1.5 },
                { points: line(twice), color: "--plot-curve" },
                { points: line(seq.spread), color: "--plot-highlight", width: 2.5 },
                { points: [[N, seq.spread(N)]], color: "--plot-highlight", line: false, dots: 6 }
            ],
            tip: x => {
                const n = nearest(x), spread = seq.spread(n);
                return { x: n, lines: ["N = " + n, "spread " + (spread === Infinity ? "is infinite" : format(spread)),
                    "to term 2N " + format(twice(n)), "next step " + format(step(n))] };
            }
        });

        const spread = seq.spread(N), first = Cauchy.firstN(seq, eps);
        $("cutoff-out").value = N;
        $("eps-out").value = eps.toFixed(2);
        $("spread").textContent = spread === Infinity ? "Infinite" : format(spread);
        $("within").textContent = spread < eps ? "Yes" : "No";
        $("first").textContent = first === null ? "None" : "N = " + first;
        $("is-cauchy").textContent = first === null ? "No" : "Yes";
        $("limit").textContent = seq.limit;
    }

    document.querySelectorAll('input[name="sequence"]').forEach(input =>
        input.addEventListener("change", chooseSequence));
    $("cutoff").addEventListener("input", update);
    $("eps").addEventListener("input", update);
    chooseSequence();
})();
