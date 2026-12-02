package config

import (
	"fmt"
	"time"

	"github.com/go-playground/validator/v10"
	"github.com/spf13/viper"
)

type Config struct {
	DatabaseURL          string        `mapstructure:"DATABASE_URL" validate:"required"`
	HTTPServerAddress    string        `mapstructure:"HTTP_SERVER_ADDRESS" validate:"required"`
	TokenSymmetricKey    string        `mapstructure:"TOKEN_SYMMETRIC_KEY" validate:"required,len=32"`
	AccessTokenDuration  time.Duration `mapstructure:"ACCESS_TOKEN_DURATION" validate:"required"`
	RefreshTokenDuration time.Duration `mapstructure:"REFRESH_TOKEN_DURATION" validate:"required"`
	SMTPHost             string        `mapstructure:"SMTP_HOST"`
	SMTPPort             int           `mapstructure:"SMTP_PORT"`
	SMTPUsername         string        `mapstructure:"SMTP_USERNAME"`
	SMTPPassword         string        `mapstructure:"SMTP_PASSWORD"`
	SMTPFrom             string        `mapstructure:"SMTP_FROM"`
	CloudinaryURL        string        `mapstructure:"CLOUDINARY_URL"`
	DeviceAPIKey         string        `mapstructure:"DEVICE_API_KEY"`
	BrevoAPIKey          string        `mapstructure:"BREVO_API_KEY"`
}

func LoadConfig(path string) (Config, error) {
	var cfg Config

	viper.SetConfigName("app") // app.env → "app"
	viper.SetConfigType("env") // file type is .env
	viper.AddConfigPath(path)  // where to look for the file
	viper.AutomaticEnv()       // read from OS environment variables

	// Read the config file — optional on cloud (env vars are used directly)
	if err := viper.ReadInConfig(); err != nil {
		if _, ok := err.(viper.ConfigFileNotFoundError); !ok {
			return cfg, fmt.Errorf("failed to read config: %w", err)
		}
	}

	// Explicitly bind env vars so Viper knows about them when no config file exists
	viper.BindEnv("DATABASE_URL")
	viper.BindEnv("HTTP_SERVER_ADDRESS")
	viper.BindEnv("TOKEN_SYMMETRIC_KEY")
	viper.BindEnv("ACCESS_TOKEN_DURATION")
	viper.BindEnv("REFRESH_TOKEN_DURATION")
	viper.BindEnv("SMTP_HOST")
	viper.BindEnv("SMTP_PORT")
	viper.BindEnv("SMTP_USERNAME")
	viper.BindEnv("SMTP_PASSWORD")
	viper.BindEnv("SMTP_FROM")
	viper.BindEnv("CLOUDINARY_URL")
	viper.BindEnv("DEVICE_API_KEY")
	viper.BindEnv("BREVO_API_KEY")
	viper.BindEnv("ALLOWED_ORIGINS")

	// Map env values to struct
	if err := viper.Unmarshal(&cfg); err != nil {
		return cfg, fmt.Errorf("failed to unmarshal config: %w", err)
	}

	// Validate config
	validate := validator.New()
	if err := validate.Struct(&cfg); err != nil {
		return cfg, fmt.Errorf("config validation failed: %w", err)
	}

	return cfg, nil
}
