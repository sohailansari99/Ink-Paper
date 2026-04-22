const mongoose = require('mongoose');
const dotenv = require('dotenv');
const fs = require('fs');
const Product = require('./models/Product');

dotenv.config();

const rawData = fs.readFileSync('products_raw.txt', 'utf-8');
const lines = rawData.split('\n').map(l => l.trim());

const productsToInsert = [];

function getCategory(name, desc) {
    name = name.toLowerCase();
    desc = desc.toLowerCase();
    
    // Books first
    if (desc.includes('board') || desc.includes('stream') || name.includes('class') || desc.includes('book') || name.includes('sanskrit') || name.includes('hindi') || name.includes('mathematics') || name.includes('science') || name.includes('guide')) {
        // Exception for some items that are actually notebooks/copies
        if (!name.includes('copy') && !name.includes('notebook')) return 'Books';
    }
    
    if (name.includes('copy') || name.includes('notebook') || name.includes('register') || name.includes('pad')) return 'Notebooks';
    if (name.includes('pen ') || name.includes('pencil') || name.includes('marker') || name.includes('highlighter') || name.includes('eraser') || name.includes('sharpener')) return 'Pens';
    if (name.includes('geometry') || name.includes('ruler') || name.includes('compass') || name.includes('divider') || name.includes('protractor') || name.includes('calculator') || name.includes('abacus')) return 'Instruments';
    if (name.includes('colour') || name.includes('paint') || name.includes('canvas') || name.includes('palette') || name.includes('pastel') || name.includes('crayon') || name.includes('sketch') || name.includes('art')) return 'Art';
    if (name.includes('paper') && !name.includes('copy')) return 'Paper';
    return 'Accessories';
}

function getBrand(name, desc){
    if(desc.includes('Camel')) return 'Camel';
    if(desc.includes('Camlin')) return 'Camlin';
    if(name.includes('Camlin')) return 'Camlin';
    if(desc.includes('Reynolds')) return 'Reynolds';
    if(desc.includes('Cello')) return 'Cello';
    if(desc.includes('Linc')) return 'Linc';
    if(desc.includes('Classmate')) return 'Classmate';
    if(desc.includes('Casio')) return 'Casio';
    if(desc.includes('Natraj')) return 'Natraj';
    if(desc.includes('Apsara')) return 'Apsara';
    if(desc.includes('Fevistik')) return 'Fevistik';
    if(desc.includes('Fevicol')) return 'Fevicol';
    if(name.includes('UP Board')) return 'UP Board';
    return '';
}

let i = 0;
while (i < lines.length) {
    const nameStr = lines[i];
    if(!nameStr) {
        i++;
        continue;
    }
    
    // next line is desc, unless it matches another product name pattern or is empty
    let descStr = "";
    if (i + 1 < lines.length && lines[i+1].length > 0) {
        descStr = lines[i+1];
        i += 2;
    } else {
        i += 1;
    }

    const category = getCategory(nameStr, descStr);
    const brand = getBrand(nameStr, descStr);
    
    // Generate realistic price based on category
    let price = 50;
    if(category === 'Books') price = Math.floor(Math.random() * 150) + 80;
    else if(category === 'Notebooks') price = Math.floor(Math.random() * 80) + 30;
    else if(category === 'Pens') price = Math.floor(Math.random() * 50) + 15;
    else if(category === 'Instruments') price = Math.floor(Math.random() * 150) + 40;
    else if(category === 'Art') price = Math.floor(Math.random() * 180) + 50;
    else if(category === 'Paper') price = Math.floor(Math.random() * 150) + 40;
    else price = Math.floor(Math.random() * 100) + 20;

    productsToInsert.push({
        name: nameStr,
        description: descStr,
        brand: brand,
        category: category,
        price: price,
        stock: Math.floor(Math.random() * 100) + 10,
        rating: parseFloat((Math.random() * (5.0 - 3.8) + 3.8).toFixed(1)), // Random rating 3.8 to 5.0
        numReviews: Math.floor(Math.random() * 80) + 5,
        image: "" // blank string so frontend smoothly uses beautiful Emoji fallback
    });
}

mongoose.connect(process.env.MONGO_URI)
    .then(async () => {
        console.log('Connected to DB...');
        // await Product.deleteMany({}); // Careful, maybe keep existing! Just insert many.
        await Product.insertMany(productsToInsert);
        console.log(`Successfully seeded ${productsToInsert.length} new amazing products!`);
        process.exit();
    })
    .catch(err => {
        console.error(err);
        process.exit(1);
    });
