"""Build the reproducible sample store database."""
from datetime import date, timedelta
from pathlib import Path
import random
import sqlite3

DATABASE = Path(__file__).parent / "docs" / "store.db"

def build():
    temp = DATABASE.with_suffix(".tmp")
    temp.unlink(missing_ok=True)
    rng = random.Random(94)
    with sqlite3.connect(temp) as db:
        db.executescript("""
        PRAGMA foreign_keys=ON;
        CREATE TABLE customers(id INTEGER PRIMARY KEY, name TEXT, city TEXT);
        CREATE TABLE categories(id INTEGER PRIMARY KEY, name TEXT);
        CREATE TABLE products(id INTEGER PRIMARY KEY, category_id INTEGER REFERENCES categories(id),
            name TEXT, price_inr INTEGER);
        CREATE TABLE orders(id INTEGER PRIMARY KEY, customer_id INTEGER REFERENCES customers(id),
            ordered_on TEXT, status TEXT);
        CREATE TABLE order_items(order_id INTEGER REFERENCES orders(id), product_id INTEGER REFERENCES products(id),
            quantity INTEGER, unit_price_inr INTEGER, PRIMARY KEY(order_id, product_id));
        CREATE TABLE payments(order_id INTEGER PRIMARY KEY REFERENCES orders(id), method TEXT, amount_inr INTEGER);
        """)
        cities = ["Gangtok", "Siliguri", "Kolkata", "Delhi", "Bengaluru"]
        db.executemany("INSERT INTO customers VALUES (?, ?, ?)",
                       [(i, f"Customer {i:03}", rng.choice(cities)) for i in range(1, 81)])
        db.executemany("INSERT INTO categories VALUES (?, ?)", enumerate(
            ["Electronics", "Home", "Fitness", "Books"], 1))
        products = ["USB Hub", "Headphones", "Keyboard", "Desk Lamp", "Mug", "Notebook",
                    "Yoga Mat", "Dumbbells", "Skipping Rope", "Python Basics", "SQL Guide", "Design Patterns"]
        prices = [899, 1999, 2499, 1199, 249, 149, 699, 1499, 399, 499, 599, 799]
        db.executemany("INSERT INTO products VALUES (?, ?, ?, ?)",
                       [(i, (i-1)//3+1, name, prices[i-1]) for i, name in enumerate(products, 1)])
        for order in range(1, 241):
            day = date(2026, 1, 1) + timedelta(days=rng.randrange(181))
            status = rng.choices(["completed", "pending", "cancelled"], [80, 12, 8])[0]
            db.execute("INSERT INTO orders VALUES (?, ?, ?, ?)", (order, rng.randint(1, 80), day.isoformat(), status))
            total = 0
            for product in rng.sample(range(1, 13), rng.randint(1, 4)):
                quantity, price = rng.randint(1, 4), prices[product-1]
                db.execute("INSERT INTO order_items VALUES (?, ?, ?, ?)", (order, product, quantity, price))
                total += quantity * price
            if status == "completed":
                db.execute("INSERT INTO payments VALUES (?, ?, ?)", (order, rng.choice(["UPI", "Card", "COD"]), total))
        assert db.execute("PRAGMA foreign_key_check").fetchall() == []
    temp.replace(DATABASE)

if __name__ == "__main__":
    build()
