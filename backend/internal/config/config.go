package config

import (
	"os"
	"path/filepath"
	"strings"
	"time"
)

type Config struct {
	AppEnv      string
	HTTPAddr    string
	WebRoot     string
	DatabaseDSN string
	JWTSecret   string
	JWTTTL      time.Duration
	CORSOrigins []string
	RedisAddr   string
}

func Load() Config {
	ttl := 72 * time.Hour
	if v := os.Getenv("JWT_TTL"); v != "" {
		if d, err := time.ParseDuration(v); err == nil {
			ttl = d
		}
	}

	origins := []string{"http://localhost:5173"}
	if v := os.Getenv("CORS_ORIGINS"); v != "" {
		parts := strings.Split(v, ",")
		origins = origins[:0]
		for _, p := range parts {
			p = strings.TrimSpace(p)
			if p != "" {
				origins = append(origins, p)
			}
		}
	}

	return Config{
		AppEnv:      getenv("APP_ENV", "dev"),
		HTTPAddr:    getenv("HTTP_ADDR", ":8080"),
		WebRoot:     webRoot(),
		DatabaseDSN: getenv("DATABASE_DSN", "postgres://cloth:cloth@127.0.0.1:5433/cloth_order?sslmode=disable"),
		JWTSecret:   getenv("JWT_SECRET", "dev-secret-change-me"),
		JWTTTL:      ttl,
		CORSOrigins: origins,
		RedisAddr:   strings.TrimSpace(os.Getenv("REDIS_ADDR")),
	}
}

func webRoot() string {
	if dir := strings.TrimSpace(os.Getenv("WEB_ROOT")); dir != "" {
		return dir
	}
	// 发布包放在可执行文件旁；go run 的临时可执行文件旁没有 wwwroot。
	if exe, err := os.Executable(); err == nil {
		dir := filepath.Join(filepath.Dir(exe), "wwwroot")
		if info, err := os.Stat(dir); err == nil && info.IsDir() {
			return dir
		}
	}
	return "wwwroot"
}

func getenv(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}
