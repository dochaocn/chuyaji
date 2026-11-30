package handler

import (
	"errors"
	"net/http"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/dochaocn/chuyaji/services/api/internal/auth"
	"github.com/dochaocn/chuyaji/services/api/internal/model"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var appUsernamePattern = regexp.MustCompile(`^[a-zA-Z0-9_]{3,32}$`)

type appAuthReq struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
}

func (h *Handler) AuthAppRegister(c *gin.Context) {
	var req appAuthReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid username or password"})
		return
	}
	username := strings.ToLower(strings.TrimSpace(req.Username))
	if !appUsernamePattern.MatchString(username) || utf8.RuneCountInString(req.Password) < 8 || utf8.RuneCountInString(req.Password) > 128 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid username or password"})
		return
	}
	passwordHash, err := hashPassword(req.Password)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "register failed"})
		return
	}
	u := model.User{Username: &username, PasswordHash: &passwordHash}
	result := h.DB.Clauses(clause.OnConflict{DoNothing: true}).Create(&u)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "register failed"})
		return
	}
	if result.RowsAffected == 0 {
		c.JSON(http.StatusConflict, gin.H{"error": "username already exists"})
		return
	}
	writeAppAuthResponse(c, h.Cfg.JWTSecret, u)
}

func (h *Handler) AuthAppLogin(c *gin.Context) {
	var req appAuthReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid username or password"})
		return
	}
	username := strings.ToLower(strings.TrimSpace(req.Username))
	if !appUsernamePattern.MatchString(username) || utf8.RuneCountInString(req.Password) > 128 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid username or password"})
		return
	}
	var u model.User
	if err := h.DB.Where("username = ?", username).First(&u).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid username or password"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "login failed"})
		return
	}
	if u.PasswordHash == nil || !verifyPassword(*u.PasswordHash, req.Password) {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid username or password"})
		return
	}
	writeAppAuthResponse(c, h.Cfg.JWTSecret, u)
}

func writeAppAuthResponse(c *gin.Context, jwtSecret string, u model.User) {
	const ttl = 30 * 24 * time.Hour
	token, err := auth.SignJWT(jwtSecret, u.ID, ttl)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "sign token"})
		return
	}
	c.JSON(http.StatusOK, wechatLoginResp{
		Token:     token,
		ExpiresIn: int64(ttl.Seconds()),
		User: userOut{
			ID:        u.ID,
			Nickname:  u.Nickname,
			AvatarURL: u.AvatarURL,
		},
	})
}

func openIDValue(openID *string) string {
	if openID == nil {
		return ""
	}
	return *openID
}
