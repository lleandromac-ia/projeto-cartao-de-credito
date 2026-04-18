import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const csvPath = path.join(__dirname, "..", "fatura_categorizada.csv");

function parseLine(line) {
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

const raw = fs.readFileSync(csvPath, "utf8");
const lines = raw.trim().split(/\r?\n/);
const first = parseLine(lines[0] || "").map((c) => c.trim().toLowerCase());
if (first.includes("id") && first.includes("cartao") && first.includes("comprador")) {
  console.log("CSV já possui id/cartao/comprador — nada a fazer.");
  process.exit(0);
}

function escField(s) {
  const t = String(s);
  if (/[",\n\r]/.test(t)) return `"${t.replace(/"/g, '""')}"`;
  return t;
}

const purchasers = ["Ana Costa", "Pedro Lima", "Marina Souza"];
const out = ["id,data,valor,descricao,categoria,cartao,comprador"];

let idx = 1;
for (let i = 1; i < lines.length; i++) {
  if (!lines[i].trim()) continue;
  const row = parseLine(lines[i]);
  if (row.length < 4) continue;

  const [data, valorRaw, desc, cat] = row;
  const id = `t${String(idx).padStart(3, "0")}`;
  const cartao = idx % 2 === 1 ? "principal" : "adicional";
  const comprador = purchasers[(idx - 1) %3];

  const valorClean = String(valorRaw).replace(/\./g, "").replace(",", ".");
  const valorNum = Number(valorClean);
  const valorOut = `"${valorNum.toFixed(2).replace(".", ",")}"`;

  out.push(
    [id, data, valorOut, escField(desc), escField(cat), cartao, escField(comprador)].join(","),
  );
  idx++;
}

fs.writeFileSync(csvPath, `${out.join("\n")}\n`, "utf8");
console.log("Linhas de dados:", idx - 1);
