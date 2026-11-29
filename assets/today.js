(window.PAGES ||= {})["index.html"] = async () => {
  try {
    const { status, rows } = await loadData();
    const el = id => document.getElementById(id);
    el("run-time").textContent = new Date(Date.parse(status.run_time) - 6 * 3600000).toISOString().slice(0, 16).replace("T", " ") + " UTC-6";
    el("n-days").textContent = status.days_with_success;
    el("n-items").textContent = status.items;
    el("about-n").textContent = status.items;
    el("n-new").textContent = status.new_today;
    el("n-gone").textContent = status.gone_today;

    el("sources").innerHTML = status.sources.map(s =>
      `<tr><td><strong>${esc(s.name)}</strong> <span class="sub">(Discogs API, JSON)</span></td><td class="num">${s.count}</td>` +
      `<td><span class="${s.ok ? "ok" : "fail"}" role="img" aria-label="${s.ok ? "Loaded" : "Failed"}" title="${s.ok ? "Loaded" : "Failed"}">${s.ok ? "✓" : "✗"}</span></td></tr>`).join("");

    const all = dates(rows);
    if (!all.length) { el("moves").innerHTML = '<li class="empty">No data yet.</li>'; return; }
    const latest = all[all.length - 1];
    const diff = compareDays(rows, latest);
    const byId = new Map(rows.filter(r => r.date === latest).map(r => [r.item_id, r]));

    el("move-note").textContent = diff.previous
      ? `Compared with ${diff.previous}. A move is the percent change in the lowest asking price; the five biggest are listed, up or down.`
      : "This is the first run with data, so there is nothing to compare yet.";
    el("moves").innerHTML = diff.moves.length ? diff.moves.map(m =>
      `<li><div class="itemcell grow">${sleeve(byId.get(m.id))}<div class="grow"><strong>${L(m.item)}</strong><div class="sub">${fmtVal("lowest_price", m.old)} to ${fmtVal("lowest_price", m.now)} · ` +
      `copies for sale ${m.oldSale ?? "-"} to ${m.newSale ?? "-"}</div></div></div>` +
      `<span class="${m.pct > 0 ? "up" : "down"}">${fmtPct(m.pct)}</span></li>`).join("")
      : `<li class="empty">${diff.previous ? "No record's lowest price moved." : "Nothing to show yet."}</li>`;

    el("risers").innerHTML = ["daily", "week", "month", "year", "decade"].map(k => {
      const g = collectorGains(windowRows(rows, k));
      const label = `<td><strong>${WINDOWS[k].label}</strong><div class="sub">${WINDOWS[k].text}</div></td>`;
      if (!g.length) return `<tr>${label}<td class="sub" colspan="3">Not enough history yet (needs two runs in the period).</td></tr>`;
      const top = g[0];
      return `<tr>${label}<td class="name"><div class="itemcell">${sleeve(byId.get(top.id))}<strong>${L(top.item)}</strong></div></td>` +
        `<td class="num up">${top.gain > 0 ? "+" : ""}${top.gain.toLocaleString("en-US")}</td><td class="sub">${top.fromDate} to ${top.toDate}</td></tr>`;
    }).join("");

    el("latest-note").textContent = `Values from the run on ${latest}.`;
    const today = rows.filter(r => r.date === latest).sort((a, b) => (b.lowest_price ?? -1) - (a.lowest_price ?? -1));
    // a value with its change since the previous run underneath ("-" when either day has no value)
    const cell = (r, old, col) => {
      const d = old && old[col] !== null && r[col] !== null ? Math.round((r[col] - old[col]) * 100) / 100 : null;
      const cls = !d ? "flat" : d > 0 ? "up" : "down";
      const text = d === null ? "-" : (d > 0 ? "+" : "") + (col === "rating" ? d.toFixed(2) : d.toLocaleString("en-US"));
      return `<td class="num">${fmtVal(col, r[col])}<div class="delta ${cls}">${text}</div></td>`;
    };
    el("latest").innerHTML = today.map(r => {
      const old = diff.before.get(r.item_id);
      const pct = old ? pctChange(old.lowest_price, r.lowest_price) : null;
      const cls = pct === null || Math.abs(pct) < 0.05 ? "flat" : pct > 0 ? "up" : "down";
      return `<tr><td class="name"><div class="itemcell">${sleeve(r)}<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.item)}</a>` +
        `<button type="button" class="play" data-play="${esc(r.item_id)}" title="Play this album's most popular song" aria-label="Play a song from ${esc(r.item)}">&#9654;</button></div></td>` +
        `<td class="num">${fmtVal("lowest_price", r.lowest_price)}</td><td class="num ${cls}">${fmtPct(pct)}</td>` +
        ["num_for_sale", "have", "want", "rating", "rating_votes"].map(c => cell(r, old, c)).join("") + "</tr>";
    }).join("");
  } catch (err) { showError(err); }
};
