package catalog

import (
	"database/sql"
	"errors"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"cloth-order-manager/internal/apperr"
	"cloth-order-manager/internal/model"
	"cloth-order-manager/internal/web"
)

type Handler struct {
	db *gorm.DB
}

func NewHandler(db *gorm.DB) *Handler {
	return &Handler{db: db}
}

type Snapshot struct {
	Categories []model.Category `json:"categories"`
	Styles     []model.Style    `json:"styles"`
	SKUs       []model.SKU      `json:"skus"`
}

func (h *Handler) Get(c *gin.Context) {
	var out Snapshot
	err := h.db.WithContext(c.Request.Context()).Transaction(func(tx *gorm.DB) error {
		if err := tx.Order("name, id").Find(&out.Categories).Error; err != nil {
			return err
		}
		if err := tx.Order("category_id, name, id").Find(&out.Styles).Error; err != nil {
			return err
		}
		return tx.Order("style_id, code").Find(&out.SKUs).Error
	}, &sql.TxOptions{ReadOnly: true, Isolation: sql.LevelRepeatableRead})
	if err != nil {
		web.FailErr(c, err)
		return
	}
	web.OK(c, out)
}

func (h *Handler) Category(c *gin.Context) {
	var row model.Category
	if !bind(c, &row) {
		return
	}
	row.Name = strings.TrimSpace(row.Name)
	if row.Name == "" {
		web.Fail(c, 400, "请填写分类名称")
		return
	}
	h.save(c, &row, &row.ID, "分类", "分类名称已存在")
}

func (h *Handler) Style(c *gin.Context) {
	var row model.Style
	if !bind(c, &row) {
		return
	}
	row.Name, row.Unit = strings.TrimSpace(row.Name), strings.TrimSpace(row.Unit)
	if row.CategoryID == 0 || row.Name == "" || row.Unit == "" {
		web.Fail(c, 400, "请选择分类，填写款式名称和计量单位")
		return
	}
	h.save(c, &row, &row.ID, "款式", "该分类已有同名款式")
}

func (h *Handler) SKU(c *gin.Context) {
	var row model.SKU
	if !bind(c, &row) {
		return
	}
	if err := normalizeSKU(&row); err != nil {
		web.FailErr(c, err)
		return
	}
	h.save(c, &row, &row.ID, "SKU", skuConflict)
}

const skuConflict = "SKU 编码已存在，或该款式已有相同规格"

func normalizeSKU(row *model.SKU) error {
	row.Code = strings.TrimSpace(row.Code)
	if row.StyleID == 0 || row.Code == "" {
		return apperr.Invalid("请选择款式并填写 SKU 编码")
	}
	attrs := make(map[string]string, len(row.Attributes))
	for key, value := range row.Attributes {
		key, value = strings.TrimSpace(key), strings.TrimSpace(value)
		if key == "" || value == "" {
			return apperr.Invalid("规格名称和值不能为空")
		}
		if _, exists := attrs[key]; exists {
			return apperr.Invalid("规格名称不能重复：" + key)
		}
		attrs[key] = value
	}
	row.Attributes = attrs
	return nil
}

func catalogWriteError(err error, conflict string) error {
	var pg interface{ SQLState() string }
	if errors.As(err, &pg) {
		switch pg.SQLState() {
		case "23505":
			return apperr.Conflict(conflict)
		case "23503":
			return apperr.Invalid("所选分类或款式不存在")
		}
	}
	return err
}

func bind(c *gin.Context, row any) bool {
	if err := c.ShouldBindJSON(row); err != nil {
		web.Fail(c, 400, "请求格式不正确")
		return false
	}
	return true
}

func (h *Handler) save(c *gin.Context, row any, id *uint64, kind, conflict string) {
	db := h.db.WithContext(c.Request.Context()).Omit(clause.Associations)
	raw, update := c.Params.Get("id")
	var res *gorm.DB
	if update {
		n, err := strconv.ParseUint(raw, 10, 63)
		if err != nil || n == 0 {
			web.Fail(c, 400, kind+" ID 不正确")
			return
		}
		*id = n
		res = db.Select("*").Omit("id", clause.Associations).Updates(row)
	} else {
		*id = 0
		res = db.Create(row)
	}
	if err := res.Error; err != nil {
		web.FailErr(c, catalogWriteError(err, conflict))
		return
	}
	if !update {
		web.Created(c, row)
	} else if res.RowsAffected == 0 {
		web.FailErr(c, apperr.NotFound(kind+"不存在"))
	} else {
		web.OK(c, row)
	}
}
