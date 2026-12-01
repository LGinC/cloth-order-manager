package customer

import (
	"context"
	"strings"

	"gorm.io/gorm"

	"cloth-order-manager/internal/model"
)

type Repo struct {
	db *gorm.DB
}

func NewRepo(db *gorm.DB) *Repo {
	return &Repo{db: db}
}

func (r *Repo) List(ctx context.Context, q string) ([]model.Customer, error) {
	var rows []model.Customer
	tx := r.db.WithContext(ctx).Order("id desc")
	if q = strings.TrimSpace(q); q != "" {
		like := "%" + q + "%"
		tx = tx.Where("name ILIKE ? OR phone ILIKE ? OR wechat ILIKE ?", like, like, like)
	}
	err := tx.Find(&rows).Error
	return rows, err
}

func (r *Repo) Get(ctx context.Context, id uint64) (model.Customer, error) {
	var row model.Customer
	err := r.db.WithContext(ctx).First(&row, id).Error
	return row, err
}

func (r *Repo) Create(ctx context.Context, row *model.Customer) error {
	return r.db.WithContext(ctx).Create(row).Error
}

func (r *Repo) Save(ctx context.Context, row *model.Customer) error {
	return r.db.WithContext(ctx).Save(row).Error
}

func (r *Repo) Delete(ctx context.Context, id uint64) error {
	return r.db.WithContext(ctx).Delete(&model.Customer{}, id).Error
}

func (r *Repo) HasOrders(ctx context.Context, id uint64) (bool, error) {
	var n int64
	err := r.db.WithContext(ctx).Model(&model.Order{}).Where("customer_id = ?", id).Count(&n).Error
	return n > 0, err
}
