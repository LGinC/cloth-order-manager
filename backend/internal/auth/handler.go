package auth

import (
	"github.com/gin-gonic/gin"

	"cloth-order-manager/internal/web"
)

type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

type loginReq struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

func (h *Handler) Login(c *gin.Context) {
	var req loginReq
	if err := c.ShouldBindJSON(&req); err != nil {
		web.Fail(c, 400, "请输入用户名和密码")
		return
	}
	token, user, err := h.svc.Login(c.Request.Context(), req.Username, req.Password)
	if err != nil {
		web.FailErr(c, err)
		return
	}
	web.OK(c, gin.H{"token": token, "user": user})
}

func (h *Handler) Me(c *gin.Context) {
	p := MustPrincipal(c)
	user, err := h.svc.Me(c.Request.Context(), p.ID)
	if err != nil {
		web.FailErr(c, err)
		return
	}
	web.OK(c, user)
}
