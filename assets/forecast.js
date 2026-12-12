// Live "tomorrow's price" chart on the electricity card.
// Reads the newest forecast straight from the project's GitHub repo on every visit,
// so it stays current without rebuilding the site. If anything fails, the block stays hidden.
(function () {
  var box = document.querySelector(".live-forecast");
  if (!box) return;
  var SRC = "https://raw.githubusercontent.com/rose-ember-forge/Forecasting-Electricity-Prices-in-Stockholm/main/forecasts/latest.csv";
  var NS = "http://www.w3.org/2000/svg";

  function el(name, attrs) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  fetch(SRC, { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(function (text) {
      var rows = text.trim().split(/\r?\n/).slice(1).map(function (line) {
        var c = line.split(",");
        return { date: c[0], hour: +c[1], y: +c[2], lo: +c[3], hi: +c[4] };
      }).filter(function (d) { return !isNaN(d.y); });
      if (rows.length < 12) return;

      var W = 300, H = 84, padT = 6, padB = 14;
      var top = Math.max.apply(null, rows.map(function (d) { return d.hi; }));
      var bottom = Math.min.apply(null, rows.map(function (d) { return d.lo; }));
      var x = function (h) { return (h / 23) * W; };
      var y = function (v) { return padT + (1 - (v - bottom) / (top - bottom)) * (H - padT - padB); };

      var svg = el("svg", { viewBox: "0 0 " + W + " " + H, "aria-hidden": "true" });
      var band = rows.map(function (d) { return x(d.hour) + "," + y(d.hi); })
        .concat(rows.slice().reverse().map(function (d) { return x(d.hour) + "," + y(d.lo); }));
      svg.appendChild(el("polygon", { points: band.join(" "), class: "lf-band" }));
      svg.appendChild(el("polyline", { points: rows.map(function (d) { return x(d.hour) + "," + y(d.y); }).join(" "), class: "lf-line" }));
      [0, 6, 12, 18, 23].forEach(function (h) {
        var t = el("text", { x: x(h), y: H - 2, class: "lf-axis", "text-anchor": h === 0 ? "start" : h === 23 ? "end" : "middle" });
        t.textContent = String(h).padStart(2, "0");
        svg.appendChild(t);
      });
      var dot = el("circle", { r: 3, class: "lf-dot", visibility: "hidden" });
      svg.appendChild(dot);

      var day = new Date(rows[0].date + "T12:00:00");
      var label = day.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
      var mean = rows.reduce(function (s, d) { return s + d.y; }, 0) / rows.length;
      var peak = rows.reduce(function (a, d) { return d.y > a.y ? d : a; });
      var summary = "Average " + mean.toFixed(0) + " EUR/MWh, highest at " +
        String(peak.hour).padStart(2, "0") + ":00 (" + peak.y.toFixed(0) + ")";

      var head = document.createElement("div");
      head.className = "lf-head";
      var today = new Date(); today.setHours(0, 0, 0, 0);
      var fresh = new Date(rows[0].date + "T00:00:00") >= today;
      head.textContent = (fresh ? "Live forecast for " : "Latest forecast, for ") + label;
      var note = document.createElement("div");
      note.className = "lf-note";
      note.textContent = summary;

      // Hover or touch shows the hour under the pointer
      svg.addEventListener("pointermove", function (e) {
        var r = svg.getBoundingClientRect();
        var h = Math.max(0, Math.min(23, Math.round(((e.clientX - r.left) / r.width) * 23)));
        var d = rows.filter(function (row) { return row.hour === h; })[0];
        if (!d) return;
        dot.setAttribute("cx", x(d.hour)); dot.setAttribute("cy", y(d.y)); dot.setAttribute("visibility", "visible");
        note.textContent = String(h).padStart(2, "0") + ":00  " + d.y.toFixed(0) + " EUR/MWh (80% range " +
          d.lo.toFixed(0) + " to " + d.hi.toFixed(0) + ")";
      });
      svg.addEventListener("pointerleave", function () { dot.setAttribute("visibility", "hidden"); note.textContent = summary; });

      box.setAttribute("role", "img");
      box.setAttribute("aria-label", "Live forecast of the Stockholm electricity price for " + label + ". " + summary + ".");
      box.append(head, svg, note);
      box.hidden = false;
    })
    .catch(function () { /* stay hidden */ });
})();
