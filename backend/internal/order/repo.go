package order

import (
	"context"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"cloth-order-manager/internal/apperr"
	"cloth-order-manager/internal/model"
)

type Repo struct {
	db *gorm.DB
}

func NewRepo(db *gorm.DB) *Repo {
	return &Repo{db: db}
}

func (r *Repo) List(ctx context.Context, openOnly bool, date string, status string) ([]model.Order, error) {
	var rows []model.Order
	tx := r.withPreload(r.db.WithContext(ctx)).Order("order_date desc, id desc")
	if openOnly {
		tx = tx.Where("status IN ?", []model.OrderStatus{model.StatusPending, model.StatusInProgress, model.StatusReady})
	}
	if status != "" {
		tx = tx.Where("status = ?", status)
	}
	if date != "" {
		tx = tx.Where("order_date = ?", date)
	}
	err := tx.Find(&rows).Error
	return rows, err
}

func (r *Repo) Get(ctx context.Context, id uint64) (model.Order, error) {
	var row model.Order
	err := r.withPreload(r.db.WithContext(ctx)).First(&row, id).Error
	return row, err
}

func (r *Repo) Save(ctx context.Context, id uint64, in CreateInput, date, version time.Time) (model.Order, error) {
	var out model.Order
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var order model.Order
		if id != 0 {
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Preload("Items").First(&order, id).Error; err != nil {
				return err
			}
			if order.Status != model.StatusPending {
				return apperr.Conflict("只有待生产订单可以修改，请返回详情查看进度")
			}
			if !version.Equal(order.UpdatedAt) {
				return apperr.Conflict("订单已被他人修改，请返回详情重新核对")
			}
		}

		customerID := in.CustomerID
		if customerID == 0 {
			c := model.Customer{Name: in.CustomerName}
			if err := tx.Create(&c).Error; err != nil {
				return err
			}
			customerID = c.ID
		} else if err := tx.Select("id").First(&model.Customer{}, customerID).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				return apperr.NotFound("客户不存在")
			}
			return err
		}

		if id == 0 {
			no, err := nextOrderNo(tx, date)
			if err != nil {
				return err
			}
			order = model.Order{OrderNo: no, Status: model.StatusPending, CustomerID: customerID, OrderDate: date, Notes: in.Notes}
			if err := tx.Create(&order).Error; err != nil {
				return err
			}
		} else if err := tx.Model(&order).Omit(clause.Associations).Updates(map[string]any{"customer_id": customerID, "order_date": date, "notes": in.Notes}).Error; err != nil {
			return err
		}
		if err := saveItems(tx, order, in.Items); err != nil {
			return err
		}
		return r.withPreload(tx).First(&out, order.ID).Error
	})
	return out, err
}

func saveItems(tx *gorm.DB, order model.Order, input []ItemInput) error {
	previous := make(map[uint64]model.OrderItem, len(order.Items))
	for _, item := range order.Items {
		previous[item.ID] = item
	}
	ids := make([]uint64, 0, len(input))
	for _, line := range input {
		if previous[line.ID].SKUID != line.SKUID {
			ids = append(ids, line.SKUID)
		}
	}
	var skus []model.SKU
	if len(ids) > 0 {
		if err := tx.Joins("Style").Joins("Style.Category").Find(&skus, ids).Error; err != nil {
			return err
		}
	}
	byID := make(map[uint64]model.SKU, len(skus))
	for _, sku := range skus {
		byID[sku.ID] = sku
	}
	rows := make([]model.OrderItem, 0, len(input))
	for i, line := range input {
		item, exists := previous[line.ID]
		if line.ID != 0 && !exists {
			return apperr.Invalid(fmt.Sprintf("第%d条明细不属于本单或已重复", i+1))
		}
		delete(previous, line.ID)
		// 没有换款号的行沿用下单快照，新加或换款的行才从目录取规格和单位。
		if item.SKUID != line.SKUID {
			sku, ok := byID[line.SKUID]
			if !ok {
				return apperr.Invalid(fmt.Sprintf("第%d条款号不存在，请重新选择", i+1))
			}
			snapshot := sku.OrderItem(line.Quantity)
			snapshot.Remark = item.Remark
			item = snapshot
		}
		item.ID, item.OrderID, item.Quantity = line.ID, order.ID, line.Quantity
		if line.Remark != nil {
			item.Remark = strings.TrimSpace(*line.Remark)
		}
		rows = append(rows, item)
	}
	if len(previous) > 0 {
		removed := make([]uint64, 0, len(previous))
		for id := range previous {
			removed = append(removed, id)
		}
		if err := tx.Where("order_id = ? AND id IN ?", order.ID, removed).Delete(&model.OrderItem{}).Error; err != nil {
			return err
		}
	}
	return tx.Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "id"}}, UpdateAll: true}).Create(&rows).Error
}

func (r *Repo) UpdateStatus(ctx context.Context, id uint64, status model.OrderStatus, version time.Time) (model.Order, error) {
	var out model.Order
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var current model.Order
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&current, id).Error; err != nil {
			return err
		}
		if current.Status != status {
			if !version.IsZero() && !version.Equal(current.UpdatedAt) {
				return apperr.Conflict("订单已被他人更新，请核对最新明细和状态")
			}
			if !current.Status.CanAdvanceTo(status) {
				return apperr.Conflict("订单状态已变化，请刷新后核对")
			}
			if err := tx.Model(&current).Update("status", status).Error; err != nil {
				return err
			}
		}
		return r.withPreload(tx).First(&out, id).Error
	})
	return out, err
}

func (r *Repo) Summary(ctx context.Context, stage model.OrderStatus) ([]model.OrderItem, error) {
	var rows []model.OrderItem
	err := r.db.WithContext(ctx).Raw(`
		SELECT MIN(oi.id) AS id, oi.sku_id, oi.category_name, oi.style_name, oi.sku_code,
		       oi.attributes, oi.unit, SUM(oi.quantity) AS quantity
		FROM order_items oi
		JOIN orders o ON o.id = oi.order_id
		WHERE o.status = ?
		GROUP BY oi.sku_id, oi.category_name, oi.style_name, oi.sku_code, oi.attributes, oi.unit
		ORDER BY oi.category_name, oi.style_name, oi.sku_code, oi.attributes, oi.unit, id
	`, stage).Scan(&rows).Error
	return rows, err
}

func (r *Repo) withPreload(tx *gorm.DB) *gorm.DB {
	return tx.
		Preload("Customer").
		Preload("Items", func(db *gorm.DB) *gorm.DB {
			return db.Order("id")
		})
}

func nextOrderNo(tx *gorm.DB, date time.Time) (string, error) {
	prefix := date.Format("20060102")
	// 改下单日期不能改原单号。按编号前缀取序号，并串行分配当天的新号。
	if err := tx.Exec("SELECT pg_advisory_xact_lock(?)", date.Unix()/86400).Error; err != nil {
		return "", err
	}
	var last int64
	if err := tx.Raw("SELECT COALESCE(MAX(substring(order_no from ?)::bigint), 0) FROM orders WHERE order_no LIKE ?",
		"^ORD-"+prefix+"-([0-9]{1,18})$", "ORD-"+prefix+"-%").Scan(&last).Error; err != nil {
		return "", err
	}
	return fmt.Sprintf("ORD-%s-%04d", prefix, last+1), nil
}
