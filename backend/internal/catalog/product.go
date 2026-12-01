package catalog

import (
	"errors"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"cloth-order-manager/internal/apperr"
	"cloth-order-manager/internal/model"
	"cloth-order-manager/internal/web"
)

type productInput struct {
	CategoryID   uint64            `json:"categoryId"`
	CategoryName string            `json:"categoryName"`
	StyleID      uint64            `json:"styleId"`
	StyleName    string            `json:"styleName"`
	Unit         string            `json:"unit"`
	Code         string            `json:"code"`
	Attributes   map[string]string `json:"attributes"`
}

type product struct {
	Category model.Category `json:"category"`
	Style    model.Style    `json:"style"`
	SKU      model.SKU      `json:"sku"`
}

// 录单中补建的分类、款式和款号一起提交，编码冲突时不留下空分类或空款式。
func (h *Handler) CreateProduct(c *gin.Context) {
	var in productInput
	if !bind(c, &in) {
		return
	}
	var result product
	err := h.db.WithContext(c.Request.Context()).Transaction(func(tx *gorm.DB) error {
		if in.CategoryID == 0 {
			result.Category.Name = strings.TrimSpace(in.CategoryName)
			if result.Category.Name == "" {
				return apperr.Invalid("请填写分类名称")
			}
			if err := tx.Create(&result.Category).Error; err != nil {
				return catalogWriteError(err, "分类已存在，请选择已有分类")
			}
		} else if err := tx.Clauses(clause.Locking{Strength: "SHARE"}).First(&result.Category, in.CategoryID).Error; err != nil {
			return err
		}
		if in.StyleID == 0 {
			result.Style = model.Style{CategoryID: result.Category.ID, Name: strings.TrimSpace(in.StyleName), Unit: strings.TrimSpace(in.Unit)}
			if result.Style.Name == "" || result.Style.Unit == "" {
				return apperr.Invalid("请填写款式名称和计量单位")
			}
			if err := tx.Omit(clause.Associations).Create(&result.Style).Error; err != nil {
				return catalogWriteError(err, "此分类已有同名款式，请选择已有款式")
			}
		} else if err := tx.Clauses(clause.Locking{Strength: "SHARE"}).Where("category_id = ?", result.Category.ID).First(&result.Style, in.StyleID).Error; err != nil {
			return err
		}
		result.SKU = model.SKU{StyleID: result.Style.ID, Code: in.Code, Attributes: in.Attributes}
		if err := normalizeSKU(&result.SKU); err != nil {
			return err
		}
		return catalogWriteError(tx.Omit(clause.Associations).Create(&result.SKU).Error, skuConflict)
	})
	if errors.Is(err, gorm.ErrRecordNotFound) {
		err = apperr.Invalid("所选分类或款式已变化，请重新选择")
	}
	if err != nil {
		web.FailErr(c, err)
		return
	}
	web.Created(c, result)
}
