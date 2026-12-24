/* Small canvas plotter shared by all labs. Colours and fonts come from global.css.

   const plot = new LabPlot(canvas, { xLabel, yLabel, logX, logY, height });
   plot.show({
       xRange: [0, 1], yRange: [0, 1],
       layers: [
           { points: [[x, y], ...], color: "--plot-curve", width, dash, dots, line: false },
           { points: [...], fill: "--tint-rust", color: "--plot-highlight" }   // closed shape
       ],
       tip: x => ({ x, lines: ["text", ...] })      // optional, for hover
   });                                                                                    */
class LabPlot {
    constructor(canvas, options) {
        this.canvas = canvas;
        this.options = Object.assign({ height: 340 }, options);
        this.hover = null;

        this.tipBox = document.createElement("div");
        this.tipBox.className = "lab-tip";
        this.tipBox.hidden = true;
        canvas.parentNode.appendChild(this.tipBox);

        canvas.addEventListener("pointermove", e => { this.hover = e.offsetX; this.draw(); });
        canvas.addEventListener("pointerdown", e => { this.hover = e.offsetX; this.draw(); });
        canvas.addEventListener("pointerleave", () => { this.hover = null; this.draw(); });
        new ResizeObserver(() => this.draw()).observe(canvas.parentNode);
        document.fonts.ready.then(() => this.draw());
    }

    static css(name) {
        return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    }

    static ticks(lo, hi, count) {
        const raw = (hi - lo) / count;
        const base = 10 ** Math.floor(Math.log10(raw));
        const step = base * [1, 2, 5, 10].find(m => m * base >= raw * 0.999);
        const out = [];
        for (let i = Math.ceil(lo / step - 1e-9); i * step <= hi + 1e-9 * step; i++) {
            out.push(Number((i * step).toPrecision(10)));
        }
        return out;
    }

    static logTicks(lo, hi, count) {
        const a = Math.ceil(Math.log10(lo) - 1e-9), b = Math.floor(Math.log10(hi) + 1e-9);
        const every = Math.max(1, Math.ceil((b - a) / count));
        const out = [];
        for (let e = a; e <= b; e += every) out.push(10 ** e);
        return out;
    }

    static power(value) {
        const e = Math.round(Math.log10(value));
        if (e >= 0 && e <= 3) return String(10 ** e);
        return "10" + String(e).replace(/./g, c => c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[c]);
    }

    show(view) {
        this.view = view;
        this.draw();
    }

    draw() {
        const width = this.canvas.parentNode.clientWidth;
        if (!this.view || !width) return;
        const { xLabel, yLabel, logX, logY, height } = this.options;
        const { xRange, yRange, layers, tip } = this.view;
        const css = LabPlot.css;
        const ratio = window.devicePixelRatio || 1;
        this.canvas.width = Math.round(width * ratio);
        this.canvas.height = Math.round(height * ratio);
        this.canvas.style.height = height + "px";

        const g = this.canvas.getContext("2d");
        g.scale(ratio, ratio);
        g.font = "14px " + css("--font-body");

        const box = { left: 52, right: width - 14, top: 28, bottom: height - 46 };
        const scale = (range, log, from, to) => {
            const f = log ? Math.log10 : v => v;
            const a = f(range[0]), b = f(range[1]);
            return v => from + (f(v) - a) / (b - a) * (to - from);
        };
        const X = scale(xRange, logX, box.left, box.right);
        const Y = scale(yRange, logY, box.bottom, box.top);

        /* Grid and tick labels */
        const xTicks = logX ? LabPlot.logTicks(...xRange, 6) : LabPlot.ticks(...xRange, width < 480 ? 4 : 7);
        const yTicks = logY ? LabPlot.logTicks(...yRange, 6) : LabPlot.ticks(...yRange, 5);
        const text = (v, log) => log ? LabPlot.power(v) : String(v).replace("-", "−");
        g.lineWidth = 1;
        g.strokeStyle = css("--plot-grid");
        g.fillStyle = css("--muted");
        g.textBaseline = "middle";
        g.textAlign = "right";
        for (const v of yTicks) {
            g.beginPath(); g.moveTo(box.left, Y(v)); g.lineTo(box.right, Y(v)); g.stroke();
            g.fillText(text(v, logY), box.left - 8, Y(v));
        }
        g.textAlign = "center";
        for (const v of xTicks) {
            g.beginPath(); g.moveTo(X(v), box.top); g.lineTo(X(v), box.bottom); g.stroke();
            g.fillText(text(v, logX), X(v), box.bottom + 15);
        }
        g.fillText(xLabel, (box.left + box.right) / 2, height - 10);
        g.textAlign = "left";
        g.fillText(yLabel, 4, 10);

        /* Data */
        g.save();
        g.beginPath();
        g.rect(box.left, box.top - 5, box.right - box.left + 5, box.bottom - box.top + 10);
        g.clip();
        g.lineJoin = "round";
        for (const layer of layers) {
            const points = layer.points.filter(p => Number.isFinite(p[1]) && (!logY || p[1] > 0));
            if (!points.length) continue;
            g.beginPath();
            points.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])));
            if (layer.fill) {
                g.closePath();
                g.fillStyle = css(layer.fill);
                g.fill();
            }
            if (layer.line !== false) {
                g.strokeStyle = css(layer.color);
                g.lineWidth = layer.width || 2;
                g.setLineDash(layer.dash || []);
                g.stroke();
                g.setLineDash([]);
            }
            if (layer.dots) {
                for (const p of points) {
                    g.beginPath();
                    g.arc(X(p[0]), Y(p[1]), layer.dots, 0, 2 * Math.PI);
                    g.fillStyle = css(layer.color);
                    g.fill();
                    g.lineWidth = 1.5;
                    g.strokeStyle = css("--bg");
                    g.stroke();
                }
            }
        }
        g.restore();

        /* Axis lines: y = 0 when it is visible, otherwise the bottom edge */
        const zero = !logY && yRange[0] < 0 && yRange[1] > 0 ? Y(0) : box.bottom;
        g.strokeStyle = css("--plot-axis");
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(box.left, zero); g.lineTo(box.right, zero); g.stroke();

        /* Hover */
        const inside = this.hover !== null && this.hover >= box.left && this.hover <= box.right;
        let info = null;
        if (inside && tip) {
            const s = (this.hover - box.left) / (box.right - box.left);
            info = tip(logX ? xRange[0] * (xRange[1] / xRange[0]) ** s
                            : xRange[0] + s * (xRange[1] - xRange[0]));
        }
        this.tipBox.hidden = !info;
        if (info) {
            const px = X(info.x);
            g.beginPath(); g.moveTo(px, box.top); g.lineTo(px, box.bottom); g.stroke();
            this.tipBox.replaceChildren(...info.lines.map(line => {
                const row = document.createElement("div");
                row.textContent = line;
                return row;
            }));
            const left = px > width / 2;
            this.tipBox.style.left = left ? "auto" : px + 10 + "px";
            this.tipBox.style.right = left ? width - px + 10 + "px" : "auto";
        }
    }
}

/* Number for a readout: 0.1234, 3.2 × 10⁻⁷, 0 */
LabPlot.format = function (value) {
    if (value === 0) return "0";
    const size = Math.abs(value);
    if (size >= 1e-3 && size < 1e4) return value.toFixed(size < 0.1 ? 5 : 4).replace("-", "−");
    const [m, e] = value.toExponential(2).split("e");
    return m.replace("-", "−") + " × 10" + String(Number(e)).replace(/./g, c => c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[c]);
};
