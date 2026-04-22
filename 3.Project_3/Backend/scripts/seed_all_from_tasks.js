const mongoose = require('mongoose');
const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');
const Product = require('./models/Product');

dotenv.config();

function mapHeadingToCategory(heading) {
    heading = heading.toLowerCase();
    if (heading.includes("class 9")) return "Class 9";
    if (heading.includes("class 10")) return "Class 10";
    if (heading.includes("class 11")) return "Class 11";
    if (heading.includes("class 12")) return "Class 12";
    if (heading.includes("guide") || heading.includes("competative") || heading.includes("dictionary") || heading.includes("religious") || heading.includes("motivational") || heading.includes("children story") || heading.includes("music") || heading.includes("arts")) return "Guides";
    if (heading.includes("notebook") || heading.includes("coppies") || heading.includes("diary")) return "Notebooks";
    if (heading.includes("pen") || heading.includes("writing") || heading.includes("correction") || heading.includes("ink")) return "Pens";
    if (heading.includes("geometry") || heading.includes("measurment") || heading.includes("lab") || heading.includes("calculator") || heading.includes("physics")) return "Instruments";
    if (heading.includes("art") || heading.includes("craft") || heading.includes("color")) return "Art";
    if (heading.includes("paper") || heading.includes("papper")) return "Paper";
    return "Accessories"; // Adhesives, Bags, miscellaneous, etc.
}

function detectExt(filepath) {
    const buf = Buffer.alloc(12);
    const fd = fs.openSync(filepath, 'r');
    fs.readSync(fd, buf, 0, 12, 0);
    fs.closeSync(fd);
    const hex = buf.toString('hex');
    if (hex.startsWith('89504e47')) return '.png';
    if (hex.startsWith('ffd8ff')) return '.jpg';
    if (hex.startsWith('52494646') && buf.slice(8, 12).toString() === 'WEBP') return '.webp';
    if (hex.startsWith('47494638')) return '.gif';
    return path.extname(filepath).toLowerCase() || '.png';
}

async function run() {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/stationery');
    console.log('Connected to DB...');

    await Product.deleteMany({}); // Start entirely fresh!
    console.log('Cleared existing products.');

    const tasksDir = path.join(__dirname, '..', 'TASKS');
    const outDir = path.join(__dirname, '..', 'Backend', 'public', 'images', 'products');

    // In case we are running from Backend directory
    const actualOutDir = fs.existsSync(path.join(__dirname, 'public')) ?
        path.join(__dirname, 'public', 'images', 'products') :
        path.join(__dirname, '..', 'public', 'images', 'products');

    fs.mkdirSync(actualOutDir, { recursive: true });

    // clean up public images except placeholder
    for (const f of fs.readdirSync(actualOutDir)) {
        if (f !== 'placeholder.png') fs.unlinkSync(path.join(actualOutDir, f));
    }

    const productsToInsert = [];

    function walk(dir) {
        for (const entry of fs.readdirSync(dir)) {
            const fullPath = path.join(dir, entry);
            if (fs.statSync(fullPath).isDirectory()) {
                walk(fullPath);
            } else {
                const folderName = path.basename(dir);
                let nameWithoutExt = path.parse(entry).name;

                // clean up name if it starts with .
                if (nameWithoutExt.startsWith('.')) nameWithoutExt = nameWithoutExt.substring(1);

                const category = mapHeadingToCategory(folderName);

                let price = 50;
                if (category.includes('Class') || category === 'Guides') price = Math.floor(Math.random() * 150) + 80;
                else if (category === 'Notebooks') price = Math.floor(Math.random() * 80) + 30;
                else if (category === 'Pens') price = Math.floor(Math.random() * 50) + 15;
                else if (category === 'Instruments') price = Math.floor(Math.random() * 150) + 40;
                else if (category === 'Art') price = Math.floor(Math.random() * 180) + 50;
                else if (category === 'Paper') price = Math.floor(Math.random() * 150) + 40;
                else price = Math.floor(Math.random() * 100) + 20;

                productsToInsert.push({
                    name: nameWithoutExt,
                    description: folderName + "\n\nWe offer products from multiple brands for the same title. For more options, please visit our store. We always provide the latest available publication.",
                    brand: "",
                    category: category,
                    price: price,
                    stock: Math.floor(Math.random() * 100) + 10,
                    rating: 0,
                    numReviews: 0,
                    reviews: [],
                    originalImagePath: fullPath // temporary field
                });
            }
        }
    }

    // Find TASKS dir accurately
    const actualTasksDir = fs.existsSync(path.join(__dirname, '..', 'TASKS')) ?
        path.join(__dirname, '..', 'TASKS') :
        path.join(__dirname, '..', '..', 'TASKS');

    walk(actualTasksDir);

    console.log(`Found ${productsToInsert.length} images to seed.`);

    // Insert all to get _ids
    const inserted = await Product.insertMany(productsToInsert.map(p => {
        let clean = { ...p };
        delete clean.originalImagePath;
        return clean;
    }));

    // Update with images
    let updated = 0;
    for (let i = 0; i < inserted.length; i++) {
        let p = inserted[i];
        let originalImagePath = productsToInsert[i].originalImagePath;

        try {
            const ext = detectExt(originalImagePath);
            const fileName = `prod_${p._id}${ext}`;
            const destPath = path.join(actualOutDir, fileName);
            fs.copyFileSync(originalImagePath, destPath);
            p.image = `http://localhost:5000/images/products/${fileName}`;
            await p.save();
            updated++;
        } catch (e) {
            console.error("Error copying image for", p.name, e);
        }
    }

    console.log(`Successfully seeded ${inserted.length} products and copied ${updated} images!`);
    process.exit();
}

run().catch(err => {
    console.error(err);
    process.exit(1);
});
