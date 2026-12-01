package customer

import (
	"strconv"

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

type upsertReq struct {
	Name   string `json:"name"`
	Phone  string `json:"phone"`
	Wechat string `json:"wechat"`
	Notes  string `json:"notes"`
}

func (h *Handler) List(c *gin.Context) {
	rows, err := h.svc.List(c.Request.Context(), c.Query("q"))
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
	var req upsertReq
	if err := c.ShouldBindJSON(&req); err != nil {
		web.Fail(c, 400, "请求格式不正确")
		return
	}
	row, err := h.svc.Create(c.Request.Context(), UpsertInput(req))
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
	var req upsertReq
	if err := c.ShouldBindJSON(&req); err != nil {
		web.Fail(c, 400, "请求格式不正确")
		return
	}
	row, err := h.svc.Update(c.Request.Context(), id, UpsertInput(req))
	if err != nil {
		web.FailErr(c, err)
		return
	}
	web.OK(c, row)
}

func (h *Handler) Delete(c *gin.Context) {
	id, err := parseID(c)
	if err != nil {
		web.FailErr(c, err)
		return
	}
	if err := h.svc.Delete(c.Request.Context(), id); err != nil {
		web.FailErr(c, err)
		return
	}
	web.OK(c, gin.H{"id": id})
}

func parseID(c *gin.Context) (uint64, error) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil || id == 0 {
		return 0, apperr.Invalid("客户 ID 不正确")
	}
	return id, nil
}
