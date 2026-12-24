/* Live figure on the Labs page: left-edge strips under f(x) = 1 + sin(x) + x/4 on [0, 6] */
(function () {
    const f = x => 1 + Math.sin(x) + x / 4;
    const B = 6, EXACT = B + 1 - Math.cos(B) + B * B / 8;
    const X = x => 20 + 400 * x / B, Y = y => 210 - 78 * y;
    const slider = document.getElementById("hero-n");

    function draw() {
        const n = Number(slider.value), h = B / n;
        let strips = "", sum = 0;
        for (let i = 0; i < n; i++) {
            const y = f(i * h);
            sum += h * y;
            strips += `<rect class="strip" x="${X(i * h)}" y="${Y(y)}" width="${400 / n}" height="${210 - Y(y)}"/>`;
        }
        let curve = "";
        for (let i = 0; i <= 120; i++) curve += (i ? "L" : "M") + X(B * i / 120) + " " + Y(f(B * i / 120));
        document.getElementById("hero-figure").innerHTML =
            strips + `<path class="curve" d="${curve}"/><path d="M8 210H432"/>`;
        document.getElementById("hero-count").value = n;
        document.getElementById("hero-error").textContent =
            "Area is off by " + (100 * Math.abs(sum - EXACT) / EXACT).toFixed(1) + "%";
    }

    slider.addEventListener("input", draw);
    draw();
})();
