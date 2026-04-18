/* eslint-disable no-use-before-define */
(() => {
  const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

  /** @type {{id:string,date:string,value:number,description:string,category:string}[]} */
  const transactions = [
    { id: "t01", date: "2026-04-02", value: 128.9, description: "Supermercado Pão & Cia", category: "Mercado" },
    { id: "t02", date: "2026-04-03", value: 39.9, description: "Spotify", category: "Assinaturas" },
    { id: "t03", date: "2026-04-03", value: 62.5, description: "Farmácia São João", category: "Saúde" },
    { id: "t04", date: "2026-04-04", value: 19.9, description: "iFood - taxa", category: "Alimentação" },
    { id: "t05", date: "2026-04-05", value: 78.0, description: "Uber", category: "Transporte" },
    { id: "t06", date: "2026-04-06", value: 249.0, description: "Tênis (Loja Esportiva)", category: "Compras" },
    { id: "t07", date: "2026-04-07", value: 32.4, description: "Padaria Central", category: "Alimentação" },
    { id: "t08", date: "2026-04-08", value: 119.9, description: "Internet Fibra", category: "Contas" },
    { id: "t09", date: "2026-04-08", value: 22.75, description: "Café do Ponto", category: "Alimentação" },
    { id: "t10", date: "2026-04-09", value: 89.0, description: "Cinema", category: "Lazer" },
    { id: "t11", date: "2026-04-10", value: 45.0, description: "Estacionamento", category: "Transporte" },
    { id: "t12", date: "2026-04-11", value: 310.2, description: "Mercado (compra do mês)", category: "Mercado" },
    { id: "t13", date: "2026-04-12", value: 59.9, description: "Netflix", category: "Assinaturas" },
    { id: "t14", date: "2026-04-12", value: 27.9, description: "Livro (eBook)", category: "Educação" },
    { id: "t15", date: "2026-04-13", value: 15.5, description: "Bicicletário", category: "Transporte" },
    { id: "t16", date: "2026-04-14", value: 112.3, description: "Restaurante", category: "Alimentação" },
    { id: "t17", date: "2026-04-15", value: 36.8, description: "Pet Shop", category: "Casa" },
    { id: "t18", date: "2026-04-16", value: 74.9, description: "Curso (plataforma online)", category: "Educação" },
    { id: "t19", date: "2026-04-17", value: 142.1, description: "Home center (reparos)", category: "Casa" },
    { id: "t20", date: "2026-04-18", value: 24.9, description: "Apple iCloud", category: "Assinaturas" },
  ];

  const categoryTone = {
    Mercado: "green",
    Alimentação: "amber",
    Transporte: "blue",
    Assinaturas: "slate",
    Compras: "pink",
    Contas: "slate",
    Lazer: "pink",
    Saúde: "green",
    Educação: "blue",
    Casa: "amber",
  };

  const state = {
    category: /** @type {string|null} */ (null),
    search: "",
    sort: { key: "date", dir: "desc" }, // desc newest first
  };

  // Elements
  const el = {
    kpiTotal: byId("kpiTotal"),
    kpiCount: byId("kpiCount"),
    kpiAvg: byId("kpiAvg"),
    kpiTotalHint: byId("kpiTotalHint"),
    kpiCountHint: byId("kpiCountHint"),
    kpiAvgHint: byId("kpiAvgHint"),
    txBody: byId("txBody"),
    empty: byId("emptyState"),
    tableWrap: byId("tableWrap"),
    tableSub: byId("tableSub"),
    searchInput: byId("searchInput"),
    btnClear: byId("btnClear"),
    chipCategory: byId("chipCategory"),
    chipSearch: byId("chipSearch"),
    pillBar: byId("pillBar"),
    pillLine: byId("pillLine"),
    toast: byId("toast"),
    sortDate: byId("sortDate"),
    sortValue: byId("sortValue"),
  };

  // Charts
  const chartColors = {
    green: "#0ea371",
    green2: "#0b7a57",
    line: "rgba(14,163,113,.35)",
    grid: "rgba(15,23,42,.08)",
    text: "rgba(15,23,42,.78)",
    muted: "rgba(15,23,42,.52)",
  };

  const barCtx = /** @type {HTMLCanvasElement} */ (byId("barChart")).getContext("2d");
  const lineCtx = /** @type {HTMLCanvasElement} */ (byId("lineChart")).getContext("2d");

  const barChart = new Chart(barCtx, barConfig([]));
  const lineChart = new Chart(lineCtx, lineConfig([], []));

  // Init UI bindings
  bind();
  renderAll({ motion: false });

  function bind() {
    el.searchInput.addEventListener("input", debounce((e) => {
      state.search = String(e.target.value || "").trim();
      renderAll({ motion: true, toast: false });
    }, 140));

    el.btnClear.addEventListener("click", () => {
      const hadFilters = Boolean(state.category || state.search);
      state.category = null;
      state.search = "";
      el.searchInput.value = "";
      renderAll({ motion: true, toast: hadFilters });
      if (hadFilters) toast("Filtros limpos");
    });

    el.chipCategory.addEventListener("click", () => {
      state.category = null;
      renderAll({ motion: true, toast: true });
      toast("Filtro de categoria removido");
    });
    el.chipSearch.addEventListener("click", () => {
      state.search = "";
      el.searchInput.value = "";
      renderAll({ motion: true, toast: true });
      toast("Busca removida");
    });

    el.chipCategory.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") el.chipCategory.click();
    });
    el.chipSearch.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") el.chipSearch.click();
    });

    // Sort
    el.sortDate.addEventListener("click", () => setSort("date"));
    el.sortValue.addEventListener("click", () => setSort("value"));

    // Bar click -> filter
    /** @type {(event: MouseEvent) => void} */
    const onBarClick = (event) => {
      const points = barChart.getElementsAtEventForMode(event, "nearest", { intersect: true }, true);
      if (!points.length) return;
      const idx = points[0].index;
      const category = String(barChart.data.labels?.[idx] || "");
      if (!category) return;
      state.category = state.category === category ? null : category;
      renderAll({ motion: true, toast: true });
      toast(state.category ? `Filtrando: ${state.category}` : "Filtro removido");
    };
    barChart.canvas.addEventListener("click", onBarClick);
  }

  function setSort(key) {
    if (state.sort.key === key) {
      state.sort.dir = state.sort.dir === "asc" ? "desc" : "asc";
    } else {
      state.sort.key = key;
      state.sort.dir = key === "date" ? "desc" : "desc";
    }
    renderAll({ motion: true, toast: false });
  }

  function renderAll({ motion, toast: shouldToast = false }) {
    const filtered = applyFilters(transactions, state);
    renderKpis(filtered);
    renderChips();
    renderBarChart(filtered);
    renderLineChart(filtered);
    renderTable(filtered, { motion });
    renderSortButtons();
    renderPills();

    if (shouldToast) {
      const parts = [];
      if (state.category) parts.push(`Categoria: ${state.category}`);
      if (state.search) parts.push(`Busca: "${state.search}"`);
      toast(parts.length ? parts.join(" • ") : "Sem filtros");
    }
  }

  function applyFilters(items, s) {
    let out = items.slice();
    if (s.category) out = out.filter((t) => t.category === s.category);
    if (s.search) {
      const q = normalize(s.search);
      out = out.filter((t) => {
        const hay = normalize(`${t.description} ${t.category} ${t.date} ${t.value}`);
        return hay.includes(q);
      });
    }
    out.sort((a, b) => {
      const dir = s.sort.dir === "asc" ? 1 : -1;
      if (s.sort.key === "value") return (a.value - b.value) * dir;
      // date
      return (a.date.localeCompare(b.date)) * dir;
    });
    return out;
  }

  function renderKpis(items) {
    const total = items.reduce((acc, t) => acc + t.value, 0);
    const count = items.length;
    const avg = count ? total / count : 0;

    el.kpiTotal.textContent = brl.format(total);
    el.kpiCount.textContent = String(count);
    el.kpiAvg.textContent = brl.format(avg);

    // Small meta hints (friendly + deterministic)
    el.kpiTotalHint.textContent = state.category
      ? `Soma em ${state.category}`
      : "Soma de todas as categorias";
    el.kpiCountHint.textContent = state.search ? "Resultados da busca" : "Quantidade de transações";
    el.kpiAvgHint.textContent = count ? `Base: ${count} lançamentos` : "Sem lançamentos no filtro atual";
  }

  function renderChips() {
    if (state.category) {
      el.chipCategory.textContent = `Categoria: ${state.category}`;
      el.chipCategory.classList.remove("is-hidden");
    } else {
      el.chipCategory.classList.add("is-hidden");
    }
    if (state.search) {
      el.chipSearch.textContent = `Busca: "${state.search}"`;
      el.chipSearch.classList.remove("is-hidden");
    } else {
      el.chipSearch.classList.add("is-hidden");
    }
  }

  function renderPills() {
    el.pillBar.textContent = state.category ? `Filtro: ${state.category}` : "Sem filtro";
    el.pillLine.textContent = state.category ? `Categoria: ${state.category}` : "Últimos 30 dias";
  }

  function renderBarChart(items) {
    const sums = sumByCategory(items.length ? items : transactions, state.search ? null : null);
    const labels = Object.keys(sums);
    const values = labels.map((k) => sums[k]);

    barChart.data.labels = labels;
    barChart.data.datasets[0].data = values;

    // Highlight selection like "Power BI"
    const bg = labels.map((cat) =>
      state.category && cat !== state.category ? "rgba(15,23,42,.14)" : "rgba(14,163,113,.92)",
    );
    const border = labels.map((cat) =>
      state.category && cat !== state.category ? "rgba(15,23,42,.10)" : "rgba(11,122,87,.95)",
    );
    barChart.data.datasets[0].backgroundColor = bg;
    barChart.data.datasets[0].borderColor = border;

    barChart.update();
  }

  function sumByCategory(items) {
    const map = Object.create(null);
    for (const t of items) map[t.category] = (map[t.category] || 0) + t.value;
    const ordered = Object.entries(map).sort((a, b) => b[1] - a[1]);
    return Object.fromEntries(ordered);
  }

  function renderLineChart(items) {
    // Build daily totals from filtered items; keep dates sorted asc
    const daily = Object.create(null);
    for (const t of items) daily[t.date] = (daily[t.date] || 0) + t.value;
    const dates = Object.keys(daily).sort((a, b) => a.localeCompare(b));
    const values = dates.map((d) => daily[d]);

    const labels = dates.map((d) => formatDateShort(d));
    lineChart.data.labels = labels;
    lineChart.data.datasets[0].data = values;
    lineChart.update();
  }

  function renderTable(items, { motion }) {
    el.tableSub.textContent = `${items.length} ${items.length === 1 ? "linha" : "linhas"} (de ${transactions.length})`;
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (motion && !prefersReduced) animateOutIn(el.tableWrap, () => paintRows(items));
    else paintRows(items);

    el.empty.classList.toggle("is-hidden", items.length !== 0);
  }

  function paintRows(items) {
    el.txBody.innerHTML = "";
    for (const t of items) {
      const tr = document.createElement("tr");
      tr.dataset.id = t.id;

      const tdDate = document.createElement("td");
      tdDate.textContent = formatDate(t.date);
      tdDate.setAttribute("data-label", "Data");

      const tdValue = document.createElement("td");
      tdValue.textContent = brl.format(t.value);
      tdValue.className = "ta-r";
      tdValue.setAttribute("data-label", "Valor");

      const tdDesc = document.createElement("td");
      tdDesc.textContent = t.description;
      tdDesc.setAttribute("data-label", "Descrição");

      const tdCat = document.createElement("td");
      tdCat.setAttribute("data-label", "Categoria");
      const span = document.createElement("span");
      span.className = "tag";
      span.textContent = t.category;
      span.dataset.tone = categoryTone[t.category] || "slate";
      tdCat.appendChild(span);

      tr.append(tdDate, tdValue, tdDesc, tdCat);
      el.txBody.appendChild(tr);
    }
  }

  function renderSortButtons() {
    const dateActive = state.sort.key === "date";
    const valueActive = state.sort.key === "value";
    el.sortDate.classList.toggle("is-active", dateActive);
    el.sortValue.classList.toggle("is-active", valueActive);
    el.sortDate.textContent = `Ordenar: Data ${dateActive ? arrow(state.sort.dir) : ""}`.trim();
    el.sortValue.textContent = `Ordenar: Valor ${valueActive ? arrow(state.sort.dir) : ""}`.trim();
  }

  function arrow(dir) {
    return dir === "asc" ? "↑" : "↓";
  }

  function barConfig(labels) {
    return {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Total por categoria",
            data: [],
            borderWidth: 1,
            borderRadius: 12,
            barThickness: 14,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: "y",
        animation: {
          duration: 650,
          easing: "easeOutQuart",
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${brl.format(Number(ctx.raw || 0))}`,
            },
          },
        },
        scales: {
          x: {
            grid: { color: chartColors.grid },
            ticks: {
              color: chartColors.muted,
              callback: (v) => brl.format(Number(v)),
              maxTicksLimit: 6,
            },
            border: { display: false },
          },
          y: {
            grid: { display: false },
            ticks: { color: chartColors.text },
            border: { display: false },
          },
        },
      },
    };
  }

  function lineConfig(labels, data) {
    return {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Gastos por dia",
            data,
            tension: 0.38,
            borderColor: chartColors.green,
            backgroundColor: chartColors.line,
            fill: true,
            pointRadius: 3,
            pointHoverRadius: 6,
            pointBorderWidth: 2,
            pointBackgroundColor: "#ffffff",
            pointBorderColor: chartColors.green,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 650,
          easing: "easeOutQuart",
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${brl.format(Number(ctx.raw || 0))}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: chartColors.muted, maxTicksLimit: 8 },
            border: { display: false },
          },
          y: {
            grid: { color: chartColors.grid },
            ticks: {
              color: chartColors.muted,
              callback: (v) => brl.format(Number(v)),
              maxTicksLimit: 6,
            },
            border: { display: false },
          },
        },
      },
    };
  }

  function animateOutIn(container, paint) {
    const animOut = container.animate(
      [
        { opacity: 1, transform: "translateY(0px)" },
        { opacity: 0.3, transform: "translateY(6px)" },
      ],
      { duration: 140, easing: "cubic-bezier(.2,.8,.2,1)" },
    );
    animOut.onfinish = () => {
      paint();
      container.animate(
        [
          { opacity: 0.3, transform: "translateY(-3px)" },
          { opacity: 1, transform: "translateY(0px)" },
        ],
        { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    };
  }

  function toast(message) {
    if (!message) return;
    el.toast.textContent = message;
    el.toast.classList.remove("is-hidden");
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (!prefersReduced) {
      el.toast.animate(
        [
          { opacity: 0, transform: "translateX(-50%) translateY(10px)" },
          { opacity: 1, transform: "translateX(-50%) translateY(0px)" },
        ],
        { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    }
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.toast.classList.add("is-hidden"), 2200);
  }
  toast._t = 0;

  function byId(id) {
    const node = document.getElementById(id);
    if (!node) throw new Error(`Elemento não encontrado: #${id}`);
    return node;
  }

  function normalize(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "");
  }

  function formatDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  }

  function formatDateShort(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
  }

  function debounce(fn, wait) {
    let t = 0;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }
})();

