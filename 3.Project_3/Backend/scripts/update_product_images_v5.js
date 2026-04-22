const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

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

async function run() {
  console.log('=== Product Image Migration v5 (Restrict to task images) ===\n');

  const tasksDir = path.join(__dirname, '..', '..', 'TASKS');
  const images = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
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

  let localMatched = 0, deletedItems = 0;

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
        
        if (pTokens.length > 0 && intersection === pTokens.length) score += 50; 
        else if (intersection > 0) score += (intersection / pTokens.length) * 20;

        if(imgNameRawLower.includes(pNameLower)) score += 40;
        if(pNameLower.includes(imgNameRawLower)) score += 30;
        
        if (normalizeTitle(img.name) === normalizeTitle(p.name)) {
            score += 100;
        }

        let catIntersection = 0;
        for(let ct of cTokens) {
            if(img.tokens.includes(ct)) catIntersection++;
            if(img.normPath.includes(ct)) catIntersection += 0.5;
        }
        score += catIntersection * 2;
        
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

    if (topImg && topScore >= 10) {
      const ext = detectExt(topImg.fullPath);
      const fileName = `prod_${p._id}${ext}`;
      const destPath = path.join(outDir, fileName);
      fs.copyFileSync(topImg.fullPath, destPath);
      const newUrl = `http://localhost:5000/images/products/${fileName}`;
      console.log(`✓ [LOCAL ${topScore.toFixed(1)}] "${p.name}" (${p.category}) -> ${topImg.name}`);
      localMatched++;

      p.image = newUrl;
      await p.save();
    } else {
      console.log(`✗ [NO MATCH] Removing product: "${p.name}"`);
      await Product.findByIdAndDelete(p._id);
      deletedItems++;
    }
  }

  console.log(`\n══ Done ══`);
  console.log(`Local Matches Kept : ${localMatched}`);
  console.log(`Products Deleted   : ${deletedItems}`);
  process.exit(0);
}

run().catch(err => { console.error(err); process.exit(1); });
