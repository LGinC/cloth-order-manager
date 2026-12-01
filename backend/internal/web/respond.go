package web

import (
	"errors"
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"

	"cloth-order-manager/internal/apperr"
)

func OK(c *gin.Context, data any) {
	c.JSON(http.StatusOK, gin.H{"ok": true, "data": data})
}

func Created(c *gin.Context, data any) {
	c.JSON(http.StatusCreated, gin.H{"ok": true, "data": data})
}

func Fail(c *gin.Context, status int, msg string) {
	c.JSON(status, gin.H{"ok": false, "error": msg})
}

func FailErr(c *gin.Context, err error) {
	var ae apperr.Error
	if errors.As(err, &ae) {
		Fail(c, ae.Status, ae.Msg)
		return
	}
	slog.Error("request failed", "err", err, "path", c.Request.URL.Path)
	Fail(c, http.StatusInternalServerError, "服务器错误")
}
