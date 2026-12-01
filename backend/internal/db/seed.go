package db

import (
	"fmt"
	"math/rand/v2"
	"time"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"

	"cloth-order-manager/internal/model"
)

func Seed(gdb *gorm.DB) error {
	return gdb.Transaction(seedIfEmpty)
}

func seedIfEmpty(tx *gorm.DB) error {
	var n int64
	if err := tx.Model(&model.User{}).Count(&n).Error; err != nil {
		return err
	}
	if n > 0 {
		return nil
	}

	ownerHash, err := bcrypt.GenerateFromPassword([]byte("admin123"), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	clerkHash, err := bcrypt.GenerateFromPassword([]byte("clerk123"), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	users := []model.User{
		{Username: "admin", PasswordHash: string(ownerHash), DisplayName: "老板", Role: model.RoleOwner},
		{Username: "clerk", PasswordHash: string(clerkHash), DisplayName: "接单员", Role: model.RoleClerk},
	}
	if err := tx.Create(&users).Error; err != nil {
		return err
	}

	// 已有目录属于用户；只补初始账号，不插入演示商品或订单。
	if err := tx.Model(&model.Category{}).Count(&n).Error; err != nil {
		return err
	}
	if n > 0 {
		return nil
	}

	skus, err := createDemoCatalog(tx)
	if err != nil {
		return err
	}

	day := time.Now().In(time.Local)
	orderDate := time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, time.UTC)

	demos := []struct {
		customer string
		status   model.OrderStatus
	}{
		{"演示·纸鸢衣铺", model.StatusPending},
		{"演示·松纹衣坊", model.StatusInProgress},
		{"演示·风铃衣舍", model.StatusReady},
	}
	for i, d := range demos {
		o := model.Order{
			OrderNo:   fmt.Sprintf("ORD-%s-%04d", orderDate.Format("20060102"), i+1),
			Customer:  model.Customer{Name: d.customer},
			Status:    d.status,
			OrderDate: orderDate,
		}
		lineCount := 2 + rand.IntN(2)
		for _, index := range rand.Perm(len(skus))[:lineCount] {
			o.Items = append(o.Items, skus[index].OrderItem(1+rand.IntN(12)))
		}
		if err := tx.Create(&o).Error; err != nil {
			return err
		}
	}
	return nil
}

func createDemoCatalog(tx *gorm.DB) ([]model.SKU, error) {
	var skus []model.SKU
	for _, product := range []struct {
		category, style, unit, color, code string
	}{
		{category: "上衣", style: "落肩卫衣", unit: "件", color: "雾蓝", code: "DEMO-HOODIE"},
		{category: "裤装", style: "抽绳休闲裤", unit: "条", color: "岩灰", code: "DEMO-JOGGER"},
		{category: "套装", style: "棉质家居套装", unit: "套", color: "杏色", code: "DEMO-LOUNGE"},
	} {
		style := model.Style{Name: product.style, Unit: product.unit, Category: model.Category{Name: product.category}}
		if err := tx.Create(&style).Error; err != nil {
			return nil, err
		}
		var variants []model.SKU
		for _, size := range []string{"M", "L", "XL"} {
			variants = append(variants, model.SKU{
				StyleID: style.ID, Style: style, Code: product.code + "-" + size,
				Attributes: map[string]string{"颜色": product.color, "尺码": size},
			})
		}
		if err := tx.Omit("Style").Create(&variants).Error; err != nil {
			return nil, err
		}
		skus = append(skus, variants...)
	}
	return skus, nil
}
