package customer

import (
	"context"
	"strings"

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

type UpsertInput struct {
	Name   string
	Phone  string
	Wechat string
	Notes  string
}

func (s *Service) List(ctx context.Context, q string) ([]model.Customer, error) {
	return s.repo.List(ctx, q)
}

func (s *Service) Get(ctx context.Context, id uint64) (model.Customer, error) {
	row, err := s.repo.Get(ctx, id)
	if err == gorm.ErrRecordNotFound {
		return row, apperr.NotFound("客户不存在")
	}
	return row, err
}

func (s *Service) Create(ctx context.Context, in UpsertInput) (model.Customer, error) {
	row, err := normalize(in)
	if err != nil {
		return model.Customer{}, err
	}
	if err := s.repo.Create(ctx, &row); err != nil {
		return model.Customer{}, err
	}
	return row, nil
}

func (s *Service) Update(ctx context.Context, id uint64, in UpsertInput) (model.Customer, error) {
	row, err := s.Get(ctx, id)
	if err != nil {
		return row, err
	}
	next, err := normalize(in)
	if err != nil {
		return row, err
	}
	row.Name = next.Name
	row.Phone = next.Phone
	row.Wechat = next.Wechat
	row.Notes = next.Notes
	if err := s.repo.Save(ctx, &row); err != nil {
		return row, err
	}
	return row, nil
}

func (s *Service) Delete(ctx context.Context, id uint64) error {
	if _, err := s.Get(ctx, id); err != nil {
		return err
	}
	has, err := s.repo.HasOrders(ctx, id)
	if err != nil {
		return err
	}
	if has {
		return apperr.Conflict("该客户已有订单，无法删除")
	}
	return s.repo.Delete(ctx, id)
}

func normalize(in UpsertInput) (model.Customer, error) {
	name := strings.TrimSpace(in.Name)
	if name == "" {
		return model.Customer{}, apperr.Invalid("客户姓名不能为空")
	}
	return model.Customer{
		Name:   name,
		Phone:  strings.TrimSpace(in.Phone),
		Wechat: strings.TrimSpace(in.Wechat),
		Notes:  strings.TrimSpace(in.Notes),
	}, nil
}
