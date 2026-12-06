-- Schema inicial do Trailer do Alemão no Cloudflare D1.
-- Equivale ao schema que db.ts criava no SQLite local (migrações 1 a 3, incluindo payment_json).
CREATE TABLE IF NOT EXISTS migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS imports(id TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS categories(id TEXT PRIMARY KEY,name TEXT NOT NULL,sort INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS products(id TEXT PRIMARY KEY,category_id TEXT NOT NULL REFERENCES categories(id),name TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',price INTEGER NOT NULL CHECK(price>=0),available INTEGER NOT NULL DEFAULT 1,archived INTEGER NOT NULL DEFAULT 0,image TEXT NOT NULL DEFAULT '',illustrative INTEGER NOT NULL DEFAULT 1,sort INTEGER NOT NULL DEFAULT 0,is_addon INTEGER NOT NULL DEFAULT 0,needs_review INTEGER NOT NULL DEFAULT 0,source_name TEXT);
CREATE TABLE IF NOT EXISTS product_addons(product_id TEXT NOT NULL REFERENCES products(id),addon_id TEXT NOT NULL REFERENCES products(id),PRIMARY KEY(product_id,addon_id));
CREATE TABLE IF NOT EXISTS zones(id TEXT PRIMARY KEY,city TEXT NOT NULL,neighborhood TEXT NOT NULL,fee INTEGER NOT NULL CHECK(fee>=0),active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY CHECK(id=1),json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS admins(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,password TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,admin_id TEXT NOT NULL REFERENCES admins(id),expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rate_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,number INTEGER NOT NULL UNIQUE,token_hash TEXT NOT NULL UNIQUE,request_id TEXT NOT NULL UNIQUE,request_hash TEXT NOT NULL,customer TEXT NOT NULL,fulfillment TEXT NOT NULL,quote TEXT NOT NULL,payment_status TEXT NOT NULL DEFAULT 'pending',status TEXT NOT NULL DEFAULT 'received',session_id TEXT UNIQUE,payment_intent TEXT,checkout_url TEXT,created_at TEXT NOT NULL,review_required INTEGER NOT NULL DEFAULT 0,payment_json TEXT);
CREATE TABLE IF NOT EXISTS payment_events(id TEXT PRIMARY KEY,type TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS orders_created_at ON orders(created_at);
INSERT OR IGNORE INTO migrations VALUES(1,datetime('now'));
INSERT OR IGNORE INTO migrations VALUES(2,datetime('now'));
INSERT OR IGNORE INTO migrations VALUES(3,datetime('now'));
