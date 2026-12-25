/* Maths (no page needed, so it can be tested on its own).
   Late terms get as close as you like to both ends of [low, high] and stay (nearly) inside it.
   For a convergent sequence both ends are the limit. */
const Sequences = (function () {
    const all = {
        inverse: { a: n => 1 / n, low: 0, high: 0, slider: [-0.5, 1.5], start: 0 },
        alternating: { a: n => (n % 2 ? -1 : 1) / n, low: 0, high: 0, slider: [-1, 1], start: 0 },
        euler: { a: n => (1 + 1 / n) ** n, low: Math.E, high: Math.E, slider: [2, 3.5], start: 2.5 },
        flip: { a: n => n % 2 ? -1 : 1, low: -1, high: 1, slider: [-1.5, 1.5], start: 1 },
        sine: { a: n => Math.sin(n), low: -1, high: 1, slider: [-1.5, 1.5], start: 0 },
        root: { a: n => Math.sqrt(n), low: Infinity, high: Infinity, slider: [0, 15], start: 5 }
    };
    const SCAN = 100000;

    /* First n from which every term is within eps of L.
       null = there is no such n, Infinity = it exists but lies beyond SCAN. */
    function settles(seq, L, eps) {
        if (!(Math.max(Math.abs(seq.low - L), Math.abs(seq.high - L)) < eps)) return null;
        for (let n = SCAN; n >= 1; n--) {
            if (Math.abs(seq.a(n) - L) >= eps) return n === SCAN ? Infinity : n + 1;
        }
        return 1;
    }

    return { all, settles };
})();

/* Page */
if (typeof document !== "undefined") (function () {
    const $ = id => document.getElementById(id);
    const picked = name => document.querySelector(`input[name="${name}"]:checked`).value;
    const format = LabPlot.format;

    const mainPlot = new LabPlot($("terms-plot"), { xLabel: "n", yLabel: "term aₙ", height: 360 });
    const gapPlot = new LabPlot($("gap-plot"), { xLabel: "n", yLabel: "distance to L", logY: true, height: 280 });

    function chooseSequence() {
        const seq = Sequences.all[picked("sequence")];
        [$("limit").min, $("limit").max] = seq.slider;
        $("limit").value = seq.start;
        update();
    }

    function update() {
        const seq = Sequences.all[picked("sequence")];
        const M = Number($("terms").value), eps = Number($("eps").value);
        /* The slider snaps to the true limit when it is within half a step */
        let L = Number($("limit").value);
        if (seq.low === seq.high && Math.abs(L - seq.low) <= 0.0251) L = seq.low;

        const terms = Array.from({ length: M }, (_, i) => [i + 1, seq.a(i + 1)]);
        const inside = p => Math.abs(p[1] - L) < eps;
        const ys = terms.map(p => p[1]).concat(L - eps, L + eps);
        const bottom = Math.min(...ys), top = Math.max(...ys), pad = 0.08 * (top - bottom);
        const size = M <= 60 ? 4.5 : 3;
        const nearest = x => Math.min(M, Math.max(1, Math.round(x)));
        mainPlot.show({
            xRange: [0, M + 1], yRange: [bottom - pad, top + pad],
            layers: [
                { points: [[0, L - eps], [M + 1, L - eps], [M + 1, L + eps], [0, L + eps]], fill: "--tint-blue", line: false },
                { points: [[0, L], [M + 1, L]], color: "--plot-axis", width: 1.5, dash: [6, 5] },
                { points: terms.filter(inside), color: "--plot-curve", line: false, dots: size },
                { points: terms.filter(p => !inside(p)), color: "--plot-highlight", line: false, dots: size }
            ],
            tip: x => {
                const n = nearest(x);
                return { x: n, lines: ["n = " + n, "term = " + format(seq.a(n)), inside([n, seq.a(n)]) ? "inside the band" : "outside the band"] };
            }
        });

        gapPlot.show({
            xRange: [0, M + 1], yRange: [1e-3, seq.high === Infinity ? 100 : 10],
            layers: [
                { points: [[0, eps], [M + 1, eps]], color: "--plot-axis", width: 1.5, dash: [6, 5] },
                { points: terms.map(p => [p[0], Math.abs(p[1] - L)]), color: "--plot-highlight", width: 1, dots: M <= 60 ? 3.5 : 2 }
            ],
            tip: x => {
                const n = nearest(x);
                return { x: n, lines: ["n = " + n, "distance = " + format(Math.abs(seq.a(n) - L))] };
            }
        });

        const from = Sequences.settles(seq, L, eps);
        $("limit-out").value = L.toFixed(3).replace("-", "−");
        $("eps-out").value = eps.toFixed(2);
        $("terms-out").value = M;
        $("outside").textContent = terms.filter(p => !inside(p)).length + " of " + M;
        $("settles").textContent = from === null ? "Never" : from === Infinity ? "After n = 100000" : "From n = " + from;
        $("verdict").textContent = seq.low === L && seq.high === L ? "Yes" : "No";
    }

    document.querySelectorAll('input[name="sequence"]').forEach(input =>
        input.addEventListener("change", chooseSequence));
    for (const id of ["limit", "eps", "terms"]) $(id).addEventListener("input", update);
    chooseSequence();
})();
