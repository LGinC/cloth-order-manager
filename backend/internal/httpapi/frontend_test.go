package httpapi

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"cloth-order-manager/internal/config"
)

func TestFrontendRouting(t *testing.T) {
	root := filepath.Join(t.TempDir(), "wwwroot")
	router := NewRouter(Deps{Cfg: config.Config{WebRoot: root, CORSOrigins: []string{"http://localhost:5173"}}})
	request := func(method, url string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		router.ServeHTTP(w, httptest.NewRequest(method, url, nil))
		return w
	}
	if got := request("GET", "/").Code; got != http.StatusNotFound {
		t.Fatalf("未构建前端时首页返回 %d", got)
	}
	if err := os.MkdirAll(filepath.Join(root, "assets"), 0755); err != nil {
		t.Fatal(err)
	}
	const index = "<!doctype html><title>订单台账</title>"
	for name, content := range map[string]string{"index.html": index, "assets/app.js": "export {}"} {
		if err := os.WriteFile(filepath.Join(root, name), []byte(content), 0644); err != nil {
			t.Fatal(err)
		}
	}
	for _, url := range []string{"/", "/index.html", "/orders/27/edit?view=all"} {
		w := request("GET", url)
		if w.Code != 200 || w.Body.String() != index || w.Header().Get("Cache-Control") != "no-cache" {
			t.Errorf("GET %s: status=%d, headers=%v, body=%q", url, w.Code, w.Header(), w.Body.String())
		}
	}
	if w := request("GET", "/assets/app.js"); w.Code != 200 || w.Body.String() != "export {}" {
		t.Errorf("静态脚本：%d %q", w.Code, w.Body.String())
	}
	if w := request("HEAD", "/orders/27"); w.Code != 200 || w.Body.Len() != 0 {
		t.Errorf("HEAD 页面：%d %q", w.Code, w.Body.String())
	}
	for _, url := range []string{"/api", "/api/v1/missing", "/health/missing", "/assets/", "/assets/missing", "/missing.js"} {
		if w := request("GET", url); w.Code != 404 || strings.Contains(w.Body.String(), index) {
			t.Errorf("GET %s 意外回退到页面：%d %q", url, w.Code, w.Body.String())
		}
	}
	if got := request("POST", "/login").Code; got != 404 {
		t.Errorf("POST /login: %d", got)
	}
	if got := request("GET", "/api/v1/orders").Code; got != 401 {
		t.Errorf("未登录的 API 请求返回 %d", got)
	}
}
