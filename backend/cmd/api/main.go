package main

import (
	"log"
	"log/slog"
	"os"
	"path/filepath"

	"github.com/joho/godotenv"

	"cloth-order-manager/internal/cache"
	"cloth-order-manager/internal/config"
	"cloth-order-manager/internal/db"
	"cloth-order-manager/internal/httpapi"
)

func main() {
	loadDotEnv()
	cfg := config.Load()

	gdb, err := db.Open(cfg.DatabaseDSN)
	if err != nil {
		log.Fatal(err)
	}
	sqlDB, err := gdb.DB()
	if err != nil {
		log.Fatal(err)
	}
	if err := db.Migrate(sqlDB); err != nil {
		log.Fatal(err)
	}
	if err := db.Seed(gdb); err != nil {
		log.Fatal(err)
	}

	rdb := cache.Optional(cfg.RedisAddr)
	if rdb != nil {
		slog.Info("redis enabled", "addr", cfg.RedisAddr)
	}

	r := httpapi.NewRouter(httpapi.Deps{DB: gdb, Cfg: cfg, Redis: rdb})
	slog.Info("api listening", "addr", cfg.HTTPAddr)
	if err := r.Run(cfg.HTTPAddr); err != nil {
		log.Fatal(err)
	}
}

func loadDotEnv() {
	candidates := []string{".env", filepath.Join("backend", ".env"), filepath.Join("..", ".env")}
	for _, p := range candidates {
		if _, err := os.Stat(p); err == nil {
			_ = godotenv.Load(p)
			return
		}
	}
}
