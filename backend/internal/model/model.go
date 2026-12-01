package model

import (
	"maps"
	"time"
)

type Role string

const (
	RoleOwner Role = "owner"
	RoleClerk Role = "clerk"
)

type OrderStatus string

const (
	StatusPending    OrderStatus = "pending"
	StatusInProgress OrderStatus = "in_progress"
	StatusReady      OrderStatus = "ready"
	StatusCompleted  OrderStatus = "completed"
	StatusCancelled  OrderStatus = "cancelled"
)

func (s OrderStatus) Valid() bool {
	switch s {
	case StatusPending, StatusInProgress, StatusReady, StatusCompleted, StatusCancelled:
		return true
	default:
		return false
	}
}

func (s OrderStatus) Open() bool {
	return s == StatusPending || s == StatusInProgress || s == StatusReady
}

func (s OrderStatus) CanAdvanceTo(next OrderStatus) bool {
	if next == StatusCancelled {
		return s.Open()
	}
	return (s == StatusPending && next == StatusInProgress) ||
		(s == StatusInProgress && next == StatusReady) ||
		(s == StatusReady && next == StatusCompleted)
}

type User struct {
	ID           uint64    `json:"id"`
	Username     string    `json:"username"`
	PasswordHash string    `json:"-"`
	DisplayName  string    `json:"displayName"`
	Role         Role      `json:"role"`
	CreatedAt    time.Time `json:"createdAt"`
	UpdatedAt    time.Time `json:"updatedAt"`
}

type Customer struct {
	ID        uint64    `json:"id"`
	Name      string    `json:"name"`
	Phone     string    `json:"phone"`
	Wechat    string    `json:"wechat"`
	Notes     string    `json:"notes"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type Category struct {
	ID   uint64 `json:"id"`
	Name string `json:"name"`
}

type Style struct {
	ID         uint64   `json:"id"`
	CategoryID uint64   `json:"categoryId"`
	Name       string   `json:"name"`
	Unit       string   `json:"unit"`
	Category   Category `json:"-"`
}

type SKU struct {
	ID         uint64            `json:"id"`
	StyleID    uint64            `json:"styleId"`
	Code       string            `json:"code"`
	Attributes map[string]string `json:"attributes" gorm:"serializer:json;type:jsonb"`
	Style      Style             `json:"-"`
}

type Order struct {
	ID         uint64      `json:"id"`
	OrderNo    string      `json:"orderNo"`
	CustomerID uint64      `json:"customerId"`
	Customer   Customer    `json:"customer"`
	Status     OrderStatus `json:"status"`
	OrderDate  time.Time   `json:"-"`
	Notes      string      `json:"notes"`
	Items      []OrderItem `json:"items"`
	CreatedAt  time.Time   `json:"createdAt"`
	UpdatedAt  time.Time   `json:"updatedAt"`
}

type OrderItem struct {
	ID           uint64            `json:"id"`
	OrderID      uint64            `json:"orderId"`
	SKUID        uint64            `json:"skuId" gorm:"column:sku_id"`
	CategoryName string            `json:"category"`
	StyleName    string            `json:"style"`
	SKUCode      string            `json:"skuCode"`
	Attributes   map[string]string `json:"attributes" gorm:"serializer:json;type:jsonb"`
	Quantity     int               `json:"quantity"`
	Unit         string            `json:"unit"`
	Remark       string            `json:"remark"`
}

func (sku SKU) OrderItem(quantity int) OrderItem {
	return OrderItem{
		SKUID: sku.ID, CategoryName: sku.Style.Category.Name, StyleName: sku.Style.Name,
		SKUCode: sku.Code, Attributes: maps.Clone(sku.Attributes), Quantity: quantity, Unit: sku.Style.Unit,
	}
}
