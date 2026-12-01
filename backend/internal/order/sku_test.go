package order

import (
	"fmt"
	"maps"
	"net/url"
	"os"
	"testing"
	"time"

	"github.com/pressly/goose/v3"

	"cloth-order-manager/internal/db"
	"cloth-order-manager/internal/model"
	"cloth-order-manager/migrations"
)

// TEST_DATABASE_DSN 接受 PostgreSQL URL；测试只在新建的独立 schema 中迁移数据。
func TestCatalogUpgradeAndOrderSnapshots(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_DSN")
	if dsn == "" {
		t.Skip("需要 TEST_DATABASE_DSN")
	}
	check := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	u, err := url.Parse(dsn)
	check(err)
	base, err := db.Open(dsn)
	check(err)
	pool, err := base.DB()
	check(err)
	defer pool.Close()
	schema := fmt.Sprintf("sku_test_%d", time.Now().UnixNano())
	check(base.Exec("CREATE SCHEMA " + schema).Error)
	defer func() { check(base.Exec("DROP SCHEMA " + schema + " CASCADE").Error) }()
	q := u.Query()
	q.Set("search_path", schema)
	u.RawQuery = q.Encode()
	gdb, err := db.Open(u.String())
	check(err)
	sqlDB, err := gdb.DB()
	check(err)
	defer sqlDB.Close()
	goose.SetBaseFS(migrations.FS)
	check(goose.SetDialect("postgres"))
	check(goose.UpTo(sqlDB, ".", 1))
	check(gdb.Exec(`
		INSERT INTO products (id, name, default_unit) VALUES (41, '圆领衫', '件');
		INSERT INTO sizes (id, name) VALUES (87, 'M');
		INSERT INTO customers (id, name) VALUES (21, '老客户');
		INSERT INTO orders (id, order_no, customer_id, order_date) VALUES (10, '旧订单', 21, '2024-01-01');
		INSERT INTO order_items (order_id, product_id, size_id, quantity, unit, remark)
		VALUES (10, 41, 87, 2, '箱', '原单单位');`).Error)
	check(db.Migrate(sqlDB))
	svc := NewService(NewRepo(gdb))
	ctx := t.Context()
	old, err := svc.Get(ctx, 10)
	check(err)
	if len(old.Items) != 1 {
		t.Fatalf("迁移后明细：%+v", old.Items)
	}
	line := old.Items[0]
	if line.SKUID == 0 || line.CategoryName != "圆领衫" || line.StyleName != "圆领衫" || line.Attributes["尺码"] != "M" || line.Unit != "箱" || line.Quantity != 2 || line.Remark != "原单单位" {
		t.Fatalf("迁移改变了旧单：%+v", line)
	}
	var sku model.SKU
	check(gdb.First(&sku, line.SKUID).Error)
	attrs := map[string]string{"尺码": "M", "颜色": "黑色", "面料": "棉"}
	sku.Code, sku.Attributes = "TEE-BLK-M", attrs
	check(gdb.Select("Code", "Attributes").Updates(&sku).Error)
	place := func(quantity int) DTO {
		t.Helper()
		row, err := svc.Create(ctx, CreateInput{CustomerID: 21, Items: []ItemInput{{SKUID: sku.ID, Quantity: quantity}}})
		check(err)
		return row
	}
	before := place(3)
	sku.Code, sku.Attributes = "TEE-BLU-L", map[string]string{"尺码": "L", "颜色": "蓝色"}
	check(gdb.Select("Code", "Attributes").Updates(&sku).Error)
	check(gdb.Model(&model.Style{}).Where("id = ?", sku.StyleID).Updates(map[string]any{"name": "新款圆领衫", "unit": "套"}).Error)
	after := place(4)
	before, err = svc.Get(ctx, before.ID)
	check(err)
	if got := before.Items[0]; got.SKUCode != "TEE-BLK-M" || got.StyleName != "圆领衫" || got.Unit != "件" || !maps.Equal(got.Attributes, attrs) {
		t.Fatalf("目录编辑改写了订单：%+v", got)
	}
	if got := after.Items[0]; got.SKUCode != sku.Code || got.StyleName != "新款圆领衫" || got.Unit != "套" || !maps.Equal(got.Attributes, sku.Attributes) {
		t.Fatalf("新订单未使用最新 SKU：%+v", got)
	}
	rows, err := svc.Summary(ctx, "")
	check(err)
	quantities := map[string]int{}
	for _, row := range rows {
		quantities[row.SKUCode] = row.Quantity
	}
	if want := map[string]int{line.SKUCode: 2, "TEE-BLK-M": 3, "TEE-BLU-L": 4}; !maps.Equal(quantities, want) {
		t.Fatalf("生产汇总：%v，期望 %v", quantities, want)
	}

	t.Run("待生产改单保留历史快照并按状态移入移出汇总", func(t *testing.T) {
		edit := UpdateInput{UpdatedAt: old.UpdatedAt, CreateInput: CreateInput{
			CustomerID: old.CustomerID, OrderDate: "2024-01-02", Notes: "客户补订一套",
			Items: []ItemInput{{ID: line.ID, SKUID: sku.ID, Quantity: 5}, {SKUID: sku.ID, Quantity: 1}},
		}}
		invalid := edit
		invalid.CustomerID, invalid.CustomerName = 0, "不应建档的客户"
		invalid.Items = []ItemInput{{ID: after.Items[0].ID, SKUID: sku.ID, Quantity: 2}}
		if _, err := svc.Update(ctx, old.ID, invalid); err == nil {
			t.Fatal("允许从另一张单借用明细 ID")
		}
		var customers int64
		if err := gdb.Model(&model.Customer{}).Where("name = ?", invalid.CustomerName).Count(&customers).Error; err != nil || customers != 0 {
			t.Fatalf("改单失败后仍创建了客户：count=%d, err=%v", customers, err)
		}
		corrected, err := svc.Update(ctx, old.ID, edit)
		if err != nil {
			t.Fatal(err)
		}
		if corrected.OrderNo != old.OrderNo || len(corrected.Items) != 2 || corrected.OrderDate != edit.OrderDate {
			t.Fatalf("改单结果：%+v", corrected)
		}
		kept, added := corrected.Items[0], corrected.Items[1]
		if kept.ID != line.ID || kept.Quantity != 5 || kept.Remark != line.Remark || kept.Unit != line.Unit || kept.SKUCode != line.SKUCode || !maps.Equal(kept.Attributes, line.Attributes) || added.SKUCode != sku.Code || added.Unit != "套" {
			t.Fatalf("旧行或新增行快照不正确：%+v", corrected.Items)
		}
		if _, err := svc.Update(ctx, old.ID, edit); err == nil {
			t.Fatal("过期版本覆盖了订单")
		}
		started, err := svc.UpdateStatus(ctx, old.ID, "in_progress", corrected.UpdatedAt)
		if err != nil {
			t.Fatal(err)
		}
		edit.UpdatedAt = started.UpdatedAt
		if _, err := svc.Update(ctx, old.ID, edit); err == nil {
			t.Fatal("允许修改已投产订单")
		}
		if _, err := svc.UpdateStatus(ctx, old.ID, "cancelled", corrected.UpdatedAt); err == nil {
			t.Fatal("过期页面取消了已投产订单")
		}
		if _, err := svc.UpdateStatus(ctx, old.ID, "ready", started.UpdatedAt); err != nil {
			t.Fatal(err)
		}
		if _, err := svc.UpdateStatus(ctx, old.ID, "in_progress", time.Time{}); err == nil {
			t.Fatal("允许状态倒退")
		}
		for _, stage := range []string{"", "in_progress", "ready"} {
			rows, err := svc.Summary(ctx, stage)
			if err != nil {
				t.Fatal(err)
			}
			quantity := 0
			for _, row := range rows {
				if row.SKUCode == line.SKUCode {
					quantity += row.Quantity
				}
			}
			want := 0
			if stage == "ready" {
				want = 5
			}
			if quantity != want {
				t.Fatalf("阶段 %q 的旧款号数量不正确：%+v", stage, rows)
			}
		}
	})
}
