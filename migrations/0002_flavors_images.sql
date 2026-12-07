-- Escolha de sabores por produto (ex.: Xis 4 sabores) e fotos enviadas pelo painel.
-- flavors_json: '' (sem escolha) ou {"pick":4,"options":["Frango","Bacon",...]}.
ALTER TABLE products ADD COLUMN flavors_json TEXT NOT NULL DEFAULT '';
-- Fotos já reduzidas no navegador (até ~1 MB), guardadas em base64 e servidas em /api/images/<id>.
CREATE TABLE IF NOT EXISTS images(id TEXT PRIMARY KEY,mime TEXT NOT NULL,data TEXT NOT NULL,size INTEGER NOT NULL,created_at TEXT NOT NULL);
INSERT OR IGNORE INTO migrations VALUES(4,datetime('now'));
