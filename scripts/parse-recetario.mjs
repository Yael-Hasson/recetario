#!/usr/bin/env node
// Convierte docs/recetario/recetario-v1.md en data/recetas-semilla.json (sin dependencias).
// Uso: node scripts/parse-recetario.mjs [entrada.md] [salida.json]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const input = resolve(process.argv[2] ?? `${root}/docs/recetario/recetario-v1.md`);
const output = resolve(process.argv[3] ?? `${root}/data/recetas-semilla.json`);

const TAGS = { '💪': 'training', '🥗': 'diet', '🤒': 'sick', '⚡': 'quick', '🍱': 'batch', '❄': 'freezer' };
const STATUS = { '✅': 'own', '🟡': 'completed', '📝': 'draft', '🔗': 'web' };
const MOMENTS = {
  comida: 'lunch', cena: 'dinner', brunch: 'brunch', picoteo: 'snack', snack: 'snack',
  'acompañamiento': 'side', postre: 'dessert', 'básico de despensa': 'pantry',
};
const UNITS = /^(g|kg|ml|l|cucharadas?|cucharaditas?|cabezas?|sobres?)\b\s*(?:de\s+)?/i;
const SEED_B = 23;

const clean = (s) => s.replace(/\uFE0F/g, '');
const warnings = [];
const warn = (m) => { warnings.push(m); console.warn('AVISO:', m); };

// ---------- helpers
function parseTime(s) {
  s = s.trim();
  let m = s.match(/^(\d+) h(?: (\d{1,2})(?= |$))?/);
  if (m) {
    return { minutes: +m[1] * 60 + (m[2] ? +m[2] : 0), note: s.slice(m[0].length).trim() || null };
  }
  m = s.match(/^(\d+) min/);
  if (m) return { minutes: +m[1], note: s.slice(m[0].length).trim() || null };
  return null;
}

function splitTop(s, sep = ',') {
  const out = []; let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === sep && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

function parseIngredient(rawIn, group, optionalGroup) {
  let raw = rawIn.trim().replace(/\.$/, '');
  const added = /\(añadido\)/i.test(raw);
  raw = raw.replace(/\s*\(añadido\)/i, '').trim();
  const optional = optionalGroup || /\(opcional\)/i.test(raw);
  let name = raw.replace(/\s*\([^)]*\)/g, '').trim();
  let quantity = null, unit = null;
  const q = name.match(/^(\d+(?:[.,]\d+)?|½)(?!\s*[-–]\s*\d)\s*/);
  if (q) {
    const rest = name.slice(q[0].length);
    const u = rest.match(UNITS);
    if (u && !/^%/.test(rest)) {
      quantity = q[1] === '½' ? 0.5 : parseFloat(q[1].replace(',', '.'));
      unit = u[1].toLowerCase();
      name = rest.slice(u[0].length);
    } else if (!/^%/.test(rest) && rest) {
      quantity = q[1] === '½' ? 0.5 : parseFloat(q[1].replace(',', '.'));
      name = rest;
    }
  } else {
    name = name.replace(/^(\d+\s*[-–]\s*\d+)\s*(cucharadas?|cucharaditas?)\s+(de\s+)?/i, '');
  }
  name = name.replace(/^(mucho|mucha|muchos|muchas|un poco de|unos|unas|medio|media|pizca de|pizca)\s+/i, '').trim().toLowerCase();
  return { group_name: group, raw, name: name || raw.toLowerCase(), quantity, unit, optional, added_by_ai: added };
}

function parseIngredientsLine(text) {
  // "A, B. Relleno: C, D. Opcional: E."
  const parts = text.split(/\.\s+(?=[A-ZÁÉÍÓÚ][\wáéíóú ]*:)/);
  const items = [];
  for (let i = 0; i < parts.length; i++) {
    let p = parts[i].trim();
    let group = null, optionalGroup = false;
    if (i > 0) {
      const g = p.match(/^([^:]+):\s*(.*)$/);
      if (g) {
        p = g[2];
        if (/^opcional$/i.test(g[1].trim())) optionalGroup = true; else group = g[1].trim();
      }
    }
    for (const it of splitTop(p.replace(/\.$/, ''))) items.push(parseIngredient(it, group, optionalGroup));
  }
  return items.map((it, idx) => ({ position: idx, ...it }));
}

function parseHeader(line, sectionPantry) {
  const segs = line.split(' · ').map((s) => clean(s.trim()));
  const status = STATUS[segs[0]];
  if (!status) throw new Error(`Estado desconocido en: ${line}`);
  const r = { status, meal_types: [], tags: [], time: null, servings: null, source_url: null, uses_note: null };
  for (const seg of segs.slice(1)) {
    if (/^https?:\/\//.test(seg)) r.source_url = seg;
    else if (/^se usa en/i.test(seg)) r.uses_note = seg;
    else if ([...seg.replace(/\s/g, '')].every((c) => TAGS[c])) {
      r.tags = [...seg.replace(/\s/g, '')].map((c) => TAGS[c]);
    } else if (parseTime(seg)) r.time = parseTime(seg);
    else if (/\b(uds|raciones)\b/.test(seg)) r.servings = seg;
    else {
      for (const part of seg.split('/')) {
        const k = MOMENTS[part.trim().toLowerCase()];
        if (!k) warn(`Momento desconocido "${part.trim()}" en: ${line}`);
        else if (!r.meal_types.includes(k)) r.meal_types.push(k);
      }
    }
  }
  if (sectionPantry && !r.meal_types.includes('pantry')) r.meal_types.push('pantry');
  return r;
}

// ---------- tabla resumen (para contrastar)
const md = readFileSync(input, 'utf8').replace(/\r\n/g, '\n');
const lines = md.split('\n');
const table = {};
for (const l of lines) {
  if (!/^\| (\d+|B) \|/.test(l)) continue;
  const c = l.split('|').slice(1, -1).map((x) => x.trim());
  if (c.length === 6) table[c[0]] = { title: c[1], moments: c[2], tags: c[3], time: c[4], status: c[5] };
}

// ---------- recetas
const recipes = [];
let cur = null, section = '', stepsAdded = false;
const flush = () => { if (cur) recipes.push(cur); cur = null; };

for (let i = 0; i < lines.length; i++) {
  const line = lines[i].trimEnd();
  if (line.startsWith('## ')) { flush(); section = line.slice(3).trim(); continue; }
  const h = line.match(/^### (\d+|B)\. (.+)$/);
  if (h) {
    flush(); stepsAdded = false;
    const label = h[1];
    const hdr = parseHeader(lines[i + 1], section.startsWith('Básicos'));
    // Unir momentos de la tabla resumen
    const t = table[label];
    if (t) for (const part of t.moments.split('/')) {
      const k = MOMENTS[part.trim().toLowerCase()];
      if (k && !hdr.meal_types.includes(k)) hdr.meal_types.push(k);
    }
    cur = {
      seed_no: label === 'B' ? SEED_B : +label,
      seed_label: label,
      title: h[2].trim(),
      status: hdr.status,
      meal_types: hdr.meal_types,
      tags: hdr.tags,
      time_minutes: hdr.time?.minutes ?? null,
      time_note: hdr.time?.note ?? null,
      servings: hdr.servings,
      source_url: hdr.source_url,
      summary: null,
      notes: hdr.uses_note,
      open_question: null,
      uses_seed_nos: [],
      ingredients: [],
      steps: [],
    };
    i++; // saltar cabecera
    continue;
  }
  if (!cur || !line.trim()) continue;
  let m;
  if ((m = line.match(/^Ingredientes:\s*(.+)$/))) {
    cur.ingredients = parseIngredientsLine(m[1]);
    if (/receta B/i.test(m[1])) cur.uses_seed_nos.push(SEED_B);
  } else if (/^Pasos \(añadidos/i.test(line)) {
    stepsAdded = true;
    cur.notes = [cur.notes, line.replace(/^Pasos /, 'Pasos ').replace(/:$/, '')].filter(Boolean).join('\n');
  } else if ((m = line.match(/^(\d+)\.\s+(.+)$/))) {
    let text = m[2].trim(), ai = stepsAdded;
    if (/^\(añadido\)\s*/i.test(text)) { ai = true; text = text.replace(/^\(añadido\)\s*/i, ''); }
    cur.steps.push({ position: cur.steps.length, text, added_by_ai: ai });
  } else if ((m = line.match(/^Pregunta abierta:\s*(.+)$/))) cur.open_question = m[1].trim();
  else if ((m = line.match(/^Resumen:\s*(.+)$/))) cur.summary = m[1].trim();
  else if ((m = line.match(/^Nota:\s*(.+)$/))) cur.notes = [cur.notes, m[1].trim()].filter(Boolean).join('\n');
}
flush();

// "Se usa en: salmón (3)" -> la receta 3 usa la B (ya cubierto por "receta B"); se conserva como nota.

// ---------- validación
const VALID_TAGS = new Set(Object.values(TAGS));
const VALID_MEALS = new Set(Object.values(MOMENTS));
const VALID_STATUS = new Set(Object.values(STATUS));
const errors = [];
for (const r of recipes) {
  const id = `#${r.seed_label} ${r.title}`;
  if (!VALID_STATUS.has(r.status)) errors.push(`${id}: estado inválido`);
  if (!r.meal_types.length) errors.push(`${id}: sin momentos`);
  if (r.tags.some((t) => !VALID_TAGS.has(t))) errors.push(`${id}: etiqueta inválida`);
  if (r.meal_types.some((t) => !VALID_MEALS.has(t))) errors.push(`${id}: momento inválido`);
  if (r.time_minutes == null) errors.push(`${id}: sin tiempo`);
  if (!r.ingredients.length) errors.push(`${id}: sin ingredientes`);
  if (!r.steps.length && r.status !== 'web') errors.push(`${id}: sin pasos`);
  if (r.status === 'web' && !(r.source_url && r.summary)) errors.push(`${id}: web sin URL o resumen`);
  // contraste con tabla resumen
  const t = table[r.seed_label];
  if (!t) { errors.push(`${id}: no está en la tabla resumen`); continue; }
  if (t.title !== r.title) errors.push(`${id}: título distinto en tabla (${t.title})`);
  if (STATUS[clean(t.status)] !== r.status) errors.push(`${id}: estado distinto en tabla`);
  const tt = [...clean(t.tags).replace(/\s/g, '')].map((c) => TAGS[c]).filter(Boolean);
  if (tt.join() !== r.tags.join()) errors.push(`${id}: etiquetas distintas en tabla (${tt})`);
}
if (recipes.length !== 23) errors.push(`Se esperaban 23 entradas y hay ${recipes.length}`);
if (new Set(recipes.map((r) => r.seed_no)).size !== recipes.length) errors.push('seed_no duplicado');

if (errors.length) {
  console.error('ERRORES de validación:\n- ' + errors.join('\n- '));
  process.exit(1);
}

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify({ source: 'recetario-v1', count: recipes.length, recipes }, null, 2) + '\n', 'utf8');
console.log(`OK: ${recipes.length} recetas -> ${output} (${warnings.length} avisos)`);
