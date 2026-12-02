package api

import (
	"net/http"

	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

type createClassroomRequest struct {
	RoomNumber string `json:"room_number" binding:"required"`
	Block      string `json:"block" binding:"required"`
	Floor      int32  `json:"floor" binding:"required"`
	Capacity   int32  `json:"capacity"`
	DeptID     string `json:"dept_id"`
	DeviceID   string `json:"device_id"`
}

func (S *Server) CreateClassroomHandler(ctx *gin.Context) {
	var req createClassroomRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	arg := sqlc.CreateClassroomParams{
		RoomNumber: req.RoomNumber,
		Block:      req.Block,
		Floor:      req.Floor,
		Capacity: pgtype.Int4{
			Int32: req.Capacity,
			Valid: req.Capacity > 0,
		},
		DeptID:   pgtype.UUID{Valid: false}, // Classrooms are global, no dept binding
		DeviceID: req.DeviceID,
	}

	classroom, err := S.store.CreateClassroom(ctx, arg)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, classroom)
}

func (S *Server) ListClassroomsHandler(ctx *gin.Context) {
	block := ctx.Query("block")

	classrooms, err := S.store.ListClassrooms(ctx)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	// Optional block filter
	if block != "" {
		filtered := []sqlc.Classroom{}
		for _, c := range classrooms {
			if c.Block == block {
				filtered = append(filtered, c)
			}
		}
		classrooms = filtered
	}

	ctx.JSON(http.StatusOK, gin.H{"classrooms": classrooms})
}

func (S *Server) UpdateClassroomHandler(ctx *gin.Context) {
	idStr := ctx.Param("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid classroom id"})
		return
	}

	var req createClassroomRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	classroom, err := S.store.UpdateClassroom(ctx, sqlc.UpdateClassroomParams{
		ID:         id,
		RoomNumber: req.RoomNumber,
		Block:      req.Block,
		Floor:      req.Floor,
		Capacity:   req.Capacity,
		DeptID:     uuid.Nil,
		DeviceID:   req.DeviceID,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, classroom)
}

func (S *Server) DeleteClassroomHandler(ctx *gin.Context) {
	idStr := ctx.Param("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid classroom id"})
		return
	}

	err = S.store.DeleteClassroom(ctx, id)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"message": "classroom deleted"})
}
