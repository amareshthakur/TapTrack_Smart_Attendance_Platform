package middleware

import (
	"strings"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

// CORSMiddleware configures CORS based on environment
func CORSMiddleware() gin.HandlerFunc {
	config := cors.DefaultConfig()

	// Dynamic origin checking — allows:
	//   - localhost (any port) for dev
	//   - Any *.vercel.app domain (covers production + preview deploys)
	config.AllowOriginFunc = func(origin string) bool {
		if origin == "" {
			return false
		}
		// Allow localhost for development
		if strings.HasPrefix(origin, "http://localhost:") ||
			strings.HasPrefix(origin, "http://127.0.0.1:") {
			return true
		}
		// Allow any Vercel deployment URL (production or preview)
		if strings.HasSuffix(origin, ".vercel.app") &&
			strings.HasPrefix(origin, "https://") {
			return true
		}
		// Allow Railway deployment URLs
		if strings.HasSuffix(origin, ".railway.app") &&
			strings.HasPrefix(origin, "https://") {
			return true
		}
		return false
	}

	config.AllowMethods = []string{"GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"}
	config.AllowHeaders = []string{"Origin", "Content-Length", "Content-Type", "Authorization", "X-Request-ID"}
	config.ExposeHeaders = []string{"X-Request-ID", "X-RateLimit-Limit", "X-RateLimit-Window", "Retry-After"}
	config.AllowCredentials = true
	config.MaxAge = 12 * 3600 // 12 hours preflight cache

	return cors.New(config)
}
