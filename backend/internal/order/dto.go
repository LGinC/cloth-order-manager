package order

import (
	"time"

	"cloth-order-manager/internal/model"
)

type ItemDTO struct {
	model.OrderItem
	Label string `json:"label"`
}

type DTO struct {
	ID         uint64    `json:"id"`
	OrderNo    string    `json:"orderNo"`
	CustomerID uint64    `json:"customerId"`
	Customer   string    `json:"customer"`
	Phone      string    `json:"phone"`
	Wechat     string    `json:"wechat"`
	Status     string    `json:"status"`
	OrderDate  string    `json:"orderDate"`
	Notes      string    `json:"notes"`
	Items      []ItemDTO `json:"items"`
	CreatedAt  time.Time `json:"createdAt"`
	UpdatedAt  time.Time `json:"updatedAt"`
}

func toDTO(o model.Order) DTO {
	return DTO{
		ID:         o.ID,
		OrderNo:    o.OrderNo,
		CustomerID: o.CustomerID,
		Customer:   o.Customer.Name,
		Phone:      o.Customer.Phone,
		Wechat:     o.Customer.Wechat,
		Status:     string(o.Status),
		OrderDate:  o.OrderDate.Format("2006-01-02"),
		Notes:      o.Notes,
		Items:      itemDTOs(o.Items),
		CreatedAt:  o.CreatedAt,
		UpdatedAt:  o.UpdatedAt,
	}
}

func itemDTOs(items []model.OrderItem) []ItemDTO {
	out := make([]ItemDTO, len(items))
	for i, it := range items {
		out[i] = ItemDTO{OrderItem: it, Label: FormatItem(it)}
	}
	return out
}
