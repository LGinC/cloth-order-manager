package order

import (
	"context"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"

	"cloth-order-manager/internal/apperr"
	"cloth-order-manager/internal/model"
)

type Service struct {
	repo *Repo
}

func NewService(repo *Repo) *Service {
	return &Service{repo: repo}
}

type ItemInput struct {
	ID       uint64  `json:"id"`
	SKUID    uint64  `json:"skuId"`
	Quantity int     `json:"quantity"`
	Remark   *string `json:"remark"`
}

type CreateInput struct {
	CustomerID   uint64      `json:"customerId"`
	CustomerName string      `json:"customerName"`
	OrderDate    string      `json:"orderDate"`
	Notes        string      `json:"notes"`
	Items        []ItemInput `json:"items"`
}

type UpdateInput struct {
	CreateInput
	UpdatedAt time.Time `json:"updatedAt"`
}

func (s *Service) List(ctx context.Context, openOnly bool, date, status string) ([]DTO, error) {
	rows, err := s.repo.List(ctx, openOnly, date, status)
	if err != nil {
		return nil, err
	}
	out := make([]DTO, 0, len(rows))
	for _, r := range rows {
		out = append(out, toDTO(r))
	}
	return out, nil
}

func (s *Service) Get(ctx context.Context, id uint64) (DTO, error) {
	row, err := s.repo.Get(ctx, id)
	if err == gorm.ErrRecordNotFound {
		return DTO{}, apperr.NotFound("订单不存在")
	}
	if err != nil {
		return DTO{}, err
	}
	return toDTO(row), nil
}

func (s *Service) Create(ctx context.Context, in CreateInput) (DTO, error) {
	return s.save(ctx, 0, in, time.Time{})
}

func (s *Service) Update(ctx context.Context, id uint64, in UpdateInput) (DTO, error) {
	if in.UpdatedAt.IsZero() {
		return DTO{}, apperr.Invalid("缺少订单版本，请重新打开订单")
	}
	return s.save(ctx, id, in.CreateInput, in.UpdatedAt)
}

func (s *Service) save(ctx context.Context, id uint64, in CreateInput, version time.Time) (DTO, error) {
	if len(in.Items) == 0 {
		return DTO{}, apperr.Invalid("至少添加一条明细")
	}

	date, err := parseDate(in.OrderDate)
	if err != nil {
		return DTO{}, err
	}

	in.CustomerName = strings.TrimSpace(in.CustomerName)
	in.Notes = strings.TrimSpace(in.Notes)
	if in.CustomerID == 0 && in.CustomerName == "" {
		return DTO{}, apperr.Invalid("请选择或填写客户")
	}
	for i, it := range in.Items {
		if it.SKUID == 0 {
			return DTO{}, apperr.Invalid("第" + strconv.Itoa(i+1) + "条请选择款号（SKU）")
		}
		if it.Quantity <= 0 || it.Quantity > 2147483647 {
			return DTO{}, apperr.Invalid("第" + strconv.Itoa(i+1) + "条数量须为 1 至 2147483647 的正整数")
		}
	}

	row, err := s.repo.Save(ctx, id, in, date, version)
	if err == gorm.ErrRecordNotFound {
		return DTO{}, apperr.NotFound("订单不存在")
	}
	if err != nil {
		return DTO{}, err
	}
	return toDTO(row), nil
}

func (s *Service) UpdateStatus(ctx context.Context, id uint64, status string, version time.Time) (DTO, error) {
	st := model.OrderStatus(status)
	if !st.Valid() {
		return DTO{}, apperr.Invalid("状态不正确")
	}
	row, err := s.repo.UpdateStatus(ctx, id, st, version)
	if err == gorm.ErrRecordNotFound {
		return DTO{}, apperr.NotFound("订单不存在")
	}
	if err != nil {
		return DTO{}, err
	}
	return toDTO(row), nil
}

func (s *Service) Summary(ctx context.Context, status string) ([]ItemDTO, error) {
	stage := model.OrderStatus(status)
	if stage == "" {
		stage = model.StatusPending
	}
	if !stage.Open() {
		return nil, apperr.Invalid("请选择待生产、生产中或待取")
	}
	rows, err := s.repo.Summary(ctx, stage)
	if err != nil {
		return nil, err
	}
	return itemDTOs(rows), nil
}

func parseDate(s string) (time.Time, error) {
	s = strings.TrimSpace(s)
	if s == "" {
		now := time.Now()
		return time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC), nil
	}
	t, err := time.Parse("2006-01-02", s)
	if err != nil {
		return time.Time{}, apperr.Invalid("日期格式应为 YYYY-MM-DD")
	}
	return t, nil
}
