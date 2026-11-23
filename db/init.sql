-- ShopLite Initial Database Schema & Seed Data
-- Database: shopdb

CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    price DECIMAL(10, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS stock (
    product_id INTEGER PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity >= 0)
);

CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL,
    total DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Seed initial products and stock
INSERT INTO products (id, name, price) VALUES
    (1, 'Keyboard', 4500.00),
    (2, 'Mouse', 1800.00),
    (3, 'Monitor', 32000.00)
ON CONFLICT (id) DO NOTHING;

INSERT INTO stock (product_id, quantity) VALUES
    (1, 20),
    (2, 50),
    (3, 5)
ON CONFLICT (product_id) DO NOTHING;

-- Reset sequence for products
SELECT setval('products_id_seq', (SELECT MAX(id) FROM products));
