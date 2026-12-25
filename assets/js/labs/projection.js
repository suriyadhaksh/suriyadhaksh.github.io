/* Maths (no page needed, so it can be tested on its own). Angles are in degrees. */
const Projection = (function () {
    const unit = degrees => [Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180)];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
    const apply = (P, v) => P.map(row => dot(row, v));
    const multiply = (A, B) => A.map(row => [0, 1].map(j => row[0] * B[0][j] + row[1] * B[1][j]));

    /* Projector onto the line at angle `line`, moving points along a direction `slant` degrees
       from the line: P = u w^T / (w . u), with w perpendicular to that direction.
       A slant of 90 degrees gives the orthogonal projector u u^T. */
    function matrix(line, slant) {
        const u = unit(line), w = unit(line + slant - 90), s = dot(w, u);
        return u.map(a => w.map(b => a * b / s));
    }

    const same = (A, B) => A.every((row, i) => row.every((x, j) => Math.abs(x - B[i][j]) < 1e-9));
    const isProjector = P => same(multiply(P, P), P);
    const isSymmetric = P => Math.abs(P[0][1] - P[1][0]) < 1e-9;

    return { unit, dot, apply, matrix, isProjector, isSymmetric };
})();

/* Page */
if (typeof document !== "undefined") (function () {
    const HANDLE = 3.3;                       // where the line's handle sits
    const $ = id => document.getElementById(id);
    const picked = name => document.querySelector(`input[name="${name}"]:checked`).value;
    const format = LabPlot.format;
    const { unit, dot, apply } = Projection;
    const tidy = x => Math.abs(x) < 1e-9 ? 0 : x;
    const short = x => tidy(x).toFixed(2).replace("-", "−");

    const planePlot = new LabPlot($("plane-plot"), { xLabel: "x", yLabel: "y", height: 420 });
    const distancePlot = new LabPlot($("distance-plot"), {
        xLabel: "position t along the line", yLabel: "distance to v", height: 280
    });

    function update() {
        const line = Number($("line").value), oblique = picked("kind") === "oblique";
        const slant = oblique ? Number($("slant").value) : 90;
        const v = [Number($("vx").value), Number($("vy").value)];
        const u = unit(line), P = Projection.matrix(line, slant), Pv = apply(P, v);
        const gap = [v[0] - Pv[0], v[1] - Pv[1]], length = Math.hypot(...gap);

        /* Small square where the error meets the line at a right angle */
        const corner = [];
        if (!oblique && length > 0.5) {
            const e = gap.map(x => 0.22 * x / length), back = dot(Pv, u) > 0 ? -0.22 : 0.22;
            const b = u.map(x => back * x);
            corner.push({
                points: [[Pv[0] + b[0], Pv[1] + b[1]], [Pv[0] + b[0] + e[0], Pv[1] + b[1] + e[1]], [Pv[0] + e[0], Pv[1] + e[1]]],
                color: "--plot-error", width: 1.5
            });
        }
        const handle = [HANDLE * u[0], HANDLE * u[1]];
        planePlot.show({
            xRange: [-3.6, 3.6], yRange: [-3.6, 3.6], equal: true,
            layers: [
                { points: [[-20 * u[0], -20 * u[1]], [20 * u[0], 20 * u[1]]], color: "--plot-axis", width: 1.5 },
                ...corner,
                { points: [Pv, v], color: "--plot-error", dash: [6, 5] },
                { points: [[0, 0], v], color: "--plot-curve", width: 2.5, arrow: true, label: "v" },
                { points: [[0, 0], Pv], color: "--plot-highlight", width: 3, arrow: true, label: "Pv" },
                { points: [v], color: "--plot-curve", line: false, dots: 7 },
                { points: [handle], color: "--plot-axis", line: false, dots: 7 }
            ],
            handles: [
                { at: v, move: (x, y) => { $("vx").value = x; $("vy").value = y; update(); } },
                { at: handle, move: (x, y) => {
                    /* The handle may be dragged all the way round; the line repeats every 180 degrees */
                    const degrees = Math.round(Math.atan2(y, x) * 180 / Math.PI);
                    $("line").value = (degrees + 180) % 180;
                    update();
                } }
            ]
        });

        const distance = t => Math.hypot(v[0] - t * u[0], v[1] - t * u[1]);
        const best = dot(v, u), here = dot(Pv, u), reach = Math.max(5, Math.abs(here) + 1);
        distancePlot.show({
            xRange: [-reach, reach], yRange: [0, distance(best > 0 ? -reach : reach) * 1.05],
            layers: [
                { points: [[best, 0], [best, distance(best)]], color: "--plot-axis", width: 1.5, dash: [6, 5] },
                { points: LabPlot.sample(distance, -reach, reach), color: "--plot-curve", width: 2.5 },
                { points: [[here, distance(here)]], color: "--plot-highlight", line: false, dots: 7, label: "Pv" }
            ],
            tip: t => ({ x: t, lines: ["t = " + format(t), "distance = " + format(distance(t))] })
        });

        $("vx-out").value = short(v[0]);
        $("vy-out").value = short(v[1]);
        $("line-out").value = line + "°";
        $("slant-out").value = slant + "°";
        $("slant-control").hidden = !oblique;
        $("matrix").replaceChildren(...P.flat().map(x => {
            const cell = document.createElement("span");
            cell.textContent = short(x);
            return cell;
        }));
        $("pv").textContent = "(" + short(Pv[0]) + ", " + short(Pv[1]) + ")";
        $("distance").textContent = short(length);
        $("shortest").textContent = short(distance(best));
        $("inner").textContent = short(dot(gap, u));
        $("twice").textContent = Projection.isProjector(P) ? "Yes" : "No";
        $("symmetric").textContent = Projection.isSymmetric(P) ? "Yes" : "No";
    }

    document.querySelectorAll(".lab-side input").forEach(input => input.addEventListener("input", update));
    update();
})();
