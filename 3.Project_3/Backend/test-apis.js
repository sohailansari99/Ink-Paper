const API = 'http://localhost:5000/api';

async function runTests() {
    console.log("🚀 Starting Automated API Tests (Postman equivalent)\n");
    let token = null;
    let testProductId = null;
    
    const email = `testuser_${Date.now()}@test.com`;
    const password = 'password123';

    const test = async (name, promise) => {
        try {
            const res = await promise;
            if(!res.ok) {
                const data = await res.json().catch(() => null);
                throw new Error(data?.message || `HTTP ${res.status}`);
            }
            console.log(`✅ [PASS] ${name}`);
            return await res.json();
        } catch(err) {
            console.log(`❌ [FAIL] ${name} -> ${err.message}`);
            return null;
        }
    };

    // 1. Auth Tests
    await test("POST /auth/register", fetch(`${API}/auth/register`, {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({ name: "API Tester", email, password })
    }));

    const loginData = await test("POST /auth/login", fetch(`${API}/auth/login`, {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({ email, password })
    }));
    
    if(loginData) token = loginData.token;

    // 2. Fetch Products
    const prodData = await test("GET /products", fetch(`${API}/products`));
    if(prodData && prodData.products.length > 0) {
        testProductId = prodData.products[0]._id;
    }

    // 3. Cart Flow (Requires Token & Product)
    if(token && testProductId) {
        const headers = { "Content-Type": "application/json", "Authorization": `Bearer ${token}` };
        
        await test("POST /cart/add", fetch(`${API}/cart/add`, {
            method: "POST", headers, body: JSON.stringify({ productId: testProductId, quantity: 1 })
        }));
        
        await test("GET /cart", fetch(`${API}/cart`, { headers }));
        
        // This relies on the newly added backend logic
        await test("PUT /cart/update", fetch(`${API}/cart/update`, {
            method: "PUT", headers, body: JSON.stringify({ productId: testProductId, quantity: 2 })
        }));
        
        await test("POST /cart/remove", fetch(`${API}/cart/remove`, {
            method: "POST", headers, body: JSON.stringify({ productId: testProductId })
        }));
    }

    // 4. Reviews API (Newly Added)
    if(token && testProductId) {
        const headers = { "Content-Type": "application/json", "Authorization": `Bearer ${token}` };
        await test(`POST /products/${testProductId}/reviews`, fetch(`${API}/products/${testProductId}/reviews`, {
            method: "POST", headers, body: JSON.stringify({ rating: 5, comment: "Automated test review" })
        }));
        
        await test("GET /products/reviews/recent", fetch(`${API}/products/reviews/recent`));
    }

    console.log("\n🏁 Test Execution Complete.");
}

runTests();
