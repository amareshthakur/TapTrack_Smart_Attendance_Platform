package middleware

import (
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

// RateLimiter implements a sliding window rate limiter
type RateLimiter struct {
	mu       sync.RWMutex
	visitors map[string]*Visitor
	limit    int
	window   time.Duration
}

type Visitor struct {
	requests []time.Time
	lastSeen time.Time
}

// NewRateLimiter creates a new rate limiter
func NewRateLimiter(limit int, window time.Duration) *RateLimiter {
	rl := &RateLimiter{
		visitors: make(map[string]*Visitor),
		limit:    limit,
		window:   window,
	}

	// Clean up old visitors every 5 minutes
	go rl.cleanupVisitors()

	return rl
}

// cleanupVisitors removes inactive visitors to prevent memory leak
func (rl *RateLimiter) cleanupVisitors() {
	ticker := time.NewTicker(5 * time.Minute)
	defer ticker.Stop()

	for range ticker.C {
		rl.mu.Lock()
		for key, visitor := range rl.visitors {
			if time.Since(visitor.lastSeen) > 10*time.Minute {
				delete(rl.visitors, key)
			}
		}
		rl.mu.Unlock()
	}
}

// Allow checks if a request should be allowed
func (rl *RateLimiter) Allow(identifier string) bool {
	rl.mu.Lock()
	defer rl.mu.Unlock()

	now := time.Now()
	visitor, exists := rl.visitors[identifier]

	if !exists {
		visitor = &Visitor{
			requests: []time.Time{now},
			lastSeen: now,
		}
		rl.visitors[identifier] = visitor
		return true
	}

	// Remove requests outside the time window
	cutoff := now.Add(-rl.window)
	validRequests := make([]time.Time, 0)
	for _, reqTime := range visitor.requests {
		if reqTime.After(cutoff) {
			validRequests = append(validRequests, reqTime)
		}
	}

	visitor.requests = validRequests
	visitor.lastSeen = now

	// Check if under limit
	if len(visitor.requests) < rl.limit {
		visitor.requests = append(visitor.requests, now)
		return true
	}

	return false
}

// RateLimitMiddleware creates a rate limiting middleware
func RateLimitMiddleware(limit int, window time.Duration) gin.HandlerFunc {
	rl := NewRateLimiter(limit, window)

	return func(ctx *gin.Context) {
		// Use IP address as identifier for unauthenticated requests
		identifier := ctx.ClientIP()

		// For authenticated requests, use user ID if available
		if payload, exists := ctx.Get(AuthorizationPayloadKey); exists {
			if authPayload, ok := payload.(interface{ GetUserID() string }); ok {
				identifier = authPayload.GetUserID()
			}
		}

		if !rl.Allow(identifier) {
			ctx.Header("X-RateLimit-Limit", string(rune(limit)))
			ctx.Header("X-RateLimit-Window", window.String())
			ctx.Header("Retry-After", window.String())

			ctx.Error(NewAPIError(
				http.StatusTooManyRequests,
				"rate limit exceeded, please try again later",
				nil,
			))
			ctx.Abort()
			return
		}

		ctx.Next()
	}
}

// StrictRateLimitMiddleware for sensitive endpoints (auth, password reset, etc.)
func StrictRateLimitMiddleware() gin.HandlerFunc {
	// 20 requests per minute for auth endpoints
	return RateLimitMiddleware(20, time.Minute)
}

// ModerateRateLimitMiddleware for general API endpoints
func ModerateRateLimitMiddleware() gin.HandlerFunc {
	// 600 requests per minute for general endpoints to support rich dashboards
	return RateLimitMiddleware(600, time.Minute)
}
