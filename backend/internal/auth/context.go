package auth

import (
	"github.com/gin-gonic/gin"
)

const ctxKey = "principal"

func SetPrincipal(c *gin.Context, p Principal) {
	c.Set(ctxKey, p)
}

func PrincipalFrom(c *gin.Context) (Principal, bool) {
	v, ok := c.Get(ctxKey)
	if !ok {
		return Principal{}, false
	}
	p, ok := v.(Principal)
	return p, ok
}

func MustPrincipal(c *gin.Context) Principal {
	p, ok := PrincipalFrom(c)
	if !ok {
		return Principal{}
	}
	return p
}
