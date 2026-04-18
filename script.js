/* eslint-disable no-use-before-define */
(() => {
  const DATA_URL = "./fatura_categorizada.csv";
  const LS_FULL = "cc-dashboard-fatura-csv-v1";
  const THEME_KEY = "cc-dashboard-theme-v1";

  const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

  /** @typedef {{id:string,date:string,value:number,description:string,category:string,card:string,purchaser:string}} Tx */

  /** @type {Tx[]} */
  let transactions = [];

  const CARD_LABEL = {
    principal: "Cartão principal",
    adicional: "Cartão adicional",
  };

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
    Vestuário: "pink",
    Beleza: "pink",
    Viagens: "blue",
    Supermercado: "green",
    "Casa e Reforma": "amber",
    Transferências: "slate",
    "Móveis e Decoração": "blue",
    "Compras Online": "pink",
    Farmácia: "green",
    Pet: "amber",
    Combustível: "slate",
    Livros: "blue",
    "Contas e Utilidades": "slate",
  };

  const state = {
    category: /** @type {string|null} */ (null),
    search: "",
    sort: { key: "date", dir: "desc" },
  };

  const el = {
    kpiTotal: byId("kpiTotal"),
    kpiCount: byId("kpiCount"),
    kpiAvg: byId("kpiAvg"),
    kpiTotalHint: byId("kpiTotalHint"),
    kpiCountHint: byId("kpiCountHint"),
    kpiAvgHint: byId("kpiAvgHint"),
    cardSplit: byId("cardSplit"),
    txBody: byId("txBody"),
    empty: byId("emptyState"),
    tableWrap: byId("tableWrap"),
    tableSub: byId("tableSub"),
    searchInput: byId("searchInput"),
    btnClear: byId("btnClear"),
    btnReloadFile: byId("btnReloadFile"),
    chipCategory: byId("chipCategory"),
    chipSearch: byId("chipSearch"),
    pillBar: byId("pillBar"),
    pillLine: byId("pillLine"),
    toast: byId("toast"),
    sortDate: byId("sortDate"),
    sortValue: byId("sortValue"),
    themeLight: byId("themeLight"),
    themeDark: byId("themeDark"),
    btnNewTx: byId("btnNewTx"),
    modalNewTx: byId("modalNewTx"),
    modalBackdrop: byId("modalNewTxBackdrop"),
    modalClose: byId("modalNewTxClose"),
    modalCancel: byId("modalNewTxCancel"),
    formNewTx: byId("formNewTx"),
    categoryList: byId("categoryList"),
  };

  const barCtx = /** @type {HTMLCanvasElement} */ (byId("barChart")).getContext("2d");
  const lineCtx = /** @type {HTMLCanvasElement} */ (byId("lineChart")).getContext("2d");

  const barChart = new Chart(barCtx, barConfig([], [], getChartPalette()));
  const lineChart = new Chart(lineCtx, lineConfig([], [], getChartPalette()));

  initTheme();
  bind();
  void bootstrapData({ toast: true });

  /** @param {{toast?:boolean}} [opts] */
  async function bootstrapData(opts = {}) {
    const showToast = opts.toast !== false;
    try {
      await loadTransactions();
      fillCategoryDatalist();
      renderAll({ motion: false });
      if (showToast) toast("Dados carregados");
    } catch (e) {
      transactions = [];
      renderAll({ motion: false });
      if (showToast) {
        toast("Não foi possível carregar fatura_categorizada.csv. Use um servidor local ou verifique o arquivo.");
      }
    }
  }

  async function loadTransactions() {
    const cached = localStorage.getItem(LS_FULL);
    if (cached && cached.trim()) {
      transactions = parseFaturaCsv(cached);
      if (transactions.length) return;
    }

    const res = await fetch(`${DATA_URL}?v=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error("fetch failed");
    const text = await res.text();
    transactions = parseFaturaCsv(text);
    if (!transactions.length) throw new Error("empty parse");
  }

  function persistFullCopy() {
    const csv = serializeFaturaCsv(transactions);
    localStorage.setItem(LS_FULL, csv);
  }

  function bind() {
    el.searchInput.addEventListener(
      "input",
      debounce((e) => {
        state.search = String(e.target.value || "").trim();
        renderAll({ motion: true, toast: false });
      }, 140),
    );

    el.btnClear.addEventListener("click", () => {
      const hadFilters = Boolean(state.category || state.search);
      state.category = null;
      state.search = "";
      el.searchInput.value = "";
      renderAll({ motion: true, toast: hadFilters });
      if (hadFilters) toast("Filtros limpos");
    });

    el.btnReloadFile.addEventListener("click", async () => {
      localStorage.removeItem(LS_FULL);
      await bootstrapData({ toast: false });
      toast("fatura_categorizada.csv recarregado (cópia local ignorada).");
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

    el.sortDate.addEventListener("click", () => setSort("date"));
    el.sortValue.addEventListener("click", () => setSort("value"));

    barChart.canvas.addEventListener("click", (event) => {
      const points = barChart.getElementsAtEventForMode(event, "nearest", { intersect: true }, true);
      if (!points.length) return;
      const idx = points[0].index;
      const category = String(barChart.data.labels?.[idx] || "");
      if (!category) return;
      state.category = state.category === category ? null : category;
      renderAll({ motion: true, toast: true });
      toast(state.category ? `Filtrando: ${state.category}` : "Filtro removido");
    });

    el.themeLight.addEventListener("click", () => setTheme("light"));
    el.themeDark.addEventListener("click", () => setTheme("dark"));

    el.btnNewTx.addEventListener("click", openModal);
    el.modalBackdrop.addEventListener("click", closeModal);
    el.modalClose.addEventListener("click", closeModal);
    el.modalCancel.addEventListener("click", closeModal);
    el.formNewTx.addEventListener("submit", onSubmitNewTx);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !el.modalNewTx.classList.contains("is-hidden")) closeModal();
    });
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)")?.matches;
    const theme = saved === "dark" || saved === "light" ? saved : prefersDark ? "dark" : "light";
    setTheme(theme, { silent: true });
  }

  /** @param {"light"|"dark"} theme */
  function setTheme(theme, opts = {}) {
    const silent = Boolean(opts.silent);
    document.body.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);

    el.themeLight.classList.toggle("themeToggle__btn--active", theme === "light");
    el.themeDark.classList.toggle("themeToggle__btn--active", theme === "dark");
    el.themeLight.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
    el.themeDark.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");

    applyChartTheme();
    if (!silent) toast(theme === "dark" ? "Modo escuro" : "Modo claro");
  }

  function getChartPalette() {
    const dark = document.body.dataset.theme === "dark";
    return {
      green: "#0ea371",
      green2: "#0b7a57",
      line: dark ? "rgba(14,163,113,.22)" : "rgba(14,163,113,.35)",
      grid: dark ? "rgba(148,163,184,.14)" : "rgba(15,23,42,.08)",
      text: dark ? "rgba(231,237,245,.86)" : "rgba(15,23,42,.78)",
      muted: dark ? "rgba(148,163,184,.72)" : "rgba(15,23,42,.52)",
      barDim: dark ? "rgba(148,163,184,.18)" : "rgba(15,23,42,.14)",
      barBorderDim: dark ? "rgba(148,163,184,.12)" : "rgba(15,23,42,.10)",
      pointFill: dark ? "#111c2e" : "#ffffff",
    };
  }

  function applyChartTheme() {
    const p = getChartPalette();
    if (barChart.options?.scales?.x?.grid) barChart.options.scales.x.grid.color = p.grid;
    if (barChart.options?.scales?.x?.ticks) barChart.options.scales.x.ticks.color = p.muted;
    if (barChart.options?.scales?.y?.ticks) barChart.options.scales.y.ticks.color = p.text;
    if (lineChart.options?.scales?.x?.ticks) lineChart.options.scales.x.ticks.color = p.muted;
    if (lineChart.options?.scales?.y?.grid) lineChart.options.scales.y.grid.color = p.grid;
    if (lineChart.options?.scales?.y?.ticks) lineChart.options.scales.y.ticks.color = p.muted;
    if (lineChart.data.datasets[0]) {
      lineChart.data.datasets[0].borderColor = p.green;
      lineChart.data.datasets[0].backgroundColor = p.line;
      lineChart.data.datasets[0].pointBackgroundColor = p.pointFill;
      lineChart.data.datasets[0].pointBorderColor = p.green;
    }
    const filtered = applyFilters(transactions, state);
    renderBarChart(filtered);
    renderLineChart(filtered);
  }

  function openModal() {
    el.modalNewTx.classList.remove("is-hidden");
    const form = el.formNewTx;
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    /** @type {HTMLInputElement} */ (form.elements.namedItem("date")).value = iso;
    /** @type {HTMLInputElement} */ (form.elements.namedItem("value")).value = "";
    /** @type {HTMLInputElement} */ (form.elements.namedItem("description")).value = "";
    /** @type {HTMLInputElement} */ (form.elements.namedItem("category")).value = "";
    /** @type {HTMLSelectElement} */ (form.elements.namedItem("card")).value = "principal";
    /** @type {HTMLInputElement} */ (form.elements.namedItem("purchaser")).value = "";
    /** @type {HTMLInputElement} */ (form.elements.namedItem("description")).focus();
  }

  function closeModal() {
    el.modalNewTx.classList.add("is-hidden");
  }

  /** @param {SubmitEvent} e */
  async function onSubmitNewTx(e) {
    e.preventDefault();
    const form = el.formNewTx;
    const date = String(/** @type {HTMLInputElement} */ (form.elements.namedItem("date")).value);
    const value = Number(/** @type {HTMLInputElement} */ (form.elements.namedItem("value")).value);
    const description = String(/** @type {HTMLInputElement} */ (form.elements.namedItem("description")).value).trim();
    const category = String(/** @type {HTMLInputElement} */ (form.elements.namedItem("category")).value).trim();
    const card = String(/** @type {HTMLSelectElement} */ (form.elements.namedItem("card")).value);
    const purchaser = String(/** @type {HTMLInputElement} */ (form.elements.namedItem("purchaser")).value).trim();

    if (!date || !Number.isFinite(value) || value < 0 || !description || !category || !purchaser) {
      toast("Preencha todos os campos corretamente");
      return;
    }
    if (card !== "principal" && card !== "adicional") {
      toast("Cartão inválido");
      return;
    }
    const id = `n${Date.now()}`;
    transactions.push({ id, date, value, description, category, card, purchaser });
    persistFullCopy();
    fillCategoryDatalist();
    renderAll({ motion: true, toast: false });
    closeModal();

    const csv = serializeFaturaCsv(transactions);
    downloadTextFile("fatura_categorizada.csv", csv);
    const alsoSave = Boolean(/** @type {HTMLInputElement} */ (form.elements.namedItem("alsoSave"))?.checked);
    let wroteDisk = false;
    if (alsoSave) wroteDisk = await tryWriteWithFilePicker(csv);

    const msg =
      "Lançamento adicionado. Baixamos o fatura_categorizada.csv atualizado — substitua o arquivo na pasta do projeto." +
      (wroteDisk ? " Também gravado no local escolhido." : "");
    toast(msg);
  }

  /** @returns {Promise<boolean>} */
  async function tryWriteWithFilePicker(csv) {
    const picker = window.showSaveFilePicker;
    if (typeof picker !== "function") return false;
    try {
      const handle = await picker({
        suggestedName: "fatura_categorizada.csv",
        types: [{ description: "CSV", accept: { "text/csv": [".csv"] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      await writable.close();
      return true;
    } catch {
      return false;
    }
  }

  function downloadTextFile(filename, text) {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  }

  function fillCategoryDatalist() {
    el.categoryList.innerHTML = "";
    const set = new Set(transactions.map((t) => t.category).filter(Boolean));
    for (const c of [...set].sort((a, b) => a.localeCompare(b))) {
      const opt = document.createElement("option");
      opt.value = c;
      el.categoryList.appendChild(opt);
    }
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
    renderCardSplit(filtered);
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

  /** @param {Tx[]} items */
  /** @param {typeof state} s */
  function applyFilters(items, s) {
    let out = items.slice();
    if (s.category) out = out.filter((t) => t.category === s.category);
    if (s.search) {
      const q = normalize(s.search);
      out = out.filter((t) => {
        const hay = normalize(
          `${t.description} ${t.category} ${t.date} ${t.value} ${CARD_LABEL[t.card] || t.card} ${t.purchaser}`,
        );
        return hay.includes(q);
      });
    }
    out.sort((a, b) => {
      const dir = s.sort.dir === "asc" ? 1 : -1;
      if (s.sort.key === "value") return (a.value - b.value) * dir;
      return a.date.localeCompare(b.date) * dir;
    });
    return out;
  }

  /** @param {Tx[]} items */
  function renderKpis(items) {
    const total = items.reduce((acc, t) => acc + t.value, 0);
    const count = items.length;
    const avg = count ? total / count : 0;

    el.kpiTotal.textContent = brl.format(total);
    el.kpiCount.textContent = String(count);
    el.kpiAvg.textContent = brl.format(avg);

    el.kpiTotalHint.textContent = state.category ? `Soma em ${state.category}` : "Soma de todas as categorias";
    el.kpiCountHint.textContent = state.search ? "Resultados da busca" : "Quantidade de transações";
    el.kpiAvgHint.textContent = count ? `Base: ${count} lançamentos` : "Sem lançamentos no filtro atual";
  }

  /** @param {Tx[]} items */
  function renderCardSplit(items) {
    let p = 0;
    let a = 0;
    for (const t of items) {
      if (t.card === "adicional") a += t.value;
      else p += t.value;
    }
    el.cardSplit.innerHTML = "";
    const mk = (label, val) => {
      const span = document.createElement("span");
      span.innerHTML = `<strong>${label}:</strong> ${brl.format(val)}`;
      return span;
    };
    el.cardSplit.appendChild(mk("Principal", p));
    const sep = document.createElement("span");
    sep.className = "cardSplit__sep";
    sep.textContent = "•";
    el.cardSplit.appendChild(sep);
    el.cardSplit.appendChild(mk("Adicional", a));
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

  /** @param {Tx[]} items */
  function renderBarChart(items) {
    const base = items.length ? items : transactions;
    const sums = sumByCategory(base);
    const labels = Object.keys(sums);
    const values = labels.map((k) => sums[k]);
    const p = getChartPalette();

    barChart.data.labels = labels;
    barChart.data.datasets[0].data = values;

    const bg = labels.map((cat) =>
      state.category && cat !== state.category ? p.barDim : "rgba(14,163,113,.92)",
    );
    const border = labels.map((cat) =>
      state.category && cat !== state.category ? p.barBorderDim : "rgba(11,122,87,.95)",
    );
    barChart.data.datasets[0].backgroundColor = bg;
    barChart.data.datasets[0].borderColor = border;

    barChart.update();
  }

  /** @param {Tx[]} items */
  function sumByCategory(items) {
    const map = Object.create(null);
    for (const t of items) map[t.category] = (map[t.category] || 0) + t.value;
    const ordered = Object.entries(map).sort((a, b) => b[1] - a[1]);
    return Object.fromEntries(ordered);
  }

  /** @param {Tx[]} items */
  function renderLineChart(items) {
    const daily = Object.create(null);
    for (const t of items) daily[t.date] = (daily[t.date] || 0) + t.value;
    const dates = Object.keys(daily).sort((a, b) => a.localeCompare(b));
    const values = dates.map((d) => daily[d]);

    lineChart.data.labels = dates.map((d) => formatDateShort(d));
    lineChart.data.datasets[0].data = values;
    lineChart.update();
  }

  /** @param {Tx[]} items */
  function renderTable(items, { motion }) {
    el.tableSub.textContent = `${items.length} ${items.length === 1 ? "linha" : "linhas"} (de ${transactions.length})`;
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (motion && !prefersReduced) animateOutIn(el.tableWrap, () => paintRows(items));
    else paintRows(items);

    el.empty.classList.toggle("is-hidden", items.length !== 0);
  }

  /** @param {Tx[]} items */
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
      const spanCat = document.createElement("span");
      spanCat.className = "tag";
      spanCat.textContent = t.category;
      spanCat.dataset.tone = categoryTone[t.category] || "slate";
      tdCat.appendChild(spanCat);

      const tdCard = document.createElement("td");
      tdCard.setAttribute("data-label", "Cartão");
      const spanCard = document.createElement("span");
      spanCard.className = "tag";
      spanCard.dataset.tone = t.card === "adicional" ? "blue" : "green";
      spanCard.textContent = CARD_LABEL[t.card] || t.card;
      tdCard.appendChild(spanCard);

      const tdBuyer = document.createElement("td");
      tdBuyer.textContent = t.purchaser;
      tdBuyer.setAttribute("data-label", "Comprador");

      tr.append(tdDate, tdValue, tdDesc, tdCat, tdCard, tdBuyer);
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

  /** @param {string[]} labels @param {number[]} data @param {ReturnType<typeof getChartPalette>} p */
  function barConfig(labels, data, p) {
    return {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Total por categoria",
            data,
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
            grid: { color: p.grid },
            ticks: {
              color: p.muted,
              callback: (v) => brl.format(Number(v)),
              maxTicksLimit: 6,
            },
            border: { display: false },
          },
          y: {
            grid: { display: false },
            ticks: { color: p.text },
            border: { display: false },
          },
        },
      },
    };
  }

  /** @param {string[]} labels @param {number[]} data @param {ReturnType<typeof getChartPalette>} p */
  function lineConfig(labels, data, p) {
    return {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Gastos por dia",
            data,
            tension: 0.38,
            borderColor: p.green,
            backgroundColor: p.line,
            fill: true,
            pointRadius: 3,
            pointHoverRadius: 6,
            pointBorderWidth: 2,
            pointBackgroundColor: p.pointFill,
            pointBorderColor: p.green,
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
            ticks: { color: p.muted, maxTicksLimit: 8 },
            border: { display: false },
          },
          y: {
            grid: { color: p.grid },
            ticks: {
              color: p.muted,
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

  /** @param {string} line */
  function parseCsvLine(line) {
    const out = [];
    let cur = "";
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        q = !q;
        continue;
      }
      if (c === "," && !q) {
        out.push(cur);
        cur = "";
        continue;
      }
      cur += c;
    }
    out.push(cur);
    return out;
  }

  /** @param {string} s */
  function parseValorBR(s) {
    const t = String(s)
      .trim()
      .replace(/"/g, "")
      .replace(/\s/g, "");
    if (!t) return NaN;
    const normalized = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/\./g, "");
    return Number(normalized);
  }

  /** @param {string} s */
  function parseDataToIso(s) {
    const t = String(s).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
    const m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return "";
    const [, dd, mm, yyyy] = m;
    return `${yyyy}-${mm}-${dd}`;
  }

  /** @param {string} iso */
  function formatDataCsvFromIso(iso) {
    const [y, m, d] = iso.split("-");
    if (!y || !m || !d) return "";
    return `${d}/${m}/${y}`;
  }

  /** @param {string} s */
  function escCsvField(s) {
    const t = String(s);
    if (/[",\n\r]/.test(t)) return `"${t.replace(/"/g, '""')}"`;
    return t;
  }

  /** @param {string} text */
  function parseFaturaCsv(text) {
    const out = /** @type {Tx[]} */ ([]);
    const lines = text.split(/\r?\n/).filter((l) => {
      const t = l.trim();
      return t && !t.startsWith("#");
    });
    if (!lines.length) return [];

    const headerCells = parseCsvLine(lines[0]).map((c) => c.trim().toLowerCase());
    const hasHeader = headerCells.includes("data") && headerCells.includes("valor");

    /** @type {Record<string, number>} */
    const col = {
      id: headerCells.indexOf("id"),
      data: headerCells.indexOf("data"),
      valor: headerCells.indexOf("valor"),
      descricao: headerCells.indexOf("descricao"),
      categoria: headerCells.indexOf("categoria"),
      cartao: headerCells.indexOf("cartao"),
      comprador: headerCells.indexOf("comprador"),
    };

    let start = 0;
    if (hasHeader) start = 1;

    let autoIdx = 1;
    for (let i = start; i < lines.length; i++) {
      const row = parseCsvLine(lines[i]);
      if (!row.length) continue;

      /** @param {number} idx */
      const cell = (idx) => (idx >= 0 && idx < row.length ? row[idx].trim() : "");

      let id;
      let dateBr;
      let valorRaw;
      let desc;
      let cat;
      let card;
      let purchaser;

      if (hasHeader) {
        dateBr = cell(col.data);
        valorRaw = cell(col.valor);
        desc = cell(col.descricao);
        cat = cell(col.categoria);
        id =
          col.id >= 0 && cell(col.id)
            ? cell(col.id)
            : `t${String(autoIdx++).padStart(3, "0")}`;
        const cardRaw = col.cartao >= 0 ? cell(col.cartao) : "principal";
        card = cardRaw === "adicional" ? "adicional" : "principal";
        purchaser = col.comprador >= 0 && cell(col.comprador) ? cell(col.comprador) : "Não informado";
      } else if (row.length >= 4) {
        [dateBr, valorRaw, desc, cat] = row;
        id = `t${String(autoIdx++).padStart(3, "0")}`;
        card = "principal";
        purchaser = "Não informado";
      } else {
        continue;
      }

      const date = parseDataToIso(dateBr);
      const value = parseValorBR(valorRaw);
      if (!date || !Number.isFinite(value) || !desc || !cat) continue;

      out.push({
        id,
        date,
        value,
        description: desc,
        category: cat,
        card,
        purchaser,
      });
    }
    return out;
  }

  /** @param {Tx[]} rows */
  function serializeFaturaCsv(rows) {
    const header = "id,data,valor,descricao,categoria,cartao,comprador";
    const sorted = rows.slice().sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
    const lines = [header];
    for (const t of sorted) {
      const valorCell = `"${t.value.toFixed(2).replace(".", ",")}"`;
      lines.push(
        [
          escCsvField(t.id),
          formatDataCsvFromIso(t.date),
          valorCell,
          escCsvField(t.description),
          escCsvField(t.category),
          t.card,
          escCsvField(t.purchaser),
        ].join(","),
      );
    }
    return `${lines.join("\n")}\n`;
  }
})();
