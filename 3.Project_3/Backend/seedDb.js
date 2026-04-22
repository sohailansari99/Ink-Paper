require("dotenv").config();
const mongoose = require("mongoose");
const Product = require("./models/Product");

// MongoDB URI from the env file or hardcoded fallback
const mongoURI = process.env.MONGO_URI || "mongodb://localhost:27017/stationery_db";

const standardMessage = "\n\nWe offer books from multiple publishers for the same title. For more options, please visit our store. We always provide the latest available publication. If the product image does not show the current year, do not worry — the latest version will be delivered.";

const seedProducts = [
  // ── PENS ──
  {
    name: "Classic Fountain Pen",
    price: 1599,
    description: "A meticulously crafted fountain pen featuring a gold-plated nib for exceptionally smooth writing. Perfect for professionals and calligraphy enthusiasts." + standardMessage,
    category: "Pens",
    image: "https://images.unsplash.com/photo-1583485088034-697b5a62f561?auto=format&fit=crop&w=600&q=80",
    stock: 50,
    rating: 4.8,
    numReviews: 24
  },
  {
    name: "Executive Rollerball Set",
    price: 899,
    description: "Sleek matte-black rollerball pen providing precise ink flow. Comes in a premium leather presentation box." + standardMessage,
    category: "Pens",
    image: "https://images.unsplash.com/photo-1585336261022-680e295ce3fe?auto=format&fit=crop&w=600&q=80",
    stock: 120,
    rating: 4.5,
    numReviews: 12
  },
  {
    name: "Minimalist Gel Pens (Pack of 5)",
    price: 299,
    description: "Quick-drying black gel ink pens with a minimalist translucent barrel. Smooth, smudge-free performance for daily notes." + standardMessage,
    category: "Pens",
    image: "https://images.unsplash.com/photo-1596700021666-6bf46571faea?auto=format&fit=crop&w=600&q=80",
    stock: 300,
    rating: 4.2,
    numReviews: 89
  },

  // ── NOTEBOOKS ──
  {
    name: "Leather Bound Journal",
    price: 749,
    description: "Vintage-style genuine leather journal with 200 pages of thick, acid-free unlined paper. Excellent for sketching or journaling." + standardMessage,
    category: "Notebooks",
    image: "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80",
    stock: 80,
    rating: 4.9,
    numReviews: 45
  },
  {
    name: "Hardcover Dotted Grid Notebook",
    price: 499,
    description: "A5 sized dot-grid notebook ideal for bullet journaling, featuring 120gsm ink-bleed resistant pages and a lay-flat binding." + standardMessage,
    category: "Notebooks",
    image: "https://images.unsplash.com/photo-1531346878377-a5ebe9c2ebf6?auto=format&fit=crop&w=600&q=80",
    stock: 150,
    rating: 4.7,
    numReviews: 110
  },
  {
    name: "Wirebound Subject Notebooks",
    price: 350,
    description: "Set of 3 A4 wirebound notebooks with a durable waterproof cover and perforated pages for easy tearing." + standardMessage,
    category: "Notebooks",
    image: "https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=600&q=80",
    stock: 200,
    rating: 4.3,
    numReviews: 34
  },

  // ── PAPER ──
  {
    name: "Premium Calligraphy Paper Pad",
    price: 599,
    description: "50 sheets of high-quality parchment paper, perfect for fountain pens and dip inks without feathering or bleeding." + standardMessage,
    category: "Paper",
    image: "https://images.unsplash.com/photo-1586075010923-2dd4570fb338?auto=format&fit=crop&w=600&q=80",
    stock: 50,
    rating: 4.6,
    numReviews: 19
  },
  {
    name: "Recycled Sketching Paper",
    price: 250,
    description: "Eco-friendly, 100% recycled A3 sketching paper block. Thick texture suitable for charcoal, graphite, and pastels." + standardMessage,
    category: "Paper",
    image: "https://plus.unsplash.com/premium_photo-1673898230588-444da0dfd539?auto=format&fit=crop&w=600&q=80",
    stock: 100,
    rating: 4.4,
    numReviews: 27
  },
  {
    name: "Matte Photo Printing Paper",
    price: 899,
    description: "High-resolution matte coated paper for vibrant, professional gallery-grade photo printing at home." + standardMessage,
    category: "Paper",
    image: "https://images.unsplash.com/photo-1596489373977-bc6cc8fbf1e7?auto=format&fit=crop&w=600&q=80",
    stock: 75,
    rating: 4.0,
    numReviews: 14
  },

  // ── ACCESSORIES ──
  {
    name: "Walnut Wood Desk Organizer",
    price: 1899,
    description: "Elegant solid walnut desk organizer with compartments for pens, paperclips, phone stand, and small desk accessories." + standardMessage,
    category: "Accessories",
    image: "https://images.unsplash.com/photo-1522941566838-f7396e95c1c4?auto=format&fit=crop&w=600&q=80",
    stock: 30,
    rating: 4.9,
    numReviews: 62
  },
  {
    name: "Rose Gold Binder Clips Set",
    price: 199,
    description: "A jar of 50 decorative rose gold binder clips in assorted sizes to keep your documents stylishly secure." + standardMessage,
    category: "Accessories",
    image: "https://images.unsplash.com/photo-1627449591460-70f95ad265ee?auto=format&fit=crop&w=600&q=80",
    stock: 400,
    rating: 4.1,
    numReviews: 21
  },
  {
    name: "Architect's Metal Ruler",
    price: 349,
    description: "Precision engineered stainless steel ruler with etched markings. Features a non-slip cork backing." + standardMessage,
    category: "Accessories",
    image: "https://images.unsplash.com/photo-1601614392817-e4359670f5e7?auto=format&fit=crop&w=600&q=80",
    stock: 85,
    rating: 4.7,
    numReviews: 43
  },
  {
    name: "Aesthetic Sticky Note Bundle",
    price: 299,
    description: "Warm pastel themed translucent sticky notes. Perfect for highlighting textbooks without damaging pages." + standardMessage,
    category: "Accessories",
    image: "https://images.unsplash.com/photo-1510074377623-8cf13fb86c08?auto=format&fit=crop&w=600&q=80",
    stock: 250,
    rating: 0,
    numReviews: 38
  }
];

const seedDB = async () => {
  try {
    console.log("Connecting to Database...");
    mongoose.set('strictQuery', false);
    await mongoose.connect(mongoURI);
    console.log("Connected to MongoDB!");

    // Optional: Clear existing products
    // console.log("Clearing old products...");
    // await Product.deleteMany({});

    // We will just clear them entirely for a fresh store look.
    console.log("Wiping existing products...");
    await Product.deleteMany({});

    console.log("Inserting new dummy products...");
    await Product.insertMany(seedProducts);

    console.log(`Successfully seeded ${seedProducts.length} realistic products!`);

    process.exit(0);
  } catch (error) {
    console.error("Error seeding the database:", error);
    process.exit(1);
  }
};

seedDB();
