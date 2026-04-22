const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const axios = require('axios');

const FALLBACKS = [
  "https://images.unsplash.com/photo-1529539795054-3c162aab037a?auto=format&fit=crop&w=500&q=80",
];
let fbIdx = 0;
function nextFallback() { return FALLBACKS[fbIdx++ % FALLBACKS.length]; }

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
  return path.extname(filepath).toLowerCase() || '.png';
}

function tokenise(str) {
  if (!str) return [];
  return str.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
}

function normalizeTitle(title) {
   return title.toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function fetchUnsplashImage(query) {
    try {
        const res = await axios.get(`https://unsplash.com/napi/search/photos?query=${encodeURIComponent(query)}&per_page=1`);
        if (res.data && res.data.results && res.data.results.length > 0) {
            return res.data.results[0].urls.regular;
        }
    } catch(err) {
        console.error(`Error fetching from Unsplash for "${query}":`, err.message);
    }
    return null;
}

async function run() {
  console.log('=== Product Image Migration v4 (Smart + Unsplash API) ===\n');

  const tasksDir = path.join(__dirname, '..', '..', 'TASKS');
  const images = [];

  function walk(dir) {
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (fs.statSync(full).isDirectory()) { walk(full); }
      else {
        const nameWithoutExt = path.parse(entry).name;
        images.push({
          fullPath: full,
          name: nameWithoutExt,
          normPath: normalizeTitle(nameWithoutExt + " " + path.basename(dir)),
          tokens: tokenise(nameWithoutExt)
        });
      }
    }
  }
  walk(tasksDir);
  console.log(`Found ${images.length} images in TASKS\n`);

  await mongoose.connect('mongodb://localhost:27017/stationery');
  const Product = require('../models/Product');
  const products = await Product.find({});
  console.log(`Found ${products.length} products in DB\n`);

  const outDir = path.join(__dirname, '..', 'public', 'images', 'products');
  fs.mkdirSync(outDir, { recursive: true });
  for (const f of fs.readdirSync(outDir)) { 
    if (f !== 'placeholder.png') fs.unlinkSync(path.join(outDir, f)); 
  }

  let localMatched = 0, internetMatched = 0, defaultFallback = 0;

  for (const p of products) {
    const pTokens = tokenise(p.name);
    const cTokens = tokenise(p.category);
    
    let topScore = 0;
    let topImg = null;

    for (const img of images) {
        let score = 0;
        let imgNameRawLower = img.name.toLowerCase();
        let pNameLower = p.name.toLowerCase();
        
        let intersection = 0;
        for(let pt of pTokens) {
            if(img.tokens.includes(pt)) intersection++;
        }
        
        // Boost for intersection coverage
        if (pTokens.length > 0 && intersection === pTokens.length) score += 50; 
        else if (intersection > 0) score += (intersection / pTokens.length) * 20;

        // Give huge bump if image name CONTAINS the product name
        if(imgNameRawLower.includes(pNameLower)) score += 40;
        if(pNameLower.includes(imgNameRawLower)) score += 30;
        
        // Exact normal match
        if (normalizeTitle(img.name) === normalizeTitle(p.name)) {
            score += 100;
        }

        // Category hints match
        let catIntersection = 0;
        for(let ct of cTokens) {
            if(img.tokens.includes(ct)) catIntersection++;
            if(img.normPath.includes(ct)) catIntersection += 0.5;
        }
        score += catIntersection * 2;
        
        // Looser fuzzy fallback if parts match heavily (helps with "A3 Paper" missing but getting caught by looser logic if we allow lower score threshold)
        
        // Penalty for mismatching critical numbers (e.g. Class 9 vs Class 10)
        let hasNumberP = pTokens.find(x => !isNaN(x));
        let hasNumberI = img.tokens.find(x => !isNaN(x));
        if(hasNumberP && hasNumberI && hasNumberP !== hasNumberI) {
            score -= 50;
        }
        
        if (score > topScore) {
           topScore = score;
           topImg = img;
        }
    }

    let newUrl;
    // Lowered threshold from 15 to 10 to catch slightly looser but still valid local matches
    if (topImg && topScore >= 10) {
      const ext = detectExt(topImg.fullPath);
      const fileName = `prod_${p._id}${ext}`;
      const destPath = path.join(outDir, fileName);
      fs.copyFileSync(topImg.fullPath, destPath);
      newUrl = `http://localhost:5000/images/products/${fileName}`;
      console.log(`✓ [LOCAL ${topScore.toFixed(1)}] "${p.name}" (${p.category}) -> ${topImg.name}`);
      localMatched++;
    } else {
      // Internet search via Unsplash API
      console.log(`? SEARCHING WEB FOR: "${p.name} ${p.category}" ...`);
      const webUrl = await fetchUnsplashImage(`${p.name} ${p.category}`);
      if (webUrl) {
          newUrl = webUrl;
          console.log(`  ✓ [WEB] Found image from Unsplash!`);
          internetMatched++;
      } else {
          newUrl = nextFallback();
          console.log(`  ✗ [FALLBACK] No local or web image found.`);
          defaultFallback++;
      }
      // slight delay to prevent hitting API rate limits too fast
      await new Promise(r => setTimeout(r, 600)); 
    }

    p.image = newUrl;
    await p.save();
  }

  console.log(`\n══ Done ══`);
  console.log(`Local Matches       : ${localMatched}`);
  console.log(`Internet Downloads  : ${internetMatched}`);
  console.log(`Default Fallbacks    : ${defaultFallback}`);
  process.exit(0);
}

run().catch(err => { console.error(err); process.exit(1); });
