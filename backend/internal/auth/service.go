package auth

import (
	"context"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"

	"cloth-order-manager/internal/apperr"
	"cloth-order-manager/internal/model"
)

type Principal struct {
	ID          uint64     `json:"id"`
	Username    string     `json:"username"`
	DisplayName string     `json:"displayName"`
	Role        model.Role `json:"role"`
}

type Claims struct {
	Principal
	jwt.RegisteredClaims
}

type Service struct {
	db     *gorm.DB
	secret []byte
	ttl    time.Duration
}

func NewService(db *gorm.DB, secret string, ttl time.Duration) *Service {
	return &Service{db: db, secret: []byte(secret), ttl: ttl}
}

func (s *Service) Login(ctx context.Context, username, password string) (token string, user Principal, err error) {
	username = strings.TrimSpace(username)
	if username == "" || password == "" {
		return "", Principal{}, apperr.Invalid("请输入用户名和密码")
	}

	var u model.User
	if err := s.db.WithContext(ctx).Where("username = ?", username).First(&u).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return "", Principal{}, apperr.Unauthorized("用户名或密码错误")
		}
		return "", Principal{}, err
	}
	if bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(password)) != nil {
		return "", Principal{}, apperr.Unauthorized("用户名或密码错误")
	}

	p := Principal{ID: u.ID, Username: u.Username, DisplayName: u.DisplayName, Role: u.Role}
	now := time.Now()
	claims := Claims{
		Principal: p,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   u.Username,
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(s.ttl)),
		},
	}
	t := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	signed, err := t.SignedString(s.secret)
	if err != nil {
		return "", Principal{}, err
	}
	return signed, p, nil
}

func (s *Service) Parse(token string) (Principal, error) {
	token = strings.TrimSpace(token)
	if token == "" {
		return Principal{}, apperr.Unauthorized("未登录")
	}
	parsed, err := jwt.ParseWithClaims(token, &Claims{}, func(t *jwt.Token) (any, error) {
		if t.Method != jwt.SigningMethodHS256 {
			return nil, apperr.Unauthorized("登录已失效")
		}
		return s.secret, nil
	})
	if err != nil || !parsed.Valid {
		return Principal{}, apperr.Unauthorized("登录已失效")
	}
	claims, ok := parsed.Claims.(*Claims)
	if !ok {
		return Principal{}, apperr.Unauthorized("登录已失效")
	}
	return claims.Principal, nil
}

func (s *Service) Me(ctx context.Context, id uint64) (Principal, error) {
	var u model.User
	if err := s.db.WithContext(ctx).First(&u, id).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return Principal{}, apperr.Unauthorized("登录已失效")
		}
		return Principal{}, err
	}
	return Principal{ID: u.ID, Username: u.Username, DisplayName: u.DisplayName, Role: u.Role}, nil
}
