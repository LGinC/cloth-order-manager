package httpapi

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
	"gorm.io/gorm"

	"cloth-order-manager/internal/auth"
	"cloth-order-manager/internal/cache"
	"cloth-order-manager/internal/catalog"
	"cloth-order-manager/internal/config"
	"cloth-order-manager/internal/customer"
	"cloth-order-manager/internal/order"
	"cloth-order-manager/internal/web"
)

type Deps struct {
	DB    *gorm.DB
	Cfg   config.Config
	Redis *redis.Client
}

func NewRouter(d Deps) *gin.Engine {
	if d.Cfg.AppEnv == "prod" {
		gin.SetMode(gin.ReleaseMode)
	}

	r := gin.New()
	r.Use(gin.Logger(), gin.Recovery())
	r.Use(cors.New(cors.Config{
		AllowOrigins:     d.Cfg.CORSOrigins,
		AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Authorization"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	r.GET("/health", func(c *gin.Context) {
		payload := gin.H{"status": "ok", "postgres": "ok", "redis": "disabled"}
		sqlDB, err := d.DB.DB()
		if err != nil || sqlDB.Ping() != nil {
			payload["status"] = "degraded"
			payload["postgres"] = "error"
			c.JSON(http.StatusServiceUnavailable, payload)
			return
		}
		if d.Redis != nil {
			if err := cache.Ping(context.Background(), d.Redis); err != nil {
				payload["status"] = "degraded"
				payload["redis"] = "error"
				c.JSON(http.StatusServiceUnavailable, payload)
				return
			}
			payload["redis"] = "ok"
		}
		c.JSON(http.StatusOK, payload)
	})

	authSvc := auth.NewService(d.DB, d.Cfg.JWTSecret, d.Cfg.JWTTTL)
	authH := auth.NewHandler(authSvc)
	custH := customer.NewHandler(customer.NewService(customer.NewRepo(d.DB)))
	catH := catalog.NewHandler(d.DB)
	ordH := order.NewHandler(order.NewService(order.NewRepo(d.DB)))

	v1 := r.Group("/api/v1")
	v1.POST("/auth/login", authH.Login)

	authed := v1.Group("")
	authed.Use(requireAuth(authSvc))
	authed.GET("/auth/me", authH.Me)
	authed.GET("/catalog", catH.Get)
	authed.POST("/catalog/products", catH.CreateProduct)
	authed.POST("/categories", catH.Category)
	authed.PUT("/categories/:id", catH.Category)
	authed.POST("/styles", catH.Style)
	authed.PUT("/styles/:id", catH.Style)
	authed.POST("/skus", catH.SKU)
	authed.PUT("/skus/:id", catH.SKU)
	authed.GET("/customers", custH.List)
	authed.POST("/customers", custH.Create)
	authed.GET("/customers/:id", custH.Get)
	authed.PUT("/customers/:id", custH.Update)
	authed.DELETE("/customers/:id", custH.Delete)
	authed.GET("/orders", ordH.List)
	authed.POST("/orders", ordH.Create)
	authed.GET("/orders/summary", ordH.Summary)
	authed.GET("/orders/:id", ordH.Get)
	authed.PUT("/orders/:id", ordH.Update)
	authed.PATCH("/orders/:id/status", ordH.UpdateStatus)

	r.NoRoute(serveFrontend(d.Cfg.WebRoot))
	return r
}

func requireAuth(svc *auth.Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		header := c.GetHeader("Authorization")
		token := strings.TrimPrefix(header, "Bearer ")
		if token == header {
			token = ""
		}
		p, err := svc.Parse(strings.TrimSpace(token))
		if err != nil {
			web.FailErr(c, err)
			c.Abort()
			return
		}
		auth.SetPrincipal(c, p)
		c.Next()
	}
}
