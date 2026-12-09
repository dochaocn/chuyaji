package handler

import (
	"encoding/json"
	"net/http"
	"strconv"
	"time"

	"github.com/dochaocn/chuyaji/services/api/internal/middleware"
	"github.com/dochaocn/chuyaji/services/api/internal/model"
	"github.com/gin-gonic/gin"
)

func (h *Handler) BabyDashboard(c *gin.Context) {
	uid, ok := middleware.UserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	babyID, err := strconv.ParseUint(c.Query("baby_id"), 10, 64)
	if err != nil && c.Query("baby_id") != "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "bad baby_id"})
		return
	}

	familyIDs, err := h.userFamilyIDs(uid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "query"})
		return
	}
	if len(familyIDs) == 0 {
		c.JSON(http.StatusOK, gin.H{"profile": nil, "latest_records": []recordOut{}})
		return
	}

	var baby model.Baby
	query := h.DB.Where("family_id IN ?", familyIDs).Order("id ASC")
	if babyID > 0 {
		query = query.Where("id = ?", babyID)
	}
	if err := query.First(&baby).Error; err != nil {
		c.JSON(http.StatusOK, gin.H{"profile": nil, "latest_records": []recordOut{}})
		return
	}

	recordsLimit, _ := strconv.Atoi(c.DefaultQuery("records_limit", "20"))
	if recordsLimit <= 0 || recordsLimit > 50 {
		recordsLimit = 20
	}
	recordsDays, _ := strconv.Atoi(c.Query("records_days"))

	stage := "prenatal"
	if baby.BirthDate != nil {
		stage = "postnatal"
	}

	// 首页时间线只返回与宝宝当前阶段一致的记录；历史另一阶段的数据去「查看全部」里看
	q := h.DB.Where("baby_id = ? AND phase = ? AND record_type <> ?", baby.ID, stage, "sleep")
	if recordsDays == 1 {
		dayStart, dayEnd, _ := shanghaiDayBounds(time.Now())
		q = whereInstantFrom(q, "occurred_at", dayStart)
		q = whereInstantBefore(q, "occurred_at", dayEnd)
		if recordsLimit < 100 {
			recordsLimit = 100
		}
	}
	var records []model.Record
	if err := q.Order("occurred_at DESC, id DESC").Limit(recordsLimit).Find(&records).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "query"})
		return
	}

	out := make([]recordOut, 0, len(records))
	for i := range records {
		out = append(out, recordToOut(&records[i]))
	}
	out = h.attachRecordAttachments(out)

	growthSummary := gin.H{}
	var latestGrowth model.Record
	if err := h.DB.Where("baby_id = ? AND record_type = ?", baby.ID, "growth").Order("occurred_at DESC, id DESC").First(&latestGrowth).Error; err == nil {
		var payload map[string]any
		if json.Unmarshal(latestGrowth.Payload, &payload) == nil {
			growthSummary = gin.H{
				"latest_weight_g":  payload["weight_g"],
				"latest_weight_at": latestGrowth.OccurredAt,
			}
		}
	}

	now := time.Now()
	dailySummary := h.buildBabyDailySummaryAt(baby.ID, now)
	weekRhythm := []gin.H{}
	if stage == "postnatal" {
		weekRhythm = h.buildBabyWeekRhythm(baby.ID, now)
	}

	c.JSON(http.StatusOK, gin.H{
		"profile":        babyToOut(&baby),
		"phase_summary":  gin.H{"stage": stage, "record_count": len(out)},
		"latest_records": out,
		"growth_summary": growthSummary,
		"daily_summary":  dailySummary,
		"week_rhythm":    weekRhythm,
	})
}

func payloadFloat(payload map[string]any, key string) float64 {
	v, ok := payload[key]
	if !ok || v == nil {
		return 0
	}
	switch n := v.(type) {
	case float64:
		return n
	case float32:
		return float64(n)
	case int:
		return float64(n)
	case int64:
		return float64(n)
	case json.Number:
		f, err := n.Float64()
		if err != nil {
			return 0
		}
		return f
	case string:
		f, err := strconv.ParseFloat(n, 64)
		if err != nil {
			return 0
		}
		return f
	default:
		return 0
	}
}

func (h *Handler) buildBabyDailySummaryAt(babyID uint64, now time.Time) gin.H {
	dayStart, dayEnd, dateStr := shanghaiDayBounds(now)

	var feedCount, diaperCount, diaperChangeCount int
	var feedML, feedDur, diaperTimes, diaperChangeTimes float64
	var feedLastAt, diaperLastAt time.Time
	var diaperLastConsistency string
	var diaperHasLast bool

	var rows []model.Record
	if err := h.DB.Where(
		"baby_id = ? AND phase = ? AND record_type IN ? AND occurred_at >= ? AND occurred_at < ?",
		babyID, "postnatal", []string{"feeding", "diaper", "diaper_change"}, dayStart, dayEnd,
	).Find(&rows).Error; err == nil {
		for i := range rows {
			var payload map[string]any
			_ = json.Unmarshal(rows[i].Payload, &payload)
			if payload == nil {
				payload = map[string]any{}
			}
			switch rows[i].RecordType {
			case "feeding":
				feedCount++
				feedML += payloadFloat(payload, "amount_ml")
				feedDur += payloadFloat(payload, "duration_min")
				if rows[i].OccurredAt.After(feedLastAt) {
					feedLastAt = rows[i].OccurredAt
				}
			case "diaper":
				diaperCount++
				times := payloadFloat(payload, "times")
				if times <= 0 {
					times = 1
				}
				diaperTimes += times
				if !diaperHasLast || rows[i].OccurredAt.After(diaperLastAt) {
					diaperLastAt = rows[i].OccurredAt
					if consistency, ok := payload["consistency"].(string); ok {
						diaperLastConsistency = consistency
					} else {
						diaperLastConsistency = ""
					}
					diaperHasLast = true
				}
			case "diaper_change":
				diaperChangeCount++
				changeTimes := payloadFloat(payload, "times")
				if changeTimes <= 0 {
					changeTimes = 1
				}
				diaperChangeTimes += changeTimes
			}
		}
	}

	return gin.H{
		"date": dateStr,
		"feeding": gin.H{
			"count":              feedCount,
			"total_ml":           int(feedML + 0.5),
			"total_duration_min": int(feedDur + 0.5),
			"last_at":            nullableTime(feedLastAt),
		},
		"diaper": gin.H{
			"count":            diaperCount,
			"total_times":      int(diaperTimes + 0.5),
			"last_consistency": diaperLastConsistency,
			"last_at":          nullableTime(diaperLastAt),
		},
		"diaper_change": gin.H{
			"count":       diaperChangeCount,
			"total_times": int(diaperChangeTimes + 0.5),
			"last_at":     nil,
		},
	}
}

// buildBabyWeekRhythm 返回含今天在内的 7 个上海日历日，从早到晚。
// 奶量、排便次数与当日汇总同一口径；没有记录的日子为 0。
func (h *Handler) buildBabyWeekRhythm(babyID uint64, now time.Time) []gin.H {
	dayStart, dayEnd, _ := shanghaiDayBounds(now)
	since := dayStart.AddDate(0, 0, -6)

	type dayAcc struct {
		feedML       float64
		diaper       float64
		diaperChange float64
	}
	order := make([]string, 7)
	buckets := make(map[string]*dayAcc, 7)
	for i := 0; i < 7; i++ {
		key := since.AddDate(0, 0, i).Format("2006-01-02")
		order[i] = key
		buckets[key] = &dayAcc{}
	}

	var rows []model.Record
	err := h.DB.Where(
		"baby_id = ? AND phase = ? AND record_type IN ? AND occurred_at >= ? AND occurred_at < ?",
		babyID, "postnatal", []string{"feeding", "diaper", "diaper_change"}, since, dayEnd,
	).Find(&rows).Error
	if err == nil {
		loc := shanghaiLocation()
		for i := range rows {
			bucket := buckets[rows[i].OccurredAt.In(loc).Format("2006-01-02")]
			if bucket == nil {
				continue
			}
			var payload map[string]any
			_ = json.Unmarshal(rows[i].Payload, &payload)
			if payload == nil {
				payload = map[string]any{}
			}
			switch rows[i].RecordType {
			case "feeding":
				bucket.feedML += payloadFloat(payload, "amount_ml")
			case "diaper":
				times := payloadFloat(payload, "times")
				if times <= 0 {
					times = 1
				}
				bucket.diaper += times
			case "diaper_change":
				changeTimes := payloadFloat(payload, "times")
				if changeTimes <= 0 {
					changeTimes = 1
				}
				bucket.diaperChange += changeTimes
			}
		}
	}

	out := make([]gin.H, 0, len(order))
	for _, date := range order {
		bucket := buckets[date]
		out = append(out, gin.H{
			"date":                date,
			"feeding_ml":          int(bucket.feedML + 0.5),
			"diaper_times":        int(bucket.diaper + 0.5),
			"diaper_change_times": int(bucket.diaperChange + 0.5),
		})
	}
	return out
}

// nullableTime 零值返回 nil，便于 JSON 输出 null
func nullableTime(t time.Time) *time.Time {
	if t.IsZero() {
		return nil
	}
	return &t
}

func (h *Handler) MotherDashboard(c *gin.Context) {
	uid, ok := middleware.UserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	motherID, err := strconv.ParseUint(c.Query("mother_id"), 10, 64)
	if err != nil && c.Query("mother_id") != "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "bad mother_id"})
		return
	}

	familyIDs, err := h.userFamilyIDs(uid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "query"})
		return
	}
	if len(familyIDs) == 0 {
		c.JSON(http.StatusOK, gin.H{"profile": nil, "latest_records": []motherRecordOut{}})
		return
	}

	var mother model.Mother
	query := h.DB.Where("family_id IN ?", familyIDs).Order("id ASC")
	if motherID > 0 {
		query = query.Where("id = ?", motherID)
	}
	if err := query.First(&mother).Error; err != nil {
		c.JSON(http.StatusOK, gin.H{"profile": nil, "latest_records": []motherRecordOut{}})
		return
	}

	var records []model.MotherRecord
	if err := h.DB.Where("mother_id = ?", mother.ID).Order("occurred_at DESC, id DESC").Limit(5).Find(&records).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "query"})
		return
	}
	out := make([]motherRecordOut, 0, len(records))
	for i := range records {
		out = append(out, motherRecordToOut(&records[i]))
	}

	c.JSON(http.StatusOK, gin.H{
		"profile":        motherToOut(&mother),
		"health_summary": gin.H{"status": mother.Status, "record_count": len(out)},
		"latest_records": out,
	})
}
