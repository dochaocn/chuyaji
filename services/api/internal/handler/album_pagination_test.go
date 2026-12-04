package handler

import (
	"encoding/json"
	"fmt"
	"github.com/dochaocn/chuyaji/services/api/internal/model"
	"github.com/gin-gonic/gin"
	"net/http/httptest"
	"testing"
)

func TestAlbumRecordPages(t *testing.T) {
	db := openShanghaiTestDB(t)
	if err := db.AutoMigrate(&model.Attachment{}); err != nil {
		t.Fatal(err)
	}
	for i := 1; i <= 7; i++ {
		if err := db.Exec("INSERT INTO records (id, baby_id, phase, record_type, occurred_at) VALUES (?, 1, ?, ?, ?)", i, "postnatal", "growth", "2024-01-01 00:00:00").Error; err != nil {
			t.Fatal(err)
		}
		for j := 0; j < 2; j++ {
			if err := db.Exec("INSERT INTO attachments (owner_type, owner_id, url) VALUES (?, ?, ?)", "baby_record", i, fmt.Sprintf("/%d/%d", i, j)).Error; err != nil {
				t.Fatal(err)
			}
		}
	}
	if err := db.Exec("INSERT INTO records (id, baby_id, phase, record_type, occurred_at) VALUES (20, 1, 'postnatal', 'visit', '2024-01-01 00:00:00')").Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Exec("INSERT INTO attachments (owner_type, owner_id, url) VALUES ('baby_record', 20, '/visit')").Error; err != nil {
		t.Fatal(err)
	}
	h := &Handler{DB: db}
	type result struct {
		Groups []struct {
			Type    string `json:"type"`
			Records []struct {
				ID         int `json:"id"`
				PhotoCount int `json:"photo_count"`
			} `json:"records"`
			Next uint64 `json:"next_cursor"`
		} `json:"groups"`
	}
	get := func(query string) result {
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Request = httptest.NewRequest("GET", "/?"+query, nil)
		h.listAlbumRecordPages(c, 1, "postnatal")
		if w.Code != 200 {
			t.Fatalf("status %d: %s", w.Code, w.Body.String())
		}
		var out result
		if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
			t.Fatal(err)
		}
		return out
	}
	first := get("")
	if len(first.Groups) != 2 || len(first.Groups[0].Records) != 5 || first.Groups[0].Next == 0 || first.Groups[0].Records[0].PhotoCount != 2 || len(first.Groups[1].Records) != 1 {
		t.Fatalf("unexpected first page: %+v", first)
	}
	next := get(fmt.Sprintf("record_type=growth&record_cursor=%d", first.Groups[0].Next))
	if len(next.Groups) != 1 || len(next.Groups[0].Records) != 2 || next.Groups[0].Next != 0 || next.Groups[0].Records[0].ID == first.Groups[0].Records[4].ID {
		t.Fatalf("unexpected next page: %+v", next)
	}
}
