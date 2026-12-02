package mail

import (
	"bytes"
	"crypto/tls"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/smtp"
	"strings"
	"time"

	"github.com/jordan-wright/email"
)

// EmailSender is implemented by GmailSender and BrevoSender.
type EmailSender interface {
	SendEmail(
		subject string,
		content string,
		to []string,
		cc []string,
		bcc []string,
		attachFiles []string,
	) error
}

// ─────────────────────────────────────────────────────────────
// BrevoSender — uses the Brevo HTTPS API (port 443)
// Free tier: 300 emails/day, any recipient, no domain needed
// ─────────────────────────────────────────────────────────────

type BrevoSender struct {
	apiKey      string
	fromName    string
	fromAddress string
}

func NewBrevoSender(apiKey, fromName, fromAddress string) EmailSender {
	return &BrevoSender{apiKey: apiKey, fromName: fromName, fromAddress: fromAddress}
}

func (s *BrevoSender) SendEmail(
	subject string,
	content string,
	to []string,
	cc []string,
	bcc []string,
	_ []string,
) error {
	type contact struct {
		Email string `json:"email"`
	}

	toContacts := make([]contact, len(to))
	for i, addr := range to {
		toContacts[i] = contact{Email: addr}
	}

	payload := map[string]interface{}{
		"sender":      map[string]string{"name": s.fromName, "email": s.fromAddress},
		"to":          toContacts,
		"subject":     subject,
		"htmlContent": content,
	}

	if len(cc) > 0 {
		ccContacts := make([]contact, len(cc))
		for i, addr := range cc {
			ccContacts[i] = contact{Email: addr}
		}
		payload["cc"] = ccContacts
	}
	if len(bcc) > 0 {
		bccContacts := make([]contact, len(bcc))
		for i, addr := range bcc {
			bccContacts[i] = contact{Email: addr}
		}
		payload["bcc"] = bccContacts
	}

	body, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("brevo: marshal payload: %w", err)
	}

	req, err := http.NewRequest(http.MethodPost, "https://api.brevo.com/v3/smtp/email", bytes.NewReader(body))
	if err != nil {
		return fmt.Errorf("brevo: build request: %w", err)
	}
	req.Header.Set("api-key", s.apiKey)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("brevo: http call failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusCreated {
		respBody, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("brevo: API returned %d: %s", resp.StatusCode, string(respBody))
	}
	return nil
}

// ─────────────────────────────────────────────────────────────
// GmailSender — fallback for local dev only
// ─────────────────────────────────────────────────────────────

type GmailSender struct {
	fromEmailName    string
	fromEmailAddress string
	smtpUsername     string
	smtpPassword     string
	smtpHost         string
	smtpPort         int
}

func NewGmailSender(
	fromEmailName string,
	fromEmailAddress string,
	smtpUsername string,
	smtpPassword string,
	smtpHost string,
	smtpPort int,
) EmailSender {
	return &GmailSender{
		fromEmailName:    fromEmailName,
		fromEmailAddress: fromEmailAddress,
		smtpUsername:     smtpUsername,
		smtpPassword:     smtpPassword,
		smtpHost:         smtpHost,
		smtpPort:         smtpPort,
	}
}

func (sender *GmailSender) SendEmail(
	subject string,
	content string,
	to []string,
	cc []string,
	bcc []string,
	attachFiles []string,
) error {
	e := email.NewEmail()
	e.From = fmt.Sprintf("%s <%s>", sender.fromEmailName, sender.fromEmailAddress)
	e.Subject = subject
	e.HTML = []byte(content)
	e.To = to
	e.Cc = cc
	e.Bcc = bcc

	for _, f := range attachFiles {
		_, err := e.AttachFile(f)
		if err != nil {
			return fmt.Errorf("failed to attach file %s: %w", f, err)
		}
	}

	smtpServerAddress := fmt.Sprintf("%s:%d", sender.smtpHost, sender.smtpPort)
	smtpAuth := smtp.PlainAuth("", sender.smtpUsername, sender.smtpPassword, sender.smtpHost)

	dialer := &net.Dialer{Timeout: 7 * time.Second}
	conn, err := dialer.Dial("tcp", smtpServerAddress)
	if err != nil {
		return fmt.Errorf("SMTP connection failed (host=%s): %w", smtpServerAddress, err)
	}
	conn.Close()

	if err := e.SendWithStartTLS(smtpServerAddress, smtpAuth, &tls.Config{ServerName: sender.smtpHost}); err != nil {
		if strings.Contains(err.Error(), "535 5.7.8") {
			return fmt.Errorf("SMTP authentication failed: use a Gmail App Password, not your regular password")
		}
		return err
	}
	return nil
}
