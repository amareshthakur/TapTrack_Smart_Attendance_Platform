package api

import (
	"fmt"
	"net/http"
	"path/filepath"
	"strings"

	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgtype"
)

// UploadImage handles generic image upload and returns the URL
func (S *Server) UploadImage(ctx *gin.Context) {
	// Set max file size to 10MB
	const maxFileSize = 10 << 20 // 10MB in bytes
	ctx.Request.Body = http.MaxBytesReader(ctx.Writer, ctx.Request.Body, maxFileSize)

	file, header, err := ctx.Request.FormFile("file")
	if err != nil {
		if err.Error() == "http: request body too large" {
			ctx.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "file size exceeds maximum allowed size of 10MB"})
			return
		}
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}
	defer file.Close()

	// Validate file size
	if header.Size > maxFileSize {
		ctx.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "file size exceeds maximum allowed size of 10MB"})
		return
	}

	// Validate file type by extension
	ext := strings.ToLower(filepath.Ext(header.Filename))
	allowedTypes := map[string]bool{
		".jpg":  true,
		".jpeg": true,
		".png":  true,
		".gif":  true,
		".webp": true,
	}

	if !allowedTypes[ext] {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "only image files are allowed (.jpg, .jpeg, .png, .gif, .webp)"})
		return
	}

	// Read first 512 bytes to detect actual content type
	buffer := make([]byte, 512)
	_, err = file.Read(buffer)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to read file"})
		return
	}

	// Reset file pointer to beginning
	file.Seek(0, 0)

	// Detect content type
	contentType := http.DetectContentType(buffer)
	allowedContentTypes := map[string]bool{
		"image/jpeg": true,
		"image/png":  true,
		"image/gif":  true,
		"image/webp": true,
	}

	if !allowedContentTypes[contentType] {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("invalid file type detected: %s. Only image files are allowed", contentType)})
		return
	}

	// Upload to Cloudinary
	url, err := S.cloudinaryService.UploadImage(ctx, file, "attendance_app/uploads")
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"url": url})
}

type updateImageRequest struct {
	ImageURL string `json:"image_url" binding:"required,url"`
}

// UpdateStudentProfileImage updates the authenticated student's profile image
func (S *Server) UpdateStudentProfileImage(ctx *gin.Context) {
	var req updateImageRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	payload := S.getAuthPayload(ctx)
	if payload == nil {
		return
	}

	arg := sqlc.UpdateStudentProfileImageParams{
		UserID:   payload.Uid,
		ImageUrl: pgtype.Text{String: req.ImageURL, Valid: true},
	}

	profile, err := S.store.UpdateStudentProfileImage(ctx, arg)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, profile)
}

// UpdateTeacherProfileImage updates the authenticated teacher's profile image
func (S *Server) UpdateTeacherProfileImage(ctx *gin.Context) {
	var req updateImageRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	payload := S.getAuthPayload(ctx)
	if payload == nil {
		return
	}

	arg := sqlc.UpdateTeacherProfileImageParams{
		UserID:   payload.Uid,
		ImageUrl: pgtype.Text{String: req.ImageURL, Valid: true},
	}

	profile, err := S.store.UpdateTeacherProfileImage(ctx, arg)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, profile)
}

// Helper to get auth payload
func (S *Server) getAuthPayload(ctx *gin.Context) *auth.Payload {
	payloadValue, exists := ctx.Get("authorization_payload")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, ErrorResponse(fmt.Errorf("authorization payload is missing")))
		return nil
	}
	payload, ok := payloadValue.(*auth.Payload)
	if !ok {
		ctx.JSON(http.StatusUnauthorized, ErrorResponse(fmt.Errorf("invalid authorization payload")))
		return nil
	}
	return payload
}
