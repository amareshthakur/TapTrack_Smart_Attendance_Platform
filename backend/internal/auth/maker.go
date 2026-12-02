package auth

import (
	"time"

	"github.com/google/uuid"
)

type Maker interface {
	CreateToken(uid uuid.UUID, role string, duration time.Duration, tokenType TokenType) (string, *Payload, error)

	VerifyToken(token string, tokenType TokenType) (*Payload, error)
}
