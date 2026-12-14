BEGIN TRANSACTION;
CREATE TABLE IF NOT EXISTS "Customers" (
	"customer_id"	INTEGER,
	"first_name"	TEXT NOT NULL,
	"last_name"	TEXT NOT NULL,
	"phone"	TEXT,
	"email"	TEXT UNIQUE,
	"registration_date"	TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	PRIMARY KEY("customer_id" AUTOINCREMENT)
);
CREATE TABLE IF NOT EXISTS "Deliveries" (
	"delivery_id"	INTEGER,
	"order_id"	INTEGER NOT NULL UNIQUE,
	"delivery_address"	TEXT NOT NULL,
	"delivery_time"	TEXT,
	"status"	TEXT NOT NULL DEFAULT 'Pending',
	PRIMARY KEY("delivery_id" AUTOINCREMENT),
	FOREIGN KEY("order_id") REFERENCES "Orders"("order_id")
);
CREATE TABLE IF NOT EXISTS "Ingredients" (
	"ingredient_id"	INTEGER,
	"ingredient_name"	TEXT NOT NULL UNIQUE,
	"current_stock"	DECIMAL(10, 2) NOT NULL DEFAULT 0,
	"min_stock_level"	DECIMAL(10, 2) NOT NULL DEFAULT 10,
	PRIMARY KEY("ingredient_id" AUTOINCREMENT)
);
CREATE TABLE IF NOT EXISTS "MenuCategories" (
	"category_id"	INTEGER,
	"category_name"	TEXT NOT NULL,
	"description"	TEXT,
	PRIMARY KEY("category_id" AUTOINCREMENT)
);
CREATE TABLE IF NOT EXISTS "MenuItems" (
	"item_id"	INTEGER,
	"item_name"	TEXT NOT NULL,
	"category_id"	INTEGER NOT NULL,
	"price"	DECIMAL(10, 2) NOT NULL CHECK("price" >= 0),
	"description"	TEXT,
	"is_available"	BOOLEAN NOT NULL DEFAULT 1,
	PRIMARY KEY("item_id" AUTOINCREMENT),
	FOREIGN KEY("category_id") REFERENCES "MenuCategories"("category_id")
);
CREATE TABLE IF NOT EXISTS "OrderItems" (
	"order_item_id"	INTEGER,
	"order_id"	INTEGER NOT NULL,
	"item_id"	INTEGER NOT NULL,
	"quantity"	INTEGER NOT NULL CHECK("quantity" > 0),
	"unit_price"	DECIMAL(10, 2) NOT NULL CHECK("unit_price" >= 0),
	PRIMARY KEY("order_item_id" AUTOINCREMENT),
	FOREIGN KEY("item_id") REFERENCES "MenuItems"("item_id"),
	FOREIGN KEY("order_id") REFERENCES "Orders"("order_id")
);
CREATE TABLE IF NOT EXISTS "Orders" (
	"order_id"	INTEGER,
	"customer_id"	INTEGER,
	"table_id"	INTEGER,
	"waiter_id"	INTEGER,
	"order_date"	TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	"status"	TEXT NOT NULL DEFAULT 'New',
	"total_amount"	DECIMAL(10, 2) NOT NULL DEFAULT 0,
	PRIMARY KEY("order_id" AUTOINCREMENT),
	FOREIGN KEY("customer_id") REFERENCES "Customers"("customer_id"),
	FOREIGN KEY("table_id") REFERENCES "Tables"("table_id"),
	FOREIGN KEY("waiter_id") REFERENCES "Waiters"("waiter_id")
);
CREATE TABLE IF NOT EXISTS "Payments" (
	"payment_id"	INTEGER,
	"order_id"	INTEGER NOT NULL,
	"payment_date"	TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	"amount"	DECIMAL(10, 2) NOT NULL CHECK("amount" >= 0),
	"payment_method"	TEXT NOT NULL,
	PRIMARY KEY("payment_id" AUTOINCREMENT),
	FOREIGN KEY("order_id") REFERENCES "Orders"("order_id")
);
CREATE TABLE IF NOT EXISTS "Reservations" (
	"reservation_id"	INTEGER,
	"customer_id"	INTEGER NOT NULL,
	"table_id"	INTEGER NOT NULL,
	"reservation_date"	TEXT NOT NULL,
	"guests_count"	INTEGER NOT NULL CHECK("guests_count" > 0),
	"status"	TEXT NOT NULL DEFAULT 'Pending',
	PRIMARY KEY("reservation_id" AUTOINCREMENT),
	FOREIGN KEY("customer_id") REFERENCES "Customers"("customer_id"),
	FOREIGN KEY("table_id") REFERENCES "Tables"("table_id")
);
CREATE TABLE IF NOT EXISTS "Tables" (
	"table_id"	INTEGER,
	"table_number"	TEXT NOT NULL UNIQUE,
	"capacity"	INTEGER NOT NULL CHECK("capacity" > 0),
	"status"	TEXT NOT NULL DEFAULT 'Available',
	PRIMARY KEY("table_id" AUTOINCREMENT)
);
CREATE TABLE IF NOT EXISTS "Waiters" (
	"waiter_id"	INTEGER,
	"first_name"	TEXT NOT NULL,
	"last_name"	TEXT NOT NULL,
	"position"	TEXT NOT NULL,
	"phone"	TEXT,
	"email"	TEXT UNIQUE,
	"password_hash"	TEXT NOT NULL,
	"hire_date"	TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	PRIMARY KEY("waiter_id" AUTOINCREMENT)
);
INSERT INTO "Customers" VALUES (1,'Иван','Петров','+7-900-111-2233','ivan@example.com','2025-12-12 16:20:51');
INSERT INTO "Customers" VALUES (2,'Мария','Сидорова','+7-900-222-3344','maria@example.com','2025-12-12 16:20:51');
INSERT INTO "Customers" VALUES (3,'Алексей','Козлов','+7-900-333-4455','alex@example.com','2025-12-12 16:20:51');
INSERT INTO "Ingredients" VALUES (1,'Помидоры',50,10);
INSERT INTO "Ingredients" VALUES (2,'Сыр моцарелла',30,5);
INSERT INTO "Ingredients" VALUES (3,'Говядина',40,8);
INSERT INTO "Ingredients" VALUES (4,'Салат листовой',25,5);
INSERT INTO "MenuCategories" VALUES (1,'Завтраки','Блюда для утреннего приема пищи');
INSERT INTO "MenuCategories" VALUES (2,'Салаты','Свежие овощные и мясные салаты');
INSERT INTO "MenuCategories" VALUES (3,'Основные блюда','Горячие блюда из мяса, рыбы и птицы');
INSERT INTO "MenuCategories" VALUES (4,'Напитки','Безалкогольные и алкогольные напитки');
INSERT INTO "MenuCategories" VALUES (5,'Десерты','Сладкие блюда и выпечка');
INSERT INTO "MenuItems" VALUES (1,'Омлет с ветчиной',1,450,'Омлет с ветчиной и сыром',1);
INSERT INTO "MenuItems" VALUES (2,'Цезарь с курицей',2,620,'Классический салат Цезарь',1);
INSERT INTO "MenuItems" VALUES (3,'Стейк Рибай',3,1500,'Стейк из говядины с овощами',1);
INSERT INTO "MenuItems" VALUES (4,'Тирамису',5,380,'Итальянский десерт',1);
INSERT INTO "MenuItems" VALUES (5,'Капучино',4,250,'Кофе с молочной пенкой',1);
INSERT INTO "OrderItems" VALUES (1,1,3,2,1500);
INSERT INTO "OrderItems" VALUES (2,1,2,1,620);
INSERT INTO "OrderItems" VALUES (3,1,5,2,250);
INSERT INTO "OrderItems" VALUES (4,2,2,1,620);
INSERT INTO "Orders" VALUES (1,1,3,1,'2025-12-12 16:20:51','Paid',3070);
INSERT INTO "Orders" VALUES (2,3,2,2,'2025-12-12 16:20:51','In Progress',620);
INSERT INTO "Payments" VALUES (1,1,'2025-12-12 16:20:51',3070,'Card');
INSERT INTO "Reservations" VALUES (1,1,3,'2024-04-15 19:00:00',4,'Confirmed');
INSERT INTO "Reservations" VALUES (2,2,5,'2024-04-16 20:00:00',6,'Pending');
INSERT INTO "Tables" VALUES (1,'T1',2,'Available');
INSERT INTO "Tables" VALUES (2,'T2',2,'Available');
INSERT INTO "Tables" VALUES (3,'T3',4,'Available');
INSERT INTO "Tables" VALUES (4,'T4',4,'Available');
INSERT INTO "Tables" VALUES (5,'T5',6,'Available');
INSERT INTO "Tables" VALUES (6,'T6',8,'Available');
INSERT INTO "Waiters" VALUES (1,'Ольга','Иванова','Старший официант',NULL,'olga@restaurant.ru','hash1','2025-12-12 16:20:51');
INSERT INTO "Waiters" VALUES (2,'Дмитрий','Смирнов','Официант',NULL,'dmitry@restaurant.ru','hash2','2025-12-12 16:20:51');
CREATE VIEW ActiveReservations AS
SELECT 
    r.reservation_id,
    r.reservation_date,
    r.guests_count,
    c.first_name || ' ' || c.last_name AS customer_name,
    t.table_number,
    t.capacity,
    r.status
FROM Reservations r
JOIN Customers c ON r.customer_id = c.customer_id
JOIN Tables t ON r.table_id = t.table_id
WHERE r.status IN ('Pending', 'Confirmed');
CREATE VIEW MenuWithCategories AS
SELECT 
    mi.item_id,
    mi.item_name,
    mc.category_name,
    mi.price,
    mi.description,
    CASE WHEN mi.is_available = 1 THEN 'Да' ELSE 'Нет' END AS available
FROM MenuItems mi
JOIN MenuCategories mc ON mi.category_id = mc.category_id;
CREATE VIEW OrderDetails AS
SELECT 
    o.order_id,
    o.order_date,
    c.first_name || ' ' || c.last_name AS customer_name,
    w.first_name || ' ' || w.last_name AS waiter_name,
    t.table_number,
    o.status,
    o.total_amount
FROM Orders o
LEFT JOIN Customers c ON o.customer_id = c.customer_id
LEFT JOIN Waiters w ON o.waiter_id = w.waiter_id
LEFT JOIN Tables t ON o.table_id = t.table_id;
CREATE INDEX IF NOT EXISTS "idx_customers_email" ON "Customers" (
	"email"
);
CREATE INDEX IF NOT EXISTS "idx_customers_phone" ON "Customers" (
	"phone"
);
CREATE INDEX IF NOT EXISTS "idx_menuitems_available" ON "MenuItems" (
	"is_available"
) WHERE "is_available" = 1;
CREATE INDEX IF NOT EXISTS "idx_menuitems_category" ON "MenuItems" (
	"category_id"
);
CREATE INDEX IF NOT EXISTS "idx_orderitems_item" ON "OrderItems" (
	"item_id"
);
CREATE INDEX IF NOT EXISTS "idx_orderitems_order" ON "OrderItems" (
	"order_id"
);
CREATE INDEX IF NOT EXISTS "idx_orders_customer" ON "Orders" (
	"customer_id"
);
CREATE INDEX IF NOT EXISTS "idx_orders_date" ON "Orders" (
	"order_date"
);
CREATE INDEX IF NOT EXISTS "idx_orders_status" ON "Orders" (
	"status"
);
CREATE INDEX IF NOT EXISTS "idx_reservations_customer" ON "Reservations" (
	"customer_id"
);
CREATE INDEX IF NOT EXISTS "idx_reservations_date" ON "Reservations" (
	"reservation_date"
);
COMMIT;
