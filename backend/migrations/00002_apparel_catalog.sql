-- +goose Up
CREATE TABLE categories (
    id BIGSERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE styles (
    id BIGSERIAL PRIMARY KEY,
    category_id BIGINT NOT NULL REFERENCES categories (id),
    name TEXT NOT NULL,
    unit TEXT NOT NULL,
    UNIQUE (category_id, name)
);

CREATE TABLE skus (
    id BIGSERIAL PRIMARY KEY,
    style_id BIGINT NOT NULL REFERENCES styles (id),
    code TEXT NOT NULL UNIQUE,
    attributes JSONB NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(attributes) = 'object'),
    UNIQUE (style_id, attributes)
);

INSERT INTO categories (name)
SELECT name FROM products ORDER BY sort_order, id;

INSERT INTO styles (category_id, name, unit)
SELECT c.id, p.name, p.default_unit
FROM products p JOIN categories c ON c.name = p.name
ORDER BY p.sort_order, p.id;

-- 基品即无规格 SKU；旧明细中相同的规格只生成一个新款号。
CREATE TEMP TABLE legacy_skus ON COMMIT DROP AS
WITH variants AS (
    SELECT id AS product_id, NULL::bigint AS audience_id, NULL::bigint AS size_id, NULL::bigint AS process_id FROM products
    UNION
    SELECT product_id, audience_id, size_id, process_id FROM order_items
)
SELECT v.*, s.id AS style_id, p.name,
       'SKU-' || row_number() OVER (ORDER BY p.id, v.audience_id NULLS FIRST, v.size_id NULLS FIRST, v.process_id NULLS FIRST) AS code,
       jsonb_strip_nulls(jsonb_build_object('人群', a.name, '尺码', sz.name, '工艺', pr.name)) AS attributes
FROM variants v
JOIN products p ON p.id = v.product_id
JOIN categories c ON c.name = p.name
JOIN styles s ON s.category_id = c.id AND s.name = p.name
LEFT JOIN audiences a ON a.id = v.audience_id
LEFT JOIN sizes sz ON sz.id = v.size_id
LEFT JOIN processes pr ON pr.id = v.process_id;

INSERT INTO skus (style_id, code, attributes)
SELECT style_id, code, attributes FROM legacy_skus;

ALTER TABLE order_items
    ADD COLUMN sku_id BIGINT REFERENCES skus (id),
    ADD COLUMN category_name TEXT,
    ADD COLUMN style_name TEXT,
    ADD COLUMN sku_code TEXT,
    ADD COLUMN attributes JSONB CHECK (jsonb_typeof(attributes) = 'object');

UPDATE order_items i
SET sku_id = sku.id, category_name = l.name, style_name = l.name, sku_code = l.code, attributes = l.attributes
FROM legacy_skus l JOIN skus sku ON sku.code = l.code
WHERE i.product_id = l.product_id
  AND i.audience_id IS NOT DISTINCT FROM l.audience_id
  AND i.size_id IS NOT DISTINCT FROM l.size_id
  AND i.process_id IS NOT DISTINCT FROM l.process_id;

ALTER TABLE order_items
    ALTER COLUMN sku_id SET NOT NULL,
    ALTER COLUMN category_name SET NOT NULL,
    ALTER COLUMN style_name SET NOT NULL,
    ALTER COLUMN sku_code SET NOT NULL,
    ALTER COLUMN attributes SET NOT NULL,
    DROP COLUMN product_id, DROP COLUMN audience_id, DROP COLUMN size_id, DROP COLUMN process_id;

DROP TABLE products, audiences, sizes, processes;

-- +goose Down
-- +goose StatementBegin
DO $$ BEGIN
    RAISE EXCEPTION '无法无损降级：旧架构不能还原款式、自定义规格和订单快照；请使用升级前的数据库备份。';
END $$;
-- +goose StatementEnd
