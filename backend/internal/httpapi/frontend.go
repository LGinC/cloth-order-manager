package httpapi

import (
	"errors"
	"io/fs"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"

	"github.com/gin-gonic/gin"
)

func serveFrontend(webRoot string) gin.HandlerFunc {
	return func(c *gin.Context) {
		req := c.Request
		if req.Method != http.MethodGet && req.Method != http.MethodHead {
			return
		}

		name := strings.TrimSuffix(strings.TrimPrefix(req.URL.Path, "/"), "/")
		if name == "" {
			name = "index.html"
		}
		prefix, _, _ := strings.Cut(name, "/")
		if prefix == "api" || prefix == "health" {
			return
		}
		local, err := filepath.Localize(name)
		if err != nil {
			return
		}

		file, err := os.OpenInRoot(webRoot, local)
		// 只有页面路径回退到 React 入口；缺失的脚本、图片等资源仍返回 404。
		if errors.Is(err, fs.ErrNotExist) && prefix != "assets" && path.Ext(name) == "" {
			file, err = os.OpenInRoot(webRoot, "index.html")
		}
		if err != nil {
			return
		}
		defer file.Close()
		info, err := file.Stat()
		if err != nil || !info.Mode().IsRegular() {
			return
		}
		if info.Name() == "index.html" {
			c.Header("Cache-Control", "no-cache")
		}
		http.ServeContent(c.Writer, req, info.Name(), info.ModTime(), file)
	}
}
