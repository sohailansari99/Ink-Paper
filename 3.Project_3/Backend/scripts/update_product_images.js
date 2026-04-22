/**
 * update_product_images.js  —  v2
 *
 * • Detects real image type from magic bytes (PNG / JPEG / WebP / GIF)
 * • Uses multi-pass matching: exact, partial, category-weighted Jaccard
 * • Copies files into Backend/public/images/products/ with the CORRECT extension
 * • Saves http://localhost:5000/images/products/<id>.<ext> into MongoDB
 * • Products with no local match get a curated Unsplash fallback
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

// ─── Curated Unsplash fallback images ────────────────────────────────────────
const FALLBACKS = [
  "https://images.unsplash.com/photo-1529539795054-3c162aab037a?auto=format&fit=crop&w=500&q=80", // stationery desk
  "https://images.unsplash.com/photo-1471107340929-a87cd0f5b5f3?auto=format&fit=crop&w=500&q=80", // notebooks
  "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=500&q=80", // books
  "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=500&q=80", // pen writing
  "https://images.unsplash.com/photo-1519682337058-a94d519337bc?auto=format&fit=crop&w=500&q=80", // art supplies
  "https://images.unsplash.com/photo-1583485088034-697b5a6248ce?auto=format&fit=crop&w=500&q=80", // pens on table
  "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=500&q=80", // school books
  "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=500&q=80", // calculator
  "https://images.unsplash.com/photo-1519999482648-25049ddd37b1?auto=format&fit=crop&w=500&q=80", // paint colors
  "https://images.unsplash.com/photo-1497942304796-b8bc2cc898f3?auto=format&fit=crop&w=500&q=80", // school supplies
];

let fbIdx = 0;
function nextFallback() { return FALLBACKS[fbIdx++ % FALLBACKS.length]; }

// ─── Detect real extension from magic bytes ───────────────────────────────────
function detectExt(filepath) {
  const buf = Buffer.alloc(12);
  const fd = fs.openSync(filepath, 'r');
  fs.readSync(fd, buf, 0, 12, 0);
  fs.closeSync(fd);

  const hex = buf.toString('hex');
  if (hex.startsWith('89504e47')) return '.png';
  if (hex.startsWith('ffd8ff'))   return '.jpg';
  if (hex.startsWith('52494646') && buf.slice(8,12).toString() === 'WEBP') return '.webp';
  if (hex.startsWith('47494638')) return '.gif';
  return '.png'; // safe default for our dataset – all are PNG
}

// ─── Token helpers ────────────────────────────────────────────────────────────
function tokenise(str) {
  if (!str) return [];
  return str.toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function jaccardSim(t1, t2) {
  const s1 = new Set(t1), s2 = new Set(t2);
  let inter = 0;
  for (const t of s1) if (s2.has(t)) inter++;
  const union = s1.size + s2.size - inter;
  return union === 0 ? 0 : inter / union;
}

// partial overlap: count how many s1-tokens appear inside any s2-token (substring)
function substringScore(t1, t2) {
  const s2arr = t2.join(' ');
  let hits = 0;
  for (const t of t1) {
    if (t.length >= 3 && s2arr.includes(t)) hits++;
  }
  return hits / Math.max(t1.length, 1);
}

// ─── Build image index from TASKS folder ─────────────────────────────────────
function buildImageIndex(tasksDir) {
  const images = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (fs.statSync(full).isDirectory()) { walk(full); continue; }
      // strip leading dot (Windows hidden-file artefact in some filenames)
      const displayName = entry.replace(/^\./,'');
      images.push({
        fullPath: full,
        name: displayName,
        tokens: tokenise(displayName),
        category: path.basename(dir),
        catTokens: tokenise(path.basename(dir))
      });
    }
  }
  walk(tasksDir);
  return images;
}

// ─── Match a product to the best image ───────────────────────────────────────
function bestMatch(product, images) {
  const pName = tokenise(product.name);
  const pCat = tokenise(product.category || '');

  let topScore = 0;
  let topImg   = null;

  for (const img of images) {
    // 1. Name overlap (Most critical)
    const nameJac = jaccardSim(pName, img.tokens);
    const nameSub = substringScore(pName, img.tokens);
    
    // 2. Category overlap
    const catJac = jaccardSim(pCat, img.catTokens);

    // If there is ZERO correlation in the product name and the image name, discard!
    // Unless the product name exists inside the category name (e.g. "Protractor" in "Geometry")
    const pNameString = pName.join(' ');
    const imgNameString = img.tokens.join(' ');
    
    let hasNameOverlap = nameJac > 0 || nameSub > 0 || substringScore(pName, img.catTokens) > 0 || substringScore(img.tokens, pName) > 0;
    
    // We enforce name overlap to stop generic category matches taking over
    if (!hasNameOverlap) continue;

    const score = nameJac * 5 + nameSub * 3 + catJac * 1;

    if (score > topScore) {
      topScore = score;
      topImg = img;
    }
  }

  return topScore >= 1.0 ? { img: topImg, score: topScore } : null;
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function run() {
  console.log('=== Product Image Migration v2 ===\n');

  const tasksDir = path.join(__dirname, '..', '..', 'TASKS');
  if (!fs.existsSync(tasksDir)) {
    console.error('TASKS dir not found at', tasksDir); process.exit(1);
  }

  const images = buildImageIndex(tasksDir);
  console.log(`Found ${images.length} images in TASKS\n`);

  await mongoose.connect('mongodb://localhost:27017/stationery');
  const Product = require('../models/Product');
  const products = await Product.find({});
  console.log(`Found ${products.length} products in DB\n`);

  const outDir = path.join(__dirname, '..', 'public', 'images', 'products');
  fs.mkdirSync(outDir, { recursive: true });
  // Clean old files so we start fresh
  for (const f of fs.readdirSync(outDir)) fs.unlinkSync(path.join(outDir, f));

  let matched = 0, fallback = 0;

  for (const p of products) {
    const result = bestMatch(p, images);

    let newUrl;
    if (result) {
      const ext       = detectExt(result.img.fullPath);
      const fileName  = `prod_${p._id}${ext}`;
      const destPath  = path.join(outDir, fileName);
      fs.copyFileSync(result.img.fullPath, destPath);
      newUrl = `http://localhost:5000/images/products/${fileName}`;
      console.log(`✓ [${(result.score).toFixed(2)}] "${p.name}" → ${result.img.name} (${result.img.category})`);
      matched++;
    } else {
      newUrl = nextFallback();
      console.log(`✗ NO MATCH: "${p.name}" → internet fallback`);
      fallback++;
    }

    p.image = newUrl;
    await p.save();
  }

  console.log(`\n══ Done ══`);
  console.log(`Local image matches : ${matched}`);
  console.log(`Internet fallbacks  : ${fallback}`);
  process.exit(0);
}

run().catch(err => { console.error(err); process.exit(1); });
