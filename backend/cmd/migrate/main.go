package main

import (
	"log"
	"os"
	"path/filepath"

	"github.com/joho/godotenv"

	"cloth-order-manager/internal/config"
	"cloth-order-manager/internal/db"
)

func main() {
	for _, p := range []string{".env", filepath.Join("backend", ".env"), filepath.Join("..", ".env")} {
		if _, err := os.Stat(p); err == nil {
			_ = godotenv.Load(p)
			break
		}
	}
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
	log.Println("migrate + seed done")
}
