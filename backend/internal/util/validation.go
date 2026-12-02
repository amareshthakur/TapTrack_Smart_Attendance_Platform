package util

import (
	"errors"
	"regexp"
	"strings"
	"unicode"
)

var (
	ErrPasswordTooShort      = errors.New("password must be at least 8 characters long")
	ErrPasswordNoUppercase   = errors.New("password must contain at least one uppercase letter")
	ErrPasswordNoLowercase   = errors.New("password must contain at least one lowercase letter")
	ErrPasswordNoNumber      = errors.New("password must contain at least one number")
	ErrPasswordNoSpecialChar = errors.New("password must contain at least one special character")
	ErrPasswordCommon        = errors.New("password is too common, please choose a stronger password")
	ErrInvalidEmail          = errors.New("invalid email format")
	ErrEmailTooLong          = errors.New("email exceeds maximum length of 254 characters")
)

// Common weak passwords to reject
var commonPasswords = map[string]bool{
	"password":  true,
	"12345678":  true,
	"123456789": true,
	"qwerty":    true,
	"abc123":    true,
	"password1": true,
	"12345":     true,
	"1234567":   true,
	"welcome":   true,
	"admin":     true,
	"letmein":   true,
	"monkey":    true,
	"dragon":    true,
	"master":    true,
	"sunshine":  true,
	"princess":  true,
	"football":  true,
	"qwerty123": true,
	"123456":    true,
}

// ValidatePasswordStrength validates password meets security requirements
func ValidatePasswordStrength(password string) error {
	if len(password) < 8 {
		return ErrPasswordTooShort
	}

	// Check for common passwords
	if commonPasswords[strings.ToLower(password)] {
		return ErrPasswordCommon
	}

	var (
		hasUpper   = false
		hasLower   = false
		hasNumber  = false
		hasSpecial = false
	)

	for _, char := range password {
		switch {
		case unicode.IsUpper(char):
			hasUpper = true
		case unicode.IsLower(char):
			hasLower = true
		case unicode.IsNumber(char):
			hasNumber = true
		case unicode.IsPunct(char) || unicode.IsSymbol(char):
			hasSpecial = true
		}
	}

	if !hasUpper {
		return ErrPasswordNoUppercase
	}
	if !hasLower {
		return ErrPasswordNoLowercase
	}
	if !hasNumber {
		return ErrPasswordNoNumber
	}
	if !hasSpecial {
		return ErrPasswordNoSpecialChar
	}

	return nil
}

// ValidateEmail validates email format and length
func ValidateEmail(email string) error {
	if len(email) > 254 {
		return ErrEmailTooLong
	}

	// RFC 5322 compliant email regex
	emailRegex := regexp.MustCompile(`^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$`)
	if !emailRegex.MatchString(email) {
		return ErrInvalidEmail
	}

	return nil
}

// SanitizeString removes potentially dangerous characters from input
func SanitizeString(input string) string {
	// Remove null bytes and control characters
	sanitized := strings.Map(func(r rune) rune {
		if r == 0 || (r < 32 && r != '\n' && r != '\r' && r != '\t') {
			return -1
		}
		return r
	}, input)

	return strings.TrimSpace(sanitized)
}

// SanitizeFilename removes path traversal characters and dangerous characters from filenames
func SanitizeFilename(filename string) string {
	// Remove path separators and null bytes
	sanitized := strings.ReplaceAll(filename, "/", "")
	sanitized = strings.ReplaceAll(sanitized, "\\", "")
	sanitized = strings.ReplaceAll(sanitized, "..", "")
	sanitized = strings.ReplaceAll(sanitized, "\x00", "")

	// Remove leading dots to prevent hidden files
	sanitized = strings.TrimPrefix(sanitized, ".")

	return sanitized
}

// TruncateString safely truncates a string to a maximum length
func TruncateString(str string, maxLength int) string {
	if len(str) <= maxLength {
		return str
	}
	return str[:maxLength]
}
