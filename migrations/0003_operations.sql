-- Operação do dia: horários de cada etapa, aviso de Pix pago, estoque, preços de fornecedores e notificações.
ALTER TABLE orders ADD COLUMN accepted_at TEXT;
ALTER TABLE orders ADD COLUMN ready_at TEXT;
ALTER TABLE orders ADD COLUMN departed_at TEXT;
ALTER TABLE orders ADD COLUMN completed_at TEXT;
ALTER TABLE orders ADD COLUMN pix_claimed_at TEXT;
CREATE INDEX IF NOT EXISTS orders_status ON orders(status);
-- Quantidades sempre em número inteiro da unidade base: un, g ou ml.
CREATE TABLE IF NOT EXISTS ingredients(id TEXT PRIMARY KEY,name TEXT NOT NULL,unit TEXT NOT NULL CHECK(unit IN('un','g','ml')),min_stock INTEGER NOT NULL DEFAULT 0 CHECK(min_stock>=0),archived INTEGER NOT NULL DEFAULT 0);
-- flavor: '' vale para todo pedido do produto; com nome, só quando o cliente escolhe aquele sabor.
CREATE TABLE IF NOT EXISTS recipes(product_id TEXT NOT NULL REFERENCES products(id),ingredient_id TEXT NOT NULL REFERENCES ingredients(id),flavor TEXT NOT NULL DEFAULT '',quantity INTEGER NOT NULL CHECK(quantity>0),estimated INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(product_id,ingredient_id,flavor));
-- O saldo é a soma dos movimentos; nunca é gravado à parte, então não diverge.
CREATE TABLE IF NOT EXISTS stock_moves(id TEXT PRIMARY KEY,ingredient_id TEXT NOT NULL REFERENCES ingredients(id),delta INTEGER NOT NULL,kind TEXT NOT NULL CHECK(kind IN('sale','purchase','count','loss')),order_id TEXT,note TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS stock_moves_ingredient ON stock_moves(ingredient_id,created_at);
CREATE UNIQUE INDEX IF NOT EXISTS stock_moves_order ON stock_moves(order_id,ingredient_id,kind) WHERE order_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS supplier_prices(id TEXT PRIMARY KEY,ingredient_id TEXT NOT NULL REFERENCES ingredients(id),supplier TEXT NOT NULL,pack_label TEXT NOT NULL DEFAULT '',pack_qty INTEGER NOT NULL CHECK(pack_qty>0),price INTEGER NOT NULL CHECK(price>0),kind TEXT NOT NULL CHECK(kind IN('purchase','offer')),valid_until TEXT,created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS supplier_prices_ingredient ON supplier_prices(ingredient_id,created_at);
-- Dados internos (chaves de notificação, link do entregador). Nunca vão para settings, que é público.
CREATE TABLE IF NOT EXISTS private_config(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS push_subs(order_id TEXT NOT NULL REFERENCES orders(id),endpoint TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(order_id,endpoint));
INSERT OR IGNORE INTO migrations VALUES(5,datetime('now'));
