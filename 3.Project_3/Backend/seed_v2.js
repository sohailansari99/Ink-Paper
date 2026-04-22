const mongoose = require('mongoose');
const dotenv = require('dotenv');
const fs = require('fs');
const Product = require('./models/Product');

dotenv.config();

const rawData = fs.readFileSync('products_raw2.txt', 'utf-8');
const lines = rawData.split('\n').map(l => l.trim());

const productsToInsert = [];

let currentHeading = "";
let currentCategory = "";

function mapHeadingToCategory(heading) {
    if(heading.includes("Class 9")) return "Class 9";
    if(heading.includes("Class 10")) return "Class 10";
    if(heading.includes("Class 11")) return "Class 11";
    if(heading.includes("Class 12")) return "Class 12";
    if(heading.includes("Guide Books")) return "Guides";
    if(heading.includes("Copies / Notebooks")) return "Notebooks";
    if(heading.includes("Pens & Writing") || heading.includes("Pencils & Erasers")) return "Pens";
    if(heading.includes("Scales & Geometry") || heading.includes("Calculators & Tech")) return "Instruments";
    if(heading.includes("Colours & Art Supplies")) return "Art";
    if(heading.includes("Paper Products")) return "Paper";
    return "Accessories"; // Adhesives, Bags, Correction, Miscellaneous
}

for (let line of lines) {
    if(line.length === 0) continue;
    
    const knownHeadings = [
        "UP Board Books — Class 9", "UP Board Books — Class 10", "UP Board Books — Class 11", "UP Board Books — Class 12",
        "Guide Books & Help Books", "Copies / Notebooks", "Pens & Writing Instruments", "Pencils & Erasers",
        "Scales & Geometry", "Colours & Art Supplies", "Paper Products", "Adhesives & Cutting",
        "Bags & Storage", "Correction & Ink", "Calculators & Tech", "Miscellaneous"
    ];
    
    if (knownHeadings.includes(line)) {
        currentHeading = line;
        currentCategory = mapHeadingToCategory(line);
        continue;
    }
    
    // Generate realistic price based on category
    let price = 50;
    if(currentCategory.includes('Class') || currentCategory === 'Guides') price = Math.floor(Math.random() * 150) + 80;
    else if(currentCategory === 'Notebooks') price = Math.floor(Math.random() * 80) + 30;
    else if(currentCategory === 'Pens') price = Math.floor(Math.random() * 50) + 15;
    else if(currentCategory === 'Instruments') price = Math.floor(Math.random() * 150) + 40;
    else if(currentCategory === 'Art') price = Math.floor(Math.random() * 180) + 50;
    else if(currentCategory === 'Paper') price = Math.floor(Math.random() * 150) + 40;
    else price = Math.floor(Math.random() * 100) + 20;

    productsToInsert.push({
        name: line,
        description: currentHeading,
        brand: "",
        category: currentCategory,
        price: price,
        stock: Math.floor(Math.random() * 100) + 10,
        rating: 0,
        numReviews: 0,
        reviews: [],
        image: "" // blank string so frontend smoothly uses beautiful Emoji fallback
    });
}

mongoose.connect(process.env.MONGO_URI)
    .then(async () => {
        console.log('Connected to DB...');
        await Product.deleteMany({}); // Start entirely fresh!
        await Product.insertMany(productsToInsert);
        console.log(`Successfully seeded ${productsToInsert.length} strictly categorized products!`);
        process.exit();
    })
    .catch(err => {
        console.error(err);
        process.exit(1);
    });
