package middleware

import (
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// SecurityHeadersMiddleware adds security headers to all responses
func SecurityHeadersMiddleware() gin.HandlerFunc {
	return func(ctx *gin.Context) {
		// Prevent clickjacking attacks
		ctx.Header("X-Frame-Options", "DENY")

		// Prevent MIME type sniffing
		ctx.Header("X-Content-Type-Options", "nosniff")

		// Enable XSS protection
		ctx.Header("X-XSS-Protection", "1; mode=block")

		// Content Security Policy
		// Note: Adjust this based on your frontend requirements
		ctx.Header("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none';")

		// Referrer Policy
		ctx.Header("Referrer-Policy", "strict-origin-when-cross-origin")

		// Permissions Policy (formerly Feature Policy)
		ctx.Header("Permissions-Policy", "geolocation=(), microphone=(), camera=()")

		// HSTS - only enable in production with HTTPS
		// Uncomment when deploying with HTTPS
		// ctx.Header("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload")

		ctx.Next()
	}
}

// RequestIDMiddleware adds a unique request ID to each request for tracing
func RequestIDMiddleware() gin.HandlerFunc {
	return func(ctx *gin.Context) {
		requestID := ctx.GetHeader("X-Request-ID")
		if requestID == "" {
			requestID = uuid.New().String()
		}

		ctx.Set("request_id", requestID)
		ctx.Header("X-Request-ID", requestID)

		ctx.Next()
	}
}
