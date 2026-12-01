package order

import (
	"strconv"
	"time"

	"github.com/gin-gonic/gin"

	"cloth-order-manager/internal/apperr"
	"cloth-order-manager/internal/web"
)

type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

func (h *Handler) List(c *gin.Context) {
	openOnly := c.Query("open") != "0"
	if c.Query("status") != "" {
		openOnly = false
	}
	rows, err := h.svc.List(c.Request.Context(), openOnly, c.Query("date"), c.Query("status"))
	if err != nil {
		web.FailErr(c, err)
		return
	}
	web.OK(c, rows)
}

func (h *Handler) Summary(c *gin.Context) {
	rows, err := h.svc.Summary(c.Request.Context(), c.Query("status"))
	if err != nil {
		web.FailErr(c, err)
		return
	}
	web.OK(c, rows)
}

func (h *Handler) Get(c *gin.Context) {
	id, err := parseID(c)
	if err != nil {
		web.FailErr(c, err)
		return
	}
	row, err := h.svc.Get(c.Request.Context(), id)
	if err != nil {
		web.FailErr(c, err)
		return
	}
	web.OK(c, row)
}

func (h *Handler) Create(c *gin.Context) {
	var req CreateInput
	if err := c.ShouldBindJSON(&req); err != nil {
		web.Fail(c, 400, "请求格式不正确")
		return
	}
	row, err := h.svc.Create(c.Request.Context(), req)
	if err != nil {
		web.FailErr(c, err)
		return
	}
	web.Created(c, row)
}

func (h *Handler) Update(c *gin.Context) {
	id, err := parseID(c)
	if err != nil {
		web.FailErr(c, err)
		return
	}
	var req UpdateInput
	if err := c.ShouldBindJSON(&req); err != nil {
		web.Fail(c, 400, "订单格式不正确，请检查数量和日期")
		return
	}
	row, err := h.svc.Update(c.Request.Context(), id, req)
	if err != nil {
		web.FailErr(c, err)
		return
	}
	web.OK(c, row)
}

type statusReq struct {
	Status    string    `json:"status"`
	UpdatedAt time.Time `json:"updatedAt"`
}

func (h *Handler) UpdateStatus(c *gin.Context) {
	id, err := parseID(c)
	if err != nil {
		web.FailErr(c, err)
		return
	}
	var req statusReq
	if err := c.ShouldBindJSON(&req); err != nil {
		web.Fail(c, 400, "请求格式不正确")
		return
	}
	row, err := h.svc.UpdateStatus(c.Request.Context(), id, req.Status, req.UpdatedAt)
	if err != nil {
		web.FailErr(c, err)
		return
	}
	web.OK(c, row)
}

func parseID(c *gin.Context) (uint64, error) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil || id == 0 {
		return 0, apperr.Invalid("订单 ID 不正确")
	}
	return id, nil
}
